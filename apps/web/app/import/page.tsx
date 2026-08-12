"use client";

import { useState, type FormEvent } from "react";
import { ApiError } from "../../lib/api";
import { importAttendancesCsv, type ImportCsvResult } from "../../lib/import";

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportCsvResult | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setResult(null);

    if (!file) {
      setError("Selecione um arquivo CSV.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await importAttendancesCsv(file);
      setResult(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao importar CSV.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Importar atendimentos via CSV</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Colunas esperadas: <code>customer_name, customer_phone, service_name, attended_at</code>
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-lg border border-black/10 p-4 dark:border-white/10"
      >
        <label className="flex flex-col gap-1 text-sm">
          <span>Arquivo CSV</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-sm"
            suppressHydrationWarning
          />
        </label>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-fit rounded bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {submitting ? "Importando..." : "Importar"}
        </button>
      </form>

      {result && (
        <div className="flex flex-col gap-3 rounded-lg border border-black/10 p-4 dark:border-white/10">
          <h2 className="font-medium">Resumo da importação</h2>
          <ul className="text-sm">
            <li>Linhas processadas: {result.totalRows}</li>
            <li>Importadas com sucesso: {result.successCount}</li>
            <li>Com erro: {result.errors.length}</li>
          </ul>

          {result.errors.length > 0 && (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/10 text-left dark:border-white/10">
                  <th className="py-2 pr-2">Linha</th>
                  <th className="py-2 pr-2">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {result.errors.map((err) => (
                  <tr key={err.row} className="border-b border-black/5 dark:border-white/5">
                    <td className="py-2 pr-2">{err.row}</td>
                    <td className="py-2 pr-2 text-red-600 dark:text-red-400">{err.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
