import { prisma } from "@motor-whatsapp/db";
import { dispatchQueue, type DispatchJobData } from "../queue/dispatch-queue.js";

export interface EligibleAttendanceRow {
  attendanceId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  messageTemplate: string;
  returnDays: number;
  attendedAt: Date;
  daysSinceAttended: number;
  organizationId: string;
}

/**
 * Clientes elegíveis: atendimento mais recente por (cliente, serviço) já atingiu
 * return_days, o serviço está ativo, a organização está CONNECTED e o cliente não
 * foi notificado nos últimos 15 dias para esse atendimento.
 */
export async function findEligibleAttendances(): Promise<EligibleAttendanceRow[]> {
  return prisma.$queryRaw<EligibleAttendanceRow[]>`
    SELECT
      a.id AS "attendanceId",
      c.id AS "customerId",
      c.name AS "customerName",
      c.phone AS "customerPhone",
      s.name AS "serviceName",
      s.message_template AS "messageTemplate",
      s.return_days AS "returnDays",
      a.attended_at AS "attendedAt",
      (CURRENT_DATE - a.attended_at)::int AS "daysSinceAttended",
      o.id AS "organizationId"
    FROM attendances a
    JOIN customers c ON a.customer_id = c.id
    JOIN services s ON a.service_id = s.id
    JOIN organizations o ON c.organization_id = o.id
    WHERE
      s.active = true
      AND (CURRENT_DATE - a.attended_at) >= s.return_days
      AND NOT EXISTS (
        SELECT 1 FROM attendances a2
        WHERE a2.customer_id = a.customer_id
          AND a2.service_id = a.service_id
          AND a2.attended_at > a.attended_at
      )
      AND (a.last_notified_at IS NULL OR a.last_notified_at < NOW() - INTERVAL '15 days')
      AND o.whatsapp_status = 'CONNECTED'
  `;
}

export async function runEligibilityCheck(): Promise<{ enqueued: number }> {
  const rows = await findEligibleAttendances();

  for (const row of rows) {
    const jobData: DispatchJobData = {
      attendanceId: row.attendanceId,
      customerId: row.customerId,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
      serviceName: row.serviceName,
      daysSinceAttended: row.daysSinceAttended,
      messageTemplate: row.messageTemplate,
    };

    // jobId = attendanceId evita duplicar o job se o cron rodar de novo antes do
    // worker processar o anterior (BullMQ ignora adds com jobId já ativo/waiting).
    await dispatchQueue.add("dispatch", jobData, { jobId: row.attendanceId });
  }

  return { enqueued: rows.length };
}
