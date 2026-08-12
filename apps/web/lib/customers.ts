import { apiFetch } from "./api";

export interface CustomerAttendance {
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceId: string;
  serviceName: string;
  returnDays: number;
  attendedAt: string;
  lastNotifiedAt: string | null;
  daysSinceAttended: number;
  daysRemaining: number;
  eligible: boolean;
}

export function listCustomers(): Promise<{ customers: CustomerAttendance[] }> {
  return apiFetch("/api/v1/customers");
}
