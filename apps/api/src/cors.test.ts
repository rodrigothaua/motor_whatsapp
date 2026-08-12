import type { FastifyInstance } from "fastify";
import supertest from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";

describe("CORS", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("libera método PATCH para o front-end (preflight)", async () => {
    const response = await supertest(app.server)
      .options("/api/v1/services/00000000-0000-0000-0000-000000000001")
      .set("Origin", "http://localhost:3000")
      .set("Access-Control-Request-Method", "PATCH");

    expect(response.headers["access-control-allow-methods"]).toContain("PATCH");
  });
});
