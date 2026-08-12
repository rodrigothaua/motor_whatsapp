"use client";

import { useEffect, useState } from "react";
import { ApiError } from "../../lib/api";
import { listCustomers, type CustomerAttendance } from "../../lib/customers";

function statusLabel(row: CustomerAttendance): string {
  if (row.eligible) return "Elegível";
  if (row.daysRemaining === 1) return "1 dia restante";
  return `${row.daysRemaining} dias restantes`;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerAttendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const { customers } = await listCustomers();
        setCustomers(customers);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Falha ao carregar clientes.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Clientes</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Atendimento mais recente de cada cliente por serviço e status de elegibilidade
          para reengajamento.
        </p>
      </div>

      {loading && <p className="text-sm text-zinc-500">Carregando...</p>}
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {!loading && !error && customers.length === 0 && (
        <p className="text-sm text-zinc-500">Nenhum atendimento registrado ainda.</p>
      )}

      {customers.length > 0 && (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-black/10 text-left dark:border-white/10">
              <th className="py-2 pr-2">Cliente</th>
              <th className="py-2 pr-2">Telefone</th>
              <th className="py-2 pr-2">Serviço</th>
              <th className="py-2 pr-2">Último atendimento</th>
              <th className="py-2 pr-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((row) => (
              <tr
                key={`${row.customerId}-${row.serviceId}`}
                className="border-b border-black/5 dark:border-white/5"
              >
                <td className="py-2 pr-2">{row.customerName}</td>
                <td className="py-2 pr-2">{row.customerPhone}</td>
                <td className="py-2 pr-2">{row.serviceName}</td>
                <td className="py-2 pr-2">
                  {new Date(row.attendedAt).toLocaleDateString("pt-BR")}
                </td>
                <td className="py-2 pr-2">
                  <span
                    className={
                      row.eligible
                        ? "font-medium text-amber-600 dark:text-amber-400"
                        : "text-zinc-500"
                    }
                  >
                    {statusLabel(row)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
