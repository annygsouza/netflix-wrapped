import { describe, expect, it } from "vitest";
import { CsvFormatError, parseViewingCsv } from "./csv.js";

describe("parseViewingCsv", () => {
  it("normaliza títulos e transforma registros válidos", () => {
    const result = parseViewingCsv(
      "watched_at,series_title,season_number\n2025-01-03,Dark,1\n2025-01-04,Dark,\n",
    );

    expect(result.totalRecords).toBe(2);
    expect(result.validRows).toEqual([
      {
        watchedAt: "2025-01-03",
        originalTitle: "Dark",
        normalizedTitle: "dark",
        seasonNumber: 1,
      },
      {
        watchedAt: "2025-01-04",
        originalTitle: "Dark",
        normalizedTitle: "dark",
        seasonNumber: null,
      },
    ]);
    expect(result.rejectedRows).toEqual([]);
  });

  it("separa linhas inválidas sem descartar as válidas", () => {
    const result = parseViewingCsv(
      "watched_at,series_title,season_number\n2025-02-29,Dark,1\n2025-03-01, ,0\n2025-03-02,Dark,2\n",
    );

    expect(result.totalRecords).toBe(3);
    expect(result.validRows).toHaveLength(1);
    expect(result.rejectedRows).toHaveLength(2);
    expect(result.rejectedRows[0].recordNumber).toBe(2);
    expect(result.rejectedRows[1].recordNumber).toBe(3);
  });

  it("rejeita cabeçalhos ausentes ou desconhecidos", () => {
    expect(() => parseViewingCsv("date,title\n2025-01-01,Dark\n")).toThrow(CsvFormatError);
    expect(() =>
      parseViewingCsv("watched_at,series_title,extra\n2025-01-01,Dark,value\n"),
    ).toThrow(CsvFormatError);
  });
});