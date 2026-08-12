import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID } from "@motor-whatsapp/db";
import { HttpError } from "../lib/http-error.js";
import { templateWarnings } from "../lib/template-warnings.js";

interface CreateServiceBody {
  name?: unknown;
  returnDays?: unknown;
  messageTemplate?: unknown;
}

interface UpdateServiceBody {
  name?: unknown;
  returnDays?: unknown;
  messageTemplate?: unknown;
  active?: unknown;
}

function assertValidReturnDays(returnDays: unknown): asserts returnDays is number {
  if (typeof returnDays !== "number" || !Number.isInteger(returnDays) || returnDays <= 0) {
    throw HttpError.badRequest("return_days deve ser maior que zero");
  }
}

function assertValidName(name: unknown): asserts name is string {
  if (typeof name !== "string" || name.trim().length === 0) {
    throw HttpError.badRequest("name é obrigatório");
  }
}

function assertValidMessageTemplate(
  messageTemplate: unknown,
): asserts messageTemplate is string {
  if (typeof messageTemplate !== "string" || messageTemplate.trim().length === 0) {
    throw HttpError.badRequest("messageTemplate é obrigatório");
  }
}

export async function servicesRoutes(app: FastifyInstance) {
  app.post<{ Body: CreateServiceBody }>("/services", async (request, reply) => {
    const { name, returnDays, messageTemplate } = request.body ?? {};

    assertValidName(name);
    assertValidReturnDays(returnDays);
    assertValidMessageTemplate(messageTemplate);

    const service = await app.prisma.service.create({
      data: {
        organizationId: DEFAULT_ORG_ID,
        name,
        returnDays,
        messageTemplate,
      },
    });

    const warnings = templateWarnings(messageTemplate);

    reply.status(201).send({
      ...service,
      ...(warnings.length > 0 ? { warnings } : {}),
    });
  });

  app.get("/services", async () => {
    const services = await app.prisma.service.findMany({
      where: { organizationId: DEFAULT_ORG_ID },
      orderBy: { createdAt: "asc" },
    });

    return { services };
  });

  app.patch<{ Params: { id: string }; Body: UpdateServiceBody }>(
    "/services/:id",
    async (request) => {
      const { id } = request.params;
      const { name, returnDays, messageTemplate, active } = request.body ?? {};

      const existing = await app.prisma.service.findFirst({
        where: { id, organizationId: DEFAULT_ORG_ID },
      });
      if (!existing) {
        throw HttpError.notFound("Serviço não encontrado");
      }

      if (name !== undefined) assertValidName(name);
      if (returnDays !== undefined) assertValidReturnDays(returnDays);
      if (messageTemplate !== undefined) assertValidMessageTemplate(messageTemplate);
      if (active !== undefined && typeof active !== "boolean") {
        throw HttpError.badRequest("active deve ser um booleano");
      }

      return app.prisma.service.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(returnDays !== undefined ? { returnDays } : {}),
          ...(messageTemplate !== undefined ? { messageTemplate } : {}),
          ...(active !== undefined ? { active } : {}),
        },
      });
    },
  );
}
