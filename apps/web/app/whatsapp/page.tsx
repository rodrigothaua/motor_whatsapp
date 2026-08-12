"use client";

import { useEffect, useState } from "react";
import { ApiError } from "../../lib/api";
import {
  connectWhatsapp,
  getWhatsappStatus,
  mockConnectWhatsapp,
  type WhatsappStatus,
} from "../../lib/whatsapp";

const STATUS_LABEL: Record<WhatsappStatus, string> = {
  DISCONNECTED: "Desconectado",
  PENDING: "Aguardando pareamento",
  CONNECTED: "Conectado",
};

const STATUS_COLOR: Record<WhatsappStatus, string> = {
  DISCONNECTED: "text-zinc-500",
  PENDING: "text-amber-600 dark:text-amber-400",
  CONNECTED: "text-green-600 dark:text-green-400",
};

export default function WhatsappPage() {
  const [status, setStatus] = useState<WhatsappStatus | null>(null);
  const [qrCodeStub, setQrCodeStub] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState(false);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const result = await getWhatsappStatus();
      setStatus(result.status);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao consultar status.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleConnect() {
    setActionPending(true);
    setError(null);
    try {
      const result = await connectWhatsapp();
      setStatus(result.status);
      setQrCodeStub(result.qrCodeStub);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao iniciar conexão.");
    } finally {
      setActionPending(false);
    }
  }

  async function handleMockConnect() {
    setActionPending(true);
    setError(null);
    try {
      const result = await mockConnectWhatsapp();
      setStatus(result.status);
      setQrCodeStub(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao forçar conexão.");
    } finally {
      setActionPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Conexão WhatsApp</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          O motor só dispara mensagens quando a instância estiver conectada.
        </p>
      </div>

      {loading && <p className="text-sm text-zinc-500">Carregando...</p>}
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {!loading && status && (
        <div className="flex flex-col gap-4 rounded-lg border border-black/10 p-4 dark:border-white/10">
          <p>
            Status atual:{" "}
            <span className={`font-medium ${STATUS_COLOR[status]}`}>
              {STATUS_LABEL[status]}
            </span>
          </p>

          {qrCodeStub && status === "PENDING" && (
            <div className="rounded border border-dashed border-black/20 p-4 text-center text-sm dark:border-white/20">
              <p className="mb-2 text-zinc-500">QR Code (simulado)</p>
              <code className="break-all">{qrCodeStub}</code>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleConnect}
              disabled={actionPending}
              className="rounded bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
            >
              {status === "DISCONNECTED" ? "Conectar" : "Gerar novo QR Code"}
            </button>

            {process.env.NODE_ENV !== "production" && status !== "CONNECTED" && (
              <button
                type="button"
                onClick={handleMockConnect}
                disabled={actionPending}
                className="rounded border border-black/15 px-4 py-2 text-sm dark:border-white/20"
              >
                Forçar conexão (simular pareamento)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
