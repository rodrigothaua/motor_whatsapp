import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID, prisma } from "@motor-whatsapp/db";
import supertest from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";

describe("/api/v1/services", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  beforeEach(async () => {
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
  });

  afterAll(async () => {
    await prisma.service.deleteMany({ where: { organizationId: DEFAULT_ORG_ID } });
    await app.close();
  });

  it("cria um serviço válido e retorna 201 sem warnings", async () => {
    const response = await supertest(app.server).post("/api/v1/services").send({
      name: "Corte de cabelo",
      returnDays: 25,
      messageTemplate: "Olá {nome}, já se passaram {dias} dias do seu {servico}!",
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      name: "Corte de cabelo",
      returnDays: 25,
      active: true,
    });
    expect(response.body.warnings).toBeUndefined();
  });

  it("retorna warning quando o template não tem tag reconhecida", async () => {
    const response = await supertest(app.server).post("/api/v1/services").send({
      name: "Corte de cabelo",
      returnDays: 25,
      messageTemplate: "Volte logo!",
    });

    expect(response.status).toBe(201);
    expect(response.body.warnings).toHaveLength(1);
  });

  it("rejeita return_days ausente, zero ou negativo", async () => {
    for (const returnDays of [undefined, 0, -5]) {
      const response = await supertest(app.server)
        .post("/api/v1/services")
        .send({ name: "Serviço", returnDays, messageTemplate: "{nome}" });

      expect(response.status).toBe(400);
    }
  });

  it("lista apenas os serviços da organização", async () => {
    await prisma.service.createMany({
      data: [
        {
          organizationId: DEFAULT_ORG_ID,
          name: "A",
          returnDays: 10,
          messageTemplate: "{nome}",
        },
        {
          organizationId: DEFAULT_ORG_ID,
          name: "B",
          returnDays: 20,
          messageTemplate: "{nome}",
        },
      ],
    });

    const response = await supertest(app.server).get("/api/v1/services");

    expect(response.status).toBe(200);
    expect(response.body.services).toHaveLength(2);
    expect(response.body.services.map((s: { name: string }) => s.name)).toEqual([
      "A",
      "B",
    ]);
  });

  it("atualiza um serviço existente, incluindo desativação", async () => {
    const created = await prisma.service.create({
      data: {
        organizationId: DEFAULT_ORG_ID,
        name: "Original",
        returnDays: 15,
        messageTemplate: "{nome}",
      },
    });

    const response = await supertest(app.server)
      .patch(`/api/v1/services/${created.id}`)
      .send({ active: false, returnDays: 30 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ active: false, returnDays: 30, name: "Original" });
  });

  it("retorna 404 ao atualizar serviço inexistente", async () => {
    const response = await supertest(app.server)
      .patch("/api/v1/services/00000000-0000-0000-0000-000000000099")
      .send({ active: false });

    expect(response.status).toBe(404);
  });
});
