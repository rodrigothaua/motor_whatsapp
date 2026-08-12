import type { FastifyInstance } from "fastify";
import { HttpError } from "../lib/http-error.js";
import { isValidPhone } from "../lib/phone.js";

interface WebhookAttendanceBody {
  customerName?: unknown;
  customerPhone?: unknown;
  serviceId?: unknown;
  serviceName?: unknown;
  attendedAt?: unknown;
}

export async function webhooksRoutes(app: FastifyInstance) {
  app.post<{ Body: WebhookAttendanceBody }>("/webhooks/attendance", async (request, reply) => {
    const apiKey = request.headers["x-api-key"];

    if (typeof apiKey !== "string" || apiKey.trim().length === 0) {
      throw HttpError.unauthorized("API key inválida");
    }

    const organization = await app.prisma.organization.findUnique({ where: { apiKey } });
    if (!organization) {
      throw HttpError.unauthorized("API key inválida");
    }

    const { customerName, customerPhone, serviceId, serviceName, attendedAt } =
      request.body ?? {};

    const missingFields: string[] = [];
    if (typeof customerName !== "string" || customerName.trim().length === 0) {
      missingFields.push("customerName");
    }
    if (typeof customerPhone !== "string" || customerPhone.trim().length === 0) {
      missingFields.push("customerPhone");
    }
    const hasServiceId = typeof serviceId === "string" && serviceId.trim().length > 0;
    const hasServiceName = typeof serviceName === "string" && serviceName.trim().length > 0;
    if (!hasServiceId && !hasServiceName) {
      missingFields.push("serviceId ou serviceName");
    }
    if (typeof attendedAt !== "string" || attendedAt.trim().length === 0) {
      missingFields.push("attendedAt");
    }

    if (missingFields.length > 0) {
      throw HttpError.badRequest("Campos obrigatórios ausentes", { missingFields });
    }

    if (!isValidPhone(customerPhone as string)) {
      throw HttpError.badRequest("customerPhone inválido (esperado formato E.164)");
    }
    if (Number.isNaN(Date.parse(attendedAt as string))) {
      throw HttpError.badRequest("attendedAt inválido (esperado data ISO 8601)");
    }

    const service = await app.prisma.service.findFirst({
      where: {
        organizationId: organization.id,
        ...(hasServiceId ? { id: serviceId as string } : { name: serviceName as string }),
      },
    });
    if (!service) {
      throw HttpError.notFound("Serviço não encontrado para esta organização");
    }

    const customer = await app.prisma.customer.upsert({
      where: {
        organizationId_phone: {
          organizationId: organization.id,
          phone: customerPhone as string,
        },
      },
      update: {},
      create: {
        organizationId: organization.id,
        name: customerName as string,
        phone: customerPhone as string,
      },
    });

    const attendance = await app.prisma.attendance.create({
      data: {
        customerId: customer.id,
        serviceId: service.id,
        attendedAt: new Date(attendedAt as string),
      },
    });

    reply.status(201).send({ attendanceId: attendance.id });
  });
}
