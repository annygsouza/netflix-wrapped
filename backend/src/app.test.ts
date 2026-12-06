import type { AddressInfo } from "node:net";
import type { Pool, PoolClient } from "pg";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";

const withServer = async <T>(
  app: ReturnType<typeof createApp>,
  run: (baseUrl: string) => Promise<T>,
): Promise<T> => {
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as AddressInfo;

  try {
    return await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
};

const createDatabase = (
  resolveRows: (sql: string, values: unknown[]) => unknown[] = () => [],
) => {
  const query = vi.fn(async (sql: string, values: unknown[] = []) => {
    const rows = resolveRows(sql, values);
    return { rows, rowCount: rows.length };
  });
  const client = { query, release: vi.fn() } as unknown as PoolClient;
  const database = {
    connect: vi.fn().mockResolvedValue(client),
  } as unknown as Pick<Pool, "connect">;

  return { database, query };
};

describe("API HTTP", () => {
  it("retorna analytics filtradas por importação", async () => {
    const importId = "a9c20366-6bd5-4db8-ae41-9b6a8f4cd771";
    const { database, query } = createDatabase((sql) => {
      if (sql.includes("SELECT id FROM public.imports")) return [{ id: importId }];
      if (sql.includes('AS "totalEpisodes"')) {
        return [{ totalEpisodes: 3, fromDate: "2025-01-03", toDate: "2025-02-02" }];
      }
      if (sql.includes("ROW_NUMBER()")) {
        return [{ month: "2025-01", title: "Dark", episodeCount: 2 }];
      }
      if (sql.includes("generate_series")) {
        return [
          { month: "2025-01", episodeCount: 2 },
          { month: "2025-02", episodeCount: 1 },
        ];
      }
      if (sql.includes("EXTRACT(ISODOW")) {
        return [{ weekday: 1, episodeCount: 2 }];
      }
      if (sql.includes("GROUP BY vh.normalized_title")) {
        return [{ title: "Dark", episodeCount: 2 }];
      }
      return [];
    });

    await withServer(createApp(database), async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/analytics?importId=${importId}&limit=5`);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body).toEqual({
        importId,
        totalEpisodes: 3,
        dateRange: { from: "2025-01-03", to: "2025-02-02" },
        ranking: [{ title: "Dark", episodeCount: 2 }],
        monthlyActivity: [
          { month: "2025-01", episodeCount: 2 },
          { month: "2025-02", episodeCount: 1 },
        ],
        monthlyLeaders: [{ month: "2025-01", title: "Dark", episodeCount: 2 }],
        favoriteWeekday: { weekday: 1, label: "segunda-feira", episodeCount: 2 },
      });
      expect(query).toHaveBeenCalledWith(expect.stringContaining("LIMIT $2"), [importId, 5]);
    });
  });

  it("retorna analytics vazias quando ainda não existem visualizações", async () => {
    const { database } = createDatabase((sql) =>
      sql.includes('AS "totalEpisodes"')
        ? [{ totalEpisodes: 0, fromDate: null, toDate: null }]
        : [],
    );

    await withServer(createApp(database), async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/analytics`);
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.totalEpisodes).toBe(0);
      expect(body.dateRange).toEqual({ from: null, to: null });
      expect(body.ranking).toEqual([]);
      expect(body.monthlyActivity).toEqual([]);
      expect(body.monthlyLeaders).toEqual([]);
      expect(body.favoriteWeekday).toBeNull();
    });
  });

  it("valida filtros e retorna 404 para importações inexistentes", async () => {
    const { database } = createDatabase();

    await withServer(createApp(database), async (baseUrl) => {
      const invalid = await fetch(`${baseUrl}/api/analytics?importId=not-a-uuid`);
      expect(invalid.status).toBe(400);

      const missing = await fetch(
        `${baseUrl}/api/analytics?importId=a9c20366-6bd5-4db8-ae41-9b6a8f4cd771`,
      );
      expect(missing.status).toBe(404);
      expect(await missing.json()).toEqual({
        error: "A importação solicitada não existe ou ainda não foi concluída.",
      });
    });
  });

  it("lista importações com paginação", async () => {
    const { database, query } = createDatabase((sql) =>
      sql.includes("FROM public.imports") && sql.includes("ORDER BY")
        ? [{ id: "a9c20366-6bd5-4db8-ae41-9b6a8f4cd771", fileName: "history.csv" }]
        : [],
    );

    await withServer(createApp(database), async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/imports?limit=5&offset=10`);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        items: [{ id: "a9c20366-6bd5-4db8-ae41-9b6a8f4cd771", fileName: "history.csv" }],
        limit: 5,
        offset: 10,
      });
      expect(query).toHaveBeenCalledWith(expect.stringContaining("LIMIT $1 OFFSET $2"), [5, 10]);
    });
  });

  it("recebe um CSV e confirma a conclusão transacional da importação", async () => {
    const importId = "a9c20366-6bd5-4db8-ae41-9b6a8f4cd771";
    const { database, query } = createDatabase((sql) =>
      sql.includes("INSERT INTO public.imports") ? [{ id: importId }] : [],
    );

    await withServer(createApp(database), async (baseUrl) => {
      const form = new FormData();
      form.append(
        "file",
        new Blob(["watched_at,series_title,season_number\n2025-01-03,Dark,1\n"]),
        "history.csv",
      );
      const response = await fetch(`${baseUrl}/api/imports`, { method: "POST", body: form });

      expect(response.status).toBe(201);
      expect(await response.json()).toMatchObject({
        id: importId,
        fileName: "history.csv",
        totalRecords: 1,
        validRecords: 1,
        rejectedRecords: 0,
      });
      expect(query).toHaveBeenCalledWith("COMMIT");
      expect(query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO public.viewing_history"), expect.any(Array));
    });
  });
});