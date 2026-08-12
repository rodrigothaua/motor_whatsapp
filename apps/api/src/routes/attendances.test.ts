import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID, prisma } from "@motor-whatsapp/db";
import supertest from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";

describe("/api/v1/attendances", () => {
  let app: FastifyInstance;
  let serviceId: string;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();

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

  it("cria cliente e atendimento quando o cliente ainda não existe", async () => {
    const response = await supertest(app.server)
      .post("/api/v1/attendances")
      .send({
        customer: { name: "Maria", phone: "+5511987654321" },
        serviceId,
        attendedAt: "2026-07-01",
      });

    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty("attendanceId");
    expect(response.body).toHaveProperty("customerId");

    const customers = await prisma.customer.findMany({
      where: { organizationId: DEFAULT_ORG_ID },
    });
    expect(customers).toHaveLength(1);
    expect(customers[0].name).toBe("Maria");
  });

  it("não duplica o cliente ao registrar um segundo atendimento para o mesmo telefone", async () => {
    const existing = await prisma.customer.create({
      data: { organizationId: DEFAULT_ORG_ID, name: "João", phone: "+5511911112222" },
    });

    const response = await supertest(app.server)
      .post("/api/v1/attendances")
      .send({
        customer: { name: "João", phone: "+5511911112222" },
        serviceId,
        attendedAt: "2026-07-05",
      });

    expect(response.status).toBe(201);
    expect(response.body.customerId).toBe(existing.id);

    const customers = await prisma.customer.findMany({
      where: { organizationId: DEFAULT_ORG_ID },
    });
    expect(customers).toHaveLength(1);
  });

  it("rejeita quando serviceId não existe ou não pertence à organização", async () => {
    const response = await supertest(app.server)
      .post("/api/v1/attendances")
      .send({
        customer: { name: "Maria", phone: "+5511987654321" },
        serviceId: "00000000-0000-0000-0000-000000000099",
        attendedAt: "2026-07-01",
      });

    expect(response.status).toBe(404);
  });

  it("rejeita telefone em formato inválido", async () => {
    const response = await supertest(app.server)
      .post("/api/v1/attendances")
      .send({
        customer: { name: "Maria", phone: "11987654321" },
        serviceId,
        attendedAt: "2026-07-01",
      });

    expect(response.status).toBe(400);
  });

  it("rejeita quando o nome do cliente está ausente", async () => {
    const response = await supertest(app.server)
      .post("/api/v1/attendances")
      .send({
        customer: { phone: "+5511987654321" },
        serviceId,
        attendedAt: "2026-07-01",
      });

    expect(response.status).toBe(400);
  });
});
