import type { FastifyInstance } from "fastify";
import { DEFAULT_ORG_ID, prisma } from "@motor-whatsapp/db";
import supertest from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";

describe("/api/v1/whatsapp", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  beforeEach(async () => {
    await prisma.organization.update({
      where: { id: DEFAULT_ORG_ID },
      data: { whatsappStatus: "DISCONNECTED" },
    });
  });

  afterAll(async () => {
    await prisma.organization.update({
      where: { id: DEFAULT_ORG_ID },
      data: { whatsappStatus: "DISCONNECTED" },
    });
    await app.close();
  });

  it("GET /status retorna DISCONNECTED antes de qualquer conexão", async () => {
    const response = await supertest(app.server).get("/api/v1/whatsapp/status");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "DISCONNECTED" });
  });

  it("POST /connect muda o status para PENDING e retorna um QR code stub", async () => {
    const response = await supertest(app.server).post("/api/v1/whatsapp/connect");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("PENDING");
    expect(typeof response.body.qrCodeStub).toBe("string");

    const statusResponse = await supertest(app.server).get("/api/v1/whatsapp/status");
    expect(statusResponse.body).toEqual({ status: "PENDING" });
  });

  it("POST /mock-connect força o status para CONNECTED fora de produção", async () => {
    const response = await supertest(app.server).post("/api/v1/whatsapp/mock-connect");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "CONNECTED" });
  });

  it("POST /mock-connect retorna 404 em produção", async () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";

    try {
      const response = await supertest(app.server).post("/api/v1/whatsapp/mock-connect");
      expect(response.status).toBe(404);
    } finally {
      process.env.NODE_ENV = original;
    }
  });
});
