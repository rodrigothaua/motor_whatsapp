# Tasks — MVP: Núcleo do Motor de Reengajamento

- [x] 1. Inicializar monorepo
  - `apps/api`, `apps/worker`, `apps/web`, `packages/db` como workspaces (npm/pnpm workspaces); TS config compartilhada; ESLint/Prettier; `docker-compose.yml` com Postgres e Redis para dev local
  - _Requisitos: base para todas as demais tasks_

- [x] 2. Modelo de dados e seed
  - `packages/db/prisma/schema.prisma` com `Organization`, `Service`, `Customer`, `Attendance`, `DispatchLog`, enum `WhatsappStatus`, conforme `design.md`
  - Migration inicial (`prisma migrate dev`) e `prisma/seed.ts` criando a organização default (`DEFAULT_ORG_ID` em `.env`)
  - _Requisitos: 1.1, 5.4 (estrutura base para todas as US)_

- [x] 3. Esqueleto de `apps/api`
  - Fastify + TypeScript, healthcheck `GET /health`, client Prisma injetado, tratamento de erro padronizado (400/404/500)
  - _Requisitos: base para US1–US5_

- [x] 4. Endpoints de serviço (US1)
  - `POST /api/v1/services`, `GET /api/v1/services`, `PATCH /api/v1/services/:id`
  - Validação: `return_days > 0` (400 se não), alerta em `warnings` se `message_template` não tiver `{nome}`/`{servico}`/`{dias}`
  - Testes unitários de validação + teste de integração dos 3 endpoints
  - _Requisitos: 1.1, 1.2, 1.3, 1.4, 1.5_

- [x] 5. Validação de telefone e atendimento manual (US2)
  - `apps/api/src/lib/phone.ts` (validação E.164 simplificada) com testes unitários
  - `POST /api/v1/attendances`: cria cliente se não existir (chave `organization_id + phone`), cria atendimento, valida `service_id` pertence à org
  - Testes de integração: cliente novo, cliente existente, `service_id` inválido (404), telefone inválido (400)
  - _Requisitos: 2.1, 2.2, 2.3, 2.4_

- [x] 6. Importação de atendimentos via CSV (US3)
  - `POST /api/v1/attendances/import-csv` usando `csv-parse`, processando linha a linha
  - Linha com `service_name` inexistente ou telefone/data inválidos: reporta erro na linha, não interrompe as demais
  - Resposta com `{ totalRows, successCount, errors }`
  - Testes de integração: CSV 100% válido, CSV com linhas mistas (válidas + inválidas), CSV vazio
  - _Requisitos: 3.1, 3.2, 3.3, 3.4_

- [x] 7. Webhook de atendimento (US4)
  - `POST /api/v1/webhooks/attendance` validando `X-Api-Key` contra `organizations.api_key`
  - 401 se API Key ausente/inválida; 400 com `missingFields` se payload incompleto
  - Testes de integração: key válida, key ausente, key inválida, payload incompleto
  - _Requisitos: 4.1, 4.2, 4.3_

- [x] 8. Endpoints de conexão WhatsApp mock (US5)
  - `POST /api/v1/whatsapp/connect` → `whatsapp_status = PENDING` + `qrCodeStub`
  - `GET /api/v1/whatsapp/status`
  - `POST /api/v1/whatsapp/mock-connect` (dev-only, 404 fora de `NODE_ENV=development`) → `whatsapp_status = CONNECTED`
  - Testes de integração cobrindo os 3 endpoints e o bloqueio em produção
  - _Requisitos: 5.1, 5.2, 5.3_

- [x] 9. Esqueleto de `apps/worker` e fila BullMQ
  - Conexão com Redis, definição da fila `dispatchQueue` (`apps/worker/src/queue/dispatchQueue.ts`)
  - _Requisitos: base para US6, US7_

- [x] 10. `WhatsappSender` e `MockWhatsappSender`
  - Interface `WhatsappSender.send(phone, message): Promise<{ success: boolean; error?: string }>`
  - `MockWhatsappSender` com taxa de falha configurável (env var, default baixo) para exercitar US7.4
  - Testes unitários (sucesso e falha simulada)
  - _Requisitos: base para US7 (mock definido em US5 fora de escopo real)_

- [x] 11. Query de elegibilidade e cron (US6)
  - `apps/worker/src/cron/eligibility.ts`: query adaptada do README com filtro adicional `services.active = true`
  - Agendamento via BullMQ repeatable job (execução diária configurável)
  - Ao rodar, enfileira um job de disparo por cliente elegível em `dispatchQueue`
  - Testes de integração com cenários seedados: elegível, notificado há < 15 dias, atendimento superado por um mais novo, org desconectada, serviço inativo
  - _Requisitos: 6.1, 6.2, 6.3, 6.4, 6.5, 1.5_

- [x] 12. Worker de disparo com delay anti-bloqueio (US7)
  - `apps/worker/src/queue/dispatchWorker.ts`, concorrência 1
  - Após processar cada job: `sleep` randômico 15–45s antes do próximo
  - Substitui `{nome}`, `{servico}`, `{dias}` no template antes de chamar `WhatsappSender`
  - Sucesso: atualiza `last_notified_at` do atendimento + grava `DispatchLog` (`SUCCESS`)
  - Falha: mantém `last_notified_at`, grava `DispatchLog` (`FAILED`, `errorMessage`)
  - Testes unitários com fake timers validando o intervalo e a substituição de tags; teste de integração validando gravação de `DispatchLog` e `last_notified_at`
  - _Requisitos: 7.1, 7.2, 7.3, 7.4, 7.5_

- [x] 13. Esqueleto de `apps/web`
  - Next.js (App Router) + TypeScript + TailwindCSS, client HTTP tipado para a API (`apps/web/lib/api.ts`)
  - _Requisitos: base para US8_

- [x] 14. Tela de serviços (US8.1)
  - Listagem + formulário de criação/edição (`name`, `return_days`, `message_template`, `active`), exibindo `warnings` de tag ausente
  - _Requisitos: 8.1_

- [x] 15. Tela de clientes/atendimentos (US8.2)
  - Listagem de clientes com atendimento mais recente e status de elegibilidade (dias restantes / "elegível")
  - _Requisitos: 8.2_

- [x] 16. Tela de status WhatsApp (US8.3)
  - Exibição do `whatsapp_status`, botão para iniciar conexão (mostra QR stub) e, em dev, botão para forçar `CONNECTED`
  - _Requisitos: 8.3_

- [x] 17. Tela de importação CSV (US8.4)
  - Upload de arquivo, chamada ao endpoint de import, exibição do resumo (`totalRows`, `successCount`, `errors`)
  - _Requisitos: 8.4_

- [x] 18. Revisão final e checklist de aceite
  - Reler `requirements.md` e confirmar cada critério de aceite (1.1–8.4) coberto por teste ou verificação manual
  - Rodar fluxo E2E manual: cadastrar serviço → registrar atendimento vencido → forçar `CONNECTED` → disparar cron manualmente → conferir fila processada, `dispatch_logs` e `last_notified_at`
  - _Requisitos: todos_
