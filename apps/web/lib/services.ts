import { apiFetch } from "./api";

export interface Service {
  id: string;
  organizationId: string;
  name: string;
  returnDays: number;
  messageTemplate: string;
  active: boolean;
  createdAt: string;
  warnings?: string[];
}

export interface CreateServiceInput {
  name: string;
  returnDays: number;
  messageTemplate: string;
}

export interface UpdateServiceInput {
  name?: string;
  returnDays?: number;
  messageTemplate?: string;
  active?: boolean;
}

export function listServices(): Promise<{ services: Service[] }> {
  return apiFetch("/api/v1/services");
}

export function createService(input: CreateServiceInput): Promise<Service> {
  return apiFetch("/api/v1/services", { method: "POST", body: JSON.stringify(input) });
}

export function updateService(id: string, input: UpdateServiceInput): Promise<Service> {
  return apiFetch(`/api/v1/services/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
