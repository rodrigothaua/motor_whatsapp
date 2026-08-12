import path from "node:path";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Variáveis de ambiente centralizadas na raiz do monorepo (../../.env)
config({ path: path.resolve(__dirname, "../../.env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Comandos de CLI (migrate/generate/db seed) preferem DIRECT_URL quando definida —
    // em produção (Supabase) aponta pro pooler em modo "session" (suporta lock consultivo
    // exigido pelo migrate), enquanto o runtime da app (packages/db/src/client.ts) sempre
    // usa DATABASE_URL diretamente (pooler em modo "transaction"). Em dev local as duas
    // apontam pro mesmo Postgres, então o fallback nunca entra em jogo.
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
