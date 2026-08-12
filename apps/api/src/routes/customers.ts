import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID } from "@motor-whatsapp/db";

interface CustomerAttendanceRow {
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceId: string;
  serviceName: string;
  returnDays: number;
  attendedAt: Date;
  lastNotifiedAt: Date | null;
  daysSinceAttended: number;
}

export async function customersRoutes(app: FastifyInstance) {
  app.get("/customers", async () => {
    const rows = await app.prisma.$queryRaw<CustomerAttendanceRow[]>`
      SELECT
        c.id AS "customerId",
        c.name AS "customerName",
        c.phone AS "customerPhone",
        s.id AS "serviceId",
        s.name AS "serviceName",
        s.return_days AS "returnDays",
        a.attended_at AS "attendedAt",
        a.last_notified_at AS "lastNotifiedAt",
        (CURRENT_DATE - a.attended_at)::int AS "daysSinceAttended"
      FROM attendances a
      JOIN customers c ON a.customer_id = c.id
      JOIN services s ON a.service_id = s.id
      WHERE
        c.organization_id = ${DEFAULT_ORG_ID}
        AND NOT EXISTS (
          SELECT 1 FROM attendances a2
          WHERE a2.customer_id = a.customer_id
            AND a2.service_id = a.service_id
            AND a2.attended_at > a.attended_at
        )
      ORDER BY c.name ASC
    `;

    const customers = rows.map((row) => ({
      ...row,
      daysRemaining: row.returnDays - row.daysSinceAttended,
      eligible: row.daysSinceAttended >= row.returnDays,
    }));

    return { customers };
  });
}
