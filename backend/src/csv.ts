import Papa from "papaparse";
import { z } from "zod";

const requiredHeaders = ["watched_at", "series_title"];
const allowedHeaders = new Set([...requiredHeaders, "season_number"]);

const isCalendarDate = (value: string): boolean => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const viewingRowSchema = z.object({
  watched_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "use o formato AAAA-MM-DD" })
    .refine(isCalendarDate, "informe uma data válida"),
  series_title: z.string().trim().min(1, { error: "informe o título da série" }),
  season_number: z.preprocess(
    (value) => {
      if (typeof value !== "string" || value.trim() === "") {
        return undefined;
      }

      return Number(value);
    },
    z
      .number()
      .int({ error: "a temporada deve ser um número inteiro" })
      .positive({ error: "a temporada deve ser maior que zero" })
      .optional(),
  ),
});

export type ViewingRow = {
  watchedAt: string;
  originalTitle: string;
  normalizedTitle: string;
  seasonNumber: number | null;
};

export type RejectedRow = {
  recordNumber: number;
  errors: string[];
};

export type ParsedViewingCsv = {
  totalRecords: number;
  validRows: ViewingRow[];
  rejectedRows: RejectedRow[];
};

export class CsvFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CsvFormatError";
  }
}

export const parseViewingCsv = (csvText: string): ParsedViewingCsv => {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.replace(/^\uFEFF/, "").trim(),
  });

  if (parsed.errors.length > 0) {
    throw new CsvFormatError("O CSV contém linhas ou aspas malformadas.");
  }

  const headers = parsed.meta.fields ?? [];
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  const unexpectedHeaders = headers.filter((header) => !allowedHeaders.has(header));

  if (missingHeaders.length > 0) {
    throw new CsvFormatError(`Colunas obrigatórias ausentes: ${missingHeaders.join(", ")}.`);
  }

  if (unexpectedHeaders.length > 0) {
    throw new CsvFormatError(`Colunas não reconhecidas: ${unexpectedHeaders.join(", ")}.`);
  }

  const validRows: ViewingRow[] = [];
  const rejectedRows: RejectedRow[] = [];

  parsed.data.forEach((record, index) => {
    const result = viewingRowSchema.safeParse(record);

    if (!result.success) {
      rejectedRows.push({
        recordNumber: index + 2,
        errors: result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      });
      return;
    }

    const title = result.data.series_title;
    validRows.push({
      watchedAt: result.data.watched_at,
      originalTitle: title,
      normalizedTitle: title.toLocaleLowerCase("pt-BR"),
      seasonNumber: result.data.season_number ?? null,
    });
  });

  return {
    totalRecords: parsed.data.length,
    validRows,
    rejectedRows,
  };
};