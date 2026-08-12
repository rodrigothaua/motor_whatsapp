import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    setupFiles: ["./src/test/setup.ts"],
    // Testes de integração compartilham um único Postgres de dev (sem Testcontainers
    // neste MVP — ver "Riscos" em specs/mvp-nucleo-motor/design.md). Rodar arquivos em
    // paralelo causa interferência entre a limpeza de dados de um arquivo e os dados
    // de outro.
    fileParallelism: false,
  },
});
