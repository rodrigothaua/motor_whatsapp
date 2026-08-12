import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID, prisma } from "@motor-whatsapp/db";
import supertest from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";

describe("POST /api/v1/webhooks/attendance", () => {
  let app: FastifyInstance;
  let serviceId: string;
  let apiKey: string;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();

    const org = await prisma.organization.findUniqueOrThrow({
      where: { id: DEFAULT_ORG_ID },
    });
    apiKey = org.apiKey;

    const service = await prisma.service.create({
      data: {
        organizationId: DEFAULT_ORG_ID,
        name: "Corte de cabelo",
        returnDays: 25,
        messageTemplate: "{nome}",
      },
    });
    serviceId = service.id;
  });

  beforeEach(async () => {
    await prisma.attendance.deleteMany({ where: { service: { organizationId: DEFAULT_ORG_ID } } });
    await prisma.customer.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
  });

  afterAll(async () => {
    await prisma.attendance.deleteMany({ where: { service: { organizationId: DEFAULT_ORG_ID } } });
    await prisma.customer.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await app.close();
  });

  it("registra o atendimento com API key válida e serviceId", async () => {
    const response = await supertest(app.server)
      .post("/api/v1/webhooks/attendance")
      .set("X-Api-Key", apiKey)
      .send({
        customerName: "Maria",
        customerPhone: "+5511987654321",
        serviceId,
        attendedAt: "2026-07-01",
      });

    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty("attendanceId");
  });

  it("registra o atendimento com API key válida e serviceName", async () => {
    const response = await supertest(app.server)
      .post("/api/v1/webhooks/attendance")
      .set("X-Api-Key", apiKey)
      .send({
        customerName: "João",
        customerPhone: "+5511911112222",
        serviceName: "Corte de cabelo",
        attendedAt: "2026-07-02",
      });

    expect(response.status).toBe(201);
  });

  it("rejeita com 401 quando a API key está ausente", async () => {
    const response = await supertest(app.server).post("/api/v1/webhooks/attendance").send({
      customerName: "Maria",
      customerPhone: "+5511987654321",
      serviceId,
      attendedAt: "2026-07-01",
    });

    expect(response.status).toBe(401);
  });

  it("rejeita com 401 quando a API key é inválida", async () => {
    const response = await supertest(app.server)
      .post("/api/v1/webhooks/attendance")
      .set("X-Api-Key", "chave-invalida")
      .send({
        customerName: "Maria",
        customerPhone: "+5511987654321",
        serviceId,
        attendedAt: "2026-07-01",
      });

    expect(response.status).toBe(401);
  });

  it("rejeita com 400 e detalha campos ausentes", async () => {
    const response = await supertest(app.server)
      .post("/api/v1/webhooks/attendance")
      .set("X-Api-Key", apiKey)
      .send({ customerName: "Maria" });

    expect(response.status).toBe(400);
    expect(response.body.missingFields).toEqual(
      expect.arrayContaining(["customerPhone", "serviceId ou serviceName", "attendedAt"]),
    );
  });
});
