import { parse } from "csv-parse/sync";
import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID } from "@motor-whatsapp/db";
import { HttpError } from "../lib/http-error.js";
import { isValidPhone } from "../lib/phone.js";

interface CsvRow {
  customer_name?: string;
  customer_phone?: string;
  service_name?: string;
  attended_at?: string;
}

interface ImportError {
  row: number;
  reason: string;
}

export async function attendancesImportRoutes(app: FastifyInstance) {
  app.post("/attendances/import-csv", async (request, reply) => {
    const file = await request.file();
    if (!file) {
      throw HttpError.badRequest("Arquivo CSV não enviado (campo multipart esperado)");
    }

    const buffer = await file.toBuffer();

    let records: CsvRow[];
    try {
      records = parse(buffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      }) as CsvRow[];
    } catch (e) {
      throw HttpError.badRequest(
        `CSV inválido: ${e instanceof Error ? e.message : "erro de parsing"}`,
      );
    }

    const services = await app.prisma.service.findMany({
      where: { organizationId: DEFAULT_ORG_ID },
    });
    const servicesByName = new Map(services.map((s) => [s.name, s]));

    const errors: ImportError[] = [];
    let successCount = 0;

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const rowNumber = i + 1;

      const customerName = row.customer_name?.trim();
      const customerPhone = row.customer_phone?.trim();
      const serviceName = row.service_name?.trim();
      const attendedAtRaw = row.attended_at?.trim();

      if (!customerName) {
        errors.push({ row: rowNumber, reason: "customer_name ausente" });
        continue;
      }
      if (!customerPhone || !isValidPhone(customerPhone)) {
        errors.push({ row: rowNumber, reason: "customer_phone inválido" });
        continue;
      }
      const service = serviceName ? servicesByName.get(serviceName) : undefined;
      if (!service) {
        errors.push({
          row: rowNumber,
          reason: `service_name '${serviceName ?? ""}' não encontrado`,
        });
        continue;
      }
      if (!attendedAtRaw || Number.isNaN(Date.parse(attendedAtRaw))) {
        errors.push({ row: rowNumber, reason: "attended_at inválido" });
        continue;
      }

      const customer = await app.prisma.customer.upsert({
        where: {
          organizationId_phone: { organizationId: DEFAULT_ORG_ID, phone: customerPhone },
        },
        update: {},
        create: { organizationId: DEFAULT_ORG_ID, name: customerName, phone: customerPhone },
      });

      await app.prisma.attendance.create({
        data: {
          customerId: customer.id,
          serviceId: service.id,
          attendedAt: new Date(attendedAtRaw),
        },
      });

      successCount++;
    }

    reply.send({ totalRows: records.length, successCount, errors });
  });
}
