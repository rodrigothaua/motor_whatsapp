# Requisitos — MVP: Núcleo do Motor de Reengajamento

## Visão geral
Construir o núcleo funcional do Motor de Reengajamento por WhatsApp: cadastro de serviços com regra de retorno, entrada de atendimentos (manual, CSV e webhook), um cron job diário que identifica clientes elegíveis para reengajamento e um worker que enfileira e "dispara" as mensagens com delay randômico anti-bloqueio. Para este MVP, a organização é única (seed fixo, sem login/multi-tenant real) e o envio via WhatsApp é mockado — a integração real com Evolution API/Z-API fica para um spec futuro. O objetivo é validar a lógica de negócio ponta a ponta (dado → regra → fila → "envio") antes de investir em autenticação e integração externa real.

## User stories

### US1 — Cadastro de serviço com regra de retorno
Como `administrador do estabelecimento`, quero `cadastrar um serviço com prazo de retorno (return_days) e template de mensagem`, para que `o sistema saiba quando e o que enviar para cada tipo de atendimento`.

**Critérios de aceite:**
1.1. QUANDO o administrador submete um serviço com `name`, `return_days` e `message_template` válidos O SISTEMA DEVE criar o serviço vinculado à organização e retornar seus dados.
1.2. SE `return_days` for ausente, zero ou negativo ENTÃO O SISTEMA DEVE rejeitar a criação com erro de validação.
1.3. SE `message_template` não contiver ao menos uma tag reconhecida (`{nome}`, `{servico}` ou `{dias}`) ENTÃO O SISTEMA DEVE aceitar mesmo assim, mas alertar na resposta que nenhuma tag foi encontrada.
1.4. QUANDO o administrador lista os serviços O SISTEMA DEVE retornar apenas os serviços da organização, com indicação de `active`.
1.5. QUANDO o administrador desativa um serviço (`active = false`) O SISTEMA DEVE excluir esse serviço da query de elegibilidade do cron a partir da próxima execução.

### US2 — Registro manual de atendimento
Como `administrador do estabelecimento`, quero `registrar manualmente que um cliente foi atendido em um serviço`, para que `o sistema conte o prazo de retorno a partir dessa data`.

**Critérios de aceite:**
2.1. QUANDO o administrador submete um atendimento com `customer` (nome + telefone), `service_id` e `attended_at` válidos O SISTEMA DEVE criar o cliente (se não existir, pela chave `organization_id + phone`) e o registro de atendimento.
2.2. SE o `service_id` informado não existir ou não pertencer à organização ENTÃO O SISTEMA DEVE rejeitar com erro 404/400.
2.3. SE o telefone informado não estiver em formato válido ENTÃO O SISTEMA DEVE rejeitar a submissão com mensagem de erro específica.
2.4. QUANDO um atendimento é criado para um cliente já existente O SISTEMA DEVE apenas inserir o novo registro em `attendances`, sem duplicar o cliente.

### US3 — Importação de atendimentos via CSV
Como `administrador do estabelecimento`, quero `importar uma planilha CSV com atendimentos em lote`, para que `eu não precise cadastrar um por um ao migrar de outro sistema`.

**Critérios de aceite:**
3.1. QUANDO um arquivo CSV válido é enviado com colunas `customer_name, customer_phone, service_name, attended_at` O SISTEMA DEVE processar cada linha, criando clientes e atendimentos conforme necessário.
3.2. SE uma linha do CSV referenciar um `service_name` que não existe na organização ENTÃO O SISTEMA DEVE pular essa linha e reportá-la na resposta como erro, sem interromper o processamento das demais linhas.
3.3. SE uma linha tiver telefone ou data inválidos ENTÃO O SISTEMA DEVE pular essa linha e reportá-la na resposta como erro, sem interromper o processamento das demais linhas.
3.4. QUANDO a importação termina O SISTEMA DEVE retornar um resumo com total de linhas processadas, total de sucesso e lista de erros (linha + motivo).

### US4 — Recebimento de atendimento via Webhook
Como `sistema externo do estabelecimento (ex: agenda/PDV)`, quero `enviar um evento de atendimento via webhook autenticado por API Key`, para que `o registro aconteça automaticamente sem intervenção manual`.

**Critérios de aceite:**
4.1. QUANDO uma requisição chega em `POST /api/v1/webhooks/attendance` com API Key válida e payload válido O SISTEMA DEVE registrar o atendimento (criando cliente se necessário) e retornar 201.
4.2. SE a API Key for ausente ou inválida ENTÃO O SISTEMA DEVE rejeitar a requisição com 401, sem processar o payload.
4.3. SE o payload não contiver os campos obrigatórios (`customer_phone`, `service_id` ou `service_name`, `attended_at`) ENTÃO O SISTEMA DEVE rejeitar com 400 e detalhar os campos faltantes.

