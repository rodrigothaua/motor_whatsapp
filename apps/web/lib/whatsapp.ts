import { apiFetch } from "./api";

export type WhatsappStatus = "DISCONNECTED" | "PENDING" | "CONNECTED";

export interface WhatsappStatusResponse {
  status: WhatsappStatus;
}

export interface WhatsappConnectResponse extends WhatsappStatusResponse {
  qrCodeStub: string;
}

export function getWhatsappStatus(): Promise<WhatsappStatusResponse> {
  return apiFetch("/api/v1/whatsapp/status");
}

export function connectWhatsapp(): Promise<WhatsappConnectResponse> {
  return apiFetch("/api/v1/whatsapp/connect", { method: "POST" });
}

export function mockConnectWhatsapp(): Promise<WhatsappStatusResponse> {
  return apiFetch("/api/v1/whatsapp/mock-connect", { method: "POST" });
}
