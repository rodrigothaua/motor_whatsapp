import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID, prisma } from "@motor-whatsapp/db";
import supertest from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";

describe("POST /api/v1/attendances/import-csv", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();

    await prisma.service.create({
      data: {
        organizationId: DEFAULT_ORG_ID,
        name: "Corte de cabelo",
        returnDays: 25,
        messageTemplate: "{nome}",
      },
    });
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

  it("importa todas as linhas de um CSV 100% válido", async () => {
    const csv = [
      "customer_name,customer_phone,service_name,attended_at",
      "Maria,+5511987654321,Corte de cabelo,2026-07-01",
      "João,+5511911112222,Corte de cabelo,2026-07-02",
    ].join("\n");

    const response = await supertest(app.server)
      .post("/api/v1/attendances/import-csv")
      .attach("file", Buffer.from(csv), "atendimentos.csv");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ totalRows: 2, successCount: 2, errors: [] });

    const customers = await prisma.customer.findMany({
      where: { organizationId: DEFAULT_ORG_ID },
    });
    expect(customers).toHaveLength(2);
  });

  it("processa linhas válidas e reporta erros das inválidas sem interromper", async () => {
    const csv = [
      "customer_name,customer_phone,service_name,attended_at",
      "Maria,+5511987654321,Corte de cabelo,2026-07-01",
      ",+5511911112222,Corte de cabelo,2026-07-02",
      "Pedro,telefone-invalido,Corte de cabelo,2026-07-03",
      "Ana,+5511922223333,Serviço Inexistente,2026-07-04",
      "Carla,+5511933334444,Corte de cabelo,nao-e-uma-data",
    ].join("\n");

    const response = await supertest(app.server)
      .post("/api/v1/attendances/import-csv")
      .attach("file", Buffer.from(csv), "atendimentos.csv");

    expect(response.status).toBe(200);
    expect(response.body.totalRows).toBe(5);
    expect(response.body.successCount).toBe(1);
    expect(response.body.errors).toHaveLength(4);
    expect(response.body.errors[0]).toMatchObject({ row: 2 });
  });

  it("retorna zero linhas para um CSV apenas com cabeçalho", async () => {
    const csv = "customer_name,customer_phone,service_name,attended_at\n";

    const response = await supertest(app.server)
      .post("/api/v1/attendances/import-csv")
      .attach("file", Buffer.from(csv), "vazio.csv");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ totalRows: 0, successCount: 0, errors: [] });
  });
});
