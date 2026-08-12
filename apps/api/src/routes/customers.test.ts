import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID, prisma } from "@motor-whatsapp/db";
import supertest from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

describe("GET /api/v1/customers", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  beforeEach(async () => {
    await prisma.attendance.deleteMany({ where: { service: { organizationId: DEFAULT_ORG_ID } } });
    await prisma.customer.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
  });

  afterAll(async () => {
    await prisma.attendance.deleteMany({ where: { service: { organizationId: DEFAULT_ORG_ID } } });
    await prisma.customer.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await app.close();
  });

  it("retorna o cliente com dias restantes quando ainda não venceu o prazo", async () => {
    const service = await prisma.service.create({
      data: { organizationId: DEFAULT_ORG_ID, name: "Corte", returnDays: 25, messageTemplate: "{nome}" },
    });
    const customer = await prisma.customer.create({
      data: { organizationId: DEFAULT_ORG_ID, name: "Maria", phone: "+5511900000001" },
    });
    await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(10) },
    });

    const response = await supertest(app.server).get("/api/v1/customers");

    expect(response.status).toBe(200);
    expect(response.body.customers).toHaveLength(1);
    const row = response.body.customers[0];
    expect(row.customerName).toBe("Maria");
    expect(row.eligible).toBe(false);
    expect(row.daysRemaining).toBe(15);
  });

  it("marca como elegível quando o prazo já foi atingido", async () => {
    const service = await prisma.service.create({
      data: { organizationId: DEFAULT_ORG_ID, name: "Corte", returnDays: 10, messageTemplate: "{nome}" },
    });
    const customer = await prisma.customer.create({
      data: { organizationId: DEFAULT_ORG_ID, name: "João", phone: "+5511900000002" },
    });
    await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(15) },
    });

    const response = await supertest(app.server).get("/api/v1/customers");
    const row = response.body.customers.find((c: { customerName: string }) => c.customerName === "João");

    expect(row.eligible).toBe(true);
    expect(row.daysRemaining).toBeLessThanOrEqual(0);
  });

  it("mostra apenas o atendimento mais recente por cliente e serviço", async () => {
    const service = await prisma.service.create({
      data: { organizationId: DEFAULT_ORG_ID, name: "Corte", returnDays: 10, messageTemplate: "{nome}" },
    });
    const customer = await prisma.customer.create({
      data: { organizationId: DEFAULT_ORG_ID, name: "Ana", phone: "+5511900000003" },
    });
    await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(30) },
    });
    await prisma.attendance.create({
      data: { customerId: customer.id, serviceId: service.id, attendedAt: daysAgo(2) },
    });

    const response = await supertest(app.server).get("/api/v1/customers");
    const rowsForAna = response.body.customers.filter(
      (c: { customerName: string }) => c.customerName === "Ana",
    );

    expect(rowsForAna).toHaveLength(1);
    expect(rowsForAna[0].daysSinceAttended).toBe(2);
  });
});
