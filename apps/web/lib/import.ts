import { apiFetch } from "./api";

export interface ImportRowError {
  row: number;
  reason: string;
}

export interface ImportCsvResult {
  totalRows: number;
  successCount: number;
  errors: ImportRowError[];
}

export function importAttendancesCsv(file: File): Promise<ImportCsvResult> {
  const formData = new FormData();
  formData.append("file", file);

  return apiFetch("/api/v1/attendances/import-csv", {
    method: "POST",
    body: formData,
  });
}
