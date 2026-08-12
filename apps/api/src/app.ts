import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import { prisma } from "@motor-whatsapp/db";
import { HttpError } from "./lib/http-error.js";
import { attendancesImportRoutes } from "./routes/attendances-import.js";
import { attendancesRoutes } from "./routes/attendances.js";
import { customersRoutes } from "./routes/customers.js";
import { healthRoutes } from "./routes/health.js";
import { servicesRoutes } from "./routes/services.js";
import { webhooksRoutes } from "./routes/webhooks.js";
import { whatsappRoutes } from "./routes/whatsapp.js";

declare module "fastify" {
  interface FastifyInstance {
    prisma: typeof prisma;
  }
}

export function buildApp(): FastifyInstance {
  const app = Fastify({
    logger: {
      transport:
        process.env.NODE_ENV !== "production"
          ? { target: "pino-pretty" }
          : undefined,
    },
  });

  app.decorate("prisma", prisma);
  app.register(cors, {
    origin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
    methods: ["GET", "POST", "PATCH", "DELETE"],
  });
  app.register(multipart);

  app.setErrorHandler((error: FastifyError | HttpError, _request, reply) => {
    if (error instanceof HttpError) {
      reply.status(error.statusCode).send({
        error: error.message,
        ...(error.details && typeof error.details === "object" ? error.details : {}),
      });
      return;
    }

    if (error.validation) {
      reply.status(400).send({ error: error.message });
      return;
    }

    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      reply.status(error.statusCode).send({ error: error.message });
      return;
    }

    app.log.error(error);
    reply.status(500).send({ error: "Erro interno do servidor" });
  });

  app.register(healthRoutes);
  app.register(servicesRoutes, { prefix: "/api/v1" });
  app.register(attendancesRoutes, { prefix: "/api/v1" });
  app.register(attendancesImportRoutes, { prefix: "/api/v1" });
  app.register(customersRoutes, { prefix: "/api/v1" });
  app.register(webhooksRoutes, { prefix: "/api/v1" });
  app.register(whatsappRoutes, { prefix: "/api/v1" });

  return app;
}
