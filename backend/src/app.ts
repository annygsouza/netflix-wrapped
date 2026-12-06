import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import multer from "multer";
import type { Pool } from "pg";
import { z } from "zod";
import { getAnalytics, ImportNotFoundError } from "./analytics.js";
import { CsvFormatError, parseViewingCsv } from "./csv.js";
import { pool } from "./database.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

const analyticsQuerySchema = z.object({
  importId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const importsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

const asyncHandler = (
  handler: (request: Request, response: Response) => Promise<void>,
): RequestHandler =>
  (request, response, next) => {
    void handler(request, response).catch(next);
  };

export const createApp = (database: Pick<Pool, "connect"> = pool) => {
  const app = express();
  const allowedOrigins = (process.env.CORS_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(cors({ origin: allowedOrigins }));

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.post(
    "/api/imports",
    upload.single("file"),
    asyncHandler((request, response) => createImport(database, request, response)),
  );

  app.get(
    "/api/imports",
    asyncHandler(async (request, response) => {
      const parsedQuery = importsQuerySchema.safeParse(request.query);
      if (!parsedQuery.success) {
        response.status(400).json({ error: "Parâmetros de paginação inválidos." });
        return;
      }

      const { limit, offset } = parsedQuery.data;
      const client = await database.connect();
      try {
        const result = await client.query(
          `SELECT id, file_name AS "fileName", status,
                  total_records AS "totalRecords", valid_records AS "validRecords",
                  rejected_records AS "rejectedRecords", created_at AS "createdAt"
           FROM public.imports
           ORDER BY created_at DESC, id DESC
           LIMIT $1 OFFSET $2`,
          [limit, offset],
        );
        response.json({ items: result.rows, limit, offset });
      } finally {
        client.release();
      }
    }),
  );

  app.get(
    "/api/imports/:id",
    asyncHandler(async (request, response) => {
      const parsedId = z.string().uuid().safeParse(request.params.id);
      if (!parsedId.success) {
        response.status(400).json({ error: "O identificador da importação é inválido." });
        return;
      }

      const client = await database.connect();
      try {
        const result = await client.query(
          `SELECT id, file_name AS "fileName", status,
                  total_records AS "totalRecords", valid_records AS "validRecords",
                  rejected_records AS "rejectedRecords", created_at AS "createdAt"
           FROM public.imports
           WHERE id = $1`,
          [parsedId.data],
        );
        if (result.rowCount === 0) {
          response.status(404).json({ error: "Importação não encontrada." });
          return;
        }
        response.json(result.rows[0]);
      } finally {
        client.release();
      }
    }),
  );

  app.get(
    "/api/analytics",
    asyncHandler(async (request, response) => {
      const parsedQuery = analyticsQuerySchema.safeParse(request.query);
      if (!parsedQuery.success) {
        response.status(400).json({ error: "Parâmetros de análise inválidos." });
        return;
      }

      const client = await database.connect();
      try {
        await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
        const analytics = await getAnalytics(
          client,
          parsedQuery.data.importId,
          parsedQuery.data.limit,
        );
        await client.query("COMMIT");
        response.json(analytics);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    }),
  );

  app.use((_request, response) => {
    response.status(404).json({ error: "Rota não encontrada." });
  });

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof CsvFormatError) {
      response.status(400).json({ error: error.message });
      return;
    }

    if (error instanceof ImportNotFoundError) {
      response.status(404).json({ error: error.message });
      return;
    }

    if (error instanceof multer.MulterError) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      response.status(status).json({ error: "Não foi possível receber o arquivo CSV." });
      return;
    }

    console.error(error);
    response.status(500).json({ error: "Falha ao processar a solicitação." });
  });

  return app;
};

const createImport = async (
  database: Pick<Pool, "connect">,
  request: Request,
  response: Response,
): Promise<void> => {
  const file = request.file;
  if (!file) {
    response.status(400).json({ error: "Envie o arquivo CSV no campo 'file'." });
    return;
  }

  const parsed = parseViewingCsv(file.buffer.toString("utf8"));
  if (parsed.totalRecords === 0) {
    response.status(400).json({ error: "O CSV não contém registros para importar." });
    return;
  }

  const client = await database.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const importResult = await client.query<{ id: string }>(
      `INSERT INTO public.imports (file_name, status, total_records, valid_records, rejected_records)
       VALUES ($1, 'processing', $2, $3, $4)
       RETURNING id`,
      [file.originalname, parsed.totalRecords, parsed.validRows.length, parsed.rejectedRows.length],
    );
    const importId = importResult.rows[0].id;

    for (let offset = 0; offset < parsed.validRows.length; offset += 1000) {
      const batch = parsed.validRows.slice(offset, offset + 1000);
      const values: unknown[] = [];
      const placeholders = batch.map((row, index) => {
        const firstParameter = index * 6;
        values.push(
          importId,
          row.originalTitle,
          row.normalizedTitle,
          "series_episode",
          row.seasonNumber,
          row.watchedAt,
        );
        return `($${firstParameter + 1}, $${firstParameter + 2}, $${firstParameter + 3}, $${firstParameter + 4}, $${firstParameter + 5}, $${firstParameter + 6})`;
      });

      await client.query(
        `INSERT INTO public.viewing_history
           (import_id, original_title, normalized_title, content_type, season_number, watched_at)
         VALUES ${placeholders.join(", ")}`,
        values,
      );
    }

    await client.query("UPDATE public.imports SET status = 'completed' WHERE id = $1", [importId]);
    await client.query("COMMIT");
    transactionStarted = false;

    response.status(201).json({
      id: importId,
      fileName: file.originalname,
      totalRecords: parsed.totalRecords,
      validRecords: parsed.validRows.length,
      rejectedRecords: parsed.rejectedRows.length,
      rejectionDetails: parsed.rejectedRows.slice(0, 50),
    });
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }
    throw error;
  } finally {
    client.release();
  }
};

export const app = createApp();