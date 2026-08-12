import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID } from "@motor-whatsapp/db";

export async function whatsappRoutes(app: FastifyInstance) {
  app.post("/whatsapp/connect", async () => {
    const organization = await app.prisma.organization.update({
      where: { id: DEFAULT_ORG_ID },
      data: { whatsappStatus: "PENDING" },
    });

    return {
      status: organization.whatsappStatus,
      qrCodeStub: `mock-qr-code-${organization.id}-${Date.now()}`,
    };
  });

  app.get("/whatsapp/status", async () => {
    const organization = await app.prisma.organization.findUniqueOrThrow({
      where: { id: DEFAULT_ORG_ID },
    });

    return { status: organization.whatsappStatus };
  });

  app.post("/whatsapp/mock-connect", async (_request, reply) => {
    if (process.env.NODE_ENV === "production") {
      reply.status(404).send({ error: "Not Found" });
      return;
    }

    const organization = await app.prisma.organization.update({
      where: { id: DEFAULT_ORG_ID },
      data: { whatsappStatus: "CONNECTED" },
    });

    return { status: organization.whatsappStatus };
  });
}