### US5 — Conexão com WhatsApp (mock)
Como `administrador do estabelecimento`, quero `iniciar a conexão da instância de WhatsApp da organização e consultar seu status`, para que `eu saiba se o motor está apto a disparar mensagens`.

**Critérios de aceite:**
5.1. QUANDO o administrador solicita conexão (`POST /api/v1/whatsapp/connect`) O SISTEMA DEVE simular a geração de um QR Code (stub) e definir `whatsapp_status = 'PENDING'`.
5.2. QUANDO o administrador consulta o status (`GET /api/v1/whatsapp/status`) O SISTEMA DEVE retornar o `whatsapp_status` atual da organização.
5.3. O SISTEMA DEVE oferecer um mecanismo de teste/dev para forçar a transição de `PENDING` para `CONNECTED` (simulando o pareamento bem-sucedido), já que a integração real está fora de escopo.
5.4. SE `whatsapp_status` não for `CONNECTED` ENTÃO O SISTEMA DEVE excluir os clientes dessa organização da query de elegibilidade do cron.

### US6 — Cron job diário de elegibilidade
Como `sistema`, quero `identificar diariamente quais clientes atingiram o prazo de retorno e ainda não foram notificados recentemente`, para que `apenas os candidatos corretos entrem na fila de disparo`.

**Critérios de aceite:**
6.1. O SISTEMA DEVE executar, uma vez por dia (agendável), uma busca por clientes cujo atendimento mais recente em um serviço tenha `(hoje - attended_at) >= return_days`.
6.2. O SISTEMA DEVE considerar apenas o atendimento mais recente de cada cliente por serviço (não notificar com base em atendimentos antigos já superados por um mais novo).
6.3. SE `last_notified_at` do atendimento elegível for nulo OU mais antigo que 15 dias ENTÃO O SISTEMA DEVE considerar o cliente elegível; CASO CONTRÁRIO o cliente não deve ser retornado.
6.4. SE a organização do cliente não estiver com `whatsapp_status = 'CONNECTED'` ENTÃO O SISTEMA DEVE excluir esse cliente do resultado.
6.5. QUANDO a busca de elegíveis termina O SISTEMA DEVE enfileirar cada resultado como um job individual na fila de disparo.

### US7 — Worker de disparo com anti-bloqueio
Como `sistema`, quero `processar a fila de disparo com um intervalo randômico entre mensagens e registrar o envio`, para que `o comportamento não seja identificado como spam e o histórico fique consistente`.

**Critérios de aceite:**
7.1. QUANDO o worker consome um job da fila O SISTEMA DEVE aguardar um delay randômico entre 15 e 45 segundos desde o processamento do job anterior antes de "enviar" a mensagem.
7.2. QUANDO o worker processa um job O SISTEMA DEVE substituir as tags `{nome}`, `{servico}` e `{dias}` no `message_template` pelos valores reais do cliente/serviço/atendimento antes do envio.
7.3. QUANDO o "envio" (mock) é concluído com sucesso O SISTEMA DEVE atualizar `last_notified_at` do atendimento correspondente para o horário atual.
7.4. SE o "envio" (mock) falhar ENTÃO O SISTEMA DEVE manter `last_notified_at` inalterado e registrar o erro para reprocessamento/observação.
7.5. O SISTEMA DEVE registrar (log ou tabela) cada tentativa de envio com status (sucesso/falha), horário e destinatário, para auditoria mínima.

### US8 — Telas básicas de gestão
Como `administrador do estabelecimento`, quero `uma interface mínima para gerenciar serviços, ver clientes/atendimentos e o status da conexão WhatsApp`, para que `eu não precise operar tudo via API`.

**Critérios de aceite:**
8.1. O SISTEMA DEVE oferecer uma tela de listagem e cadastro/edição de serviços (`name`, `return_days`, `message_template`, `active`).
8.2. O SISTEMA DEVE oferecer uma tela de listagem de clientes com o atendimento mais recente e o status de elegibilidade (dias restantes ou "elegível").
8.3. O SISTEMA DEVE oferecer uma tela de status da conexão WhatsApp, com ação para iniciar conexão (exibindo o QR Code stub) e indicação visual do `whatsapp_status`.
8.4. O SISTEMA DEVE oferecer uma tela simples para upload do CSV de importação, exibindo o resumo de sucesso/erro após o processamento (US3).

## Fora de escopo
- Autenticação/login de usuário e multi-tenant real (múltiplas organizações com isolamento por usuário logado) — organização única via seed.
- Integração real com Evolution API/Z-API (envio real de WhatsApp) — envio é mockado/stub.
- Dashboard de métricas e projeção de faturamento retido.
- Planos de monetização, cobrança e limites de disparo por plano.
- Reenvio inteligente / retry automático de mensagens falhadas (apenas registro do erro, sem retry automático neste MVP).
- Configuração de horário comercial / janela de envio permitida.
