import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID } from "@motor-whatsapp/db";
import { HttpError } from "../lib/http-error.js";
import { isValidPhone } from "../lib/phone.js";

interface CreateAttendanceBody {
  customer?: { name?: unknown; phone?: unknown };
  serviceId?: unknown;
  attendedAt?: unknown;
}

export async function attendancesRoutes(app: FastifyInstance) {
  app.post<{ Body: CreateAttendanceBody }>("/attendances", async (request, reply) => {
    const { customer, serviceId, attendedAt } = request.body ?? {};

    const customerName = customer?.name;
    const customerPhone = customer?.phone;

    if (typeof customerName !== "string" || customerName.trim().length === 0) {
      throw HttpError.badRequest("customer.name é obrigatório");
    }
    if (typeof customerPhone !== "string" || !isValidPhone(customerPhone)) {
      throw HttpError.badRequest("customer.phone inválido (esperado formato E.164, ex: +5511987654321)");
    }
    if (typeof serviceId !== "string" || serviceId.trim().length === 0) {
      throw HttpError.badRequest("serviceId é obrigatório");
    }
    if (typeof attendedAt !== "string" || Number.isNaN(Date.parse(attendedAt))) {
      throw HttpError.badRequest("attendedAt inválido (esperado data ISO 8601)");
    }

    const service = await app.prisma.service.findFirst({
      where: { id: serviceId, organizationId: DEFAULT_ORG_ID },
    });
    if (!service) {
      throw HttpError.notFound("Serviço não encontrado para esta organização");
    }

    const dbCustomer = await app.prisma.customer.upsert({
      where: { organizationId_phone: { organizationId: DEFAULT_ORG_ID, phone: customerPhone } },
      update: {},
      create: {
        organizationId: DEFAULT_ORG_ID,
        name: customerName,
        phone: customerPhone,
      },
    });

    const attendance = await app.prisma.attendance.create({
      data: {
        customerId: dbCustomer.id,
        serviceId: service.id,
        attendedAt: new Date(attendedAt),
      },
    });

    reply.status(201).send({ attendanceId: attendance.id, customerId: dbCustomer.id });
  });
}
