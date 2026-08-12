import { renderTemplate } from "./message-template.js";
import type { DispatchJobData } from "./dispatch-queue.js";
import type { SendResult, WhatsappSender } from "../whatsapp/whatsapp-sender.js";

export interface DispatchProcessorDeps {
  sender: WhatsappSender;
  sleep: (ms: number) => Promise<void>;
  randomDelayMs: () => number;
  markAttendanceNotified: (attendanceId: string) => Promise<void>;
  createDispatchLog: (
    attendanceId: string,
    status: "SUCCESS" | "FAILED",
    errorMessage?: string,
  ) => Promise<void>;
}

export async function processDispatchJob(
  data: DispatchJobData,
  deps: DispatchProcessorDeps,
): Promise<SendResult> {
  const message = renderTemplate(data.messageTemplate, {
    customerName: data.customerName,
    serviceName: data.serviceName,
    daysSinceAttended: data.daysSinceAttended,
  });

  const result = await deps.sender.send(data.customerPhone, message);

  if (result.success) {
    await deps.markAttendanceNotified(data.attendanceId);
    await deps.createDispatchLog(data.attendanceId, "SUCCESS");
  } else {
    await deps.createDispatchLog(data.attendanceId, "FAILED", result.error);
  }

  await deps.sleep(deps.randomDelayMs());

  return result;
}
