# Contexto para agentes — Carpinteiro CRM

## Responsabilidade exclusiva

O CRM é a fonte de verdade para leads, consentimentos e solicitações do titular.

## Limites

- não criar landing pages ou anúncios;
- não conhecer detalhes visuais de um spike;
- não expor PII ao Orchestrator ou ao Web;
- aceitar chamadas somente por API versionada e autenticada;
- toda alteração de dado pessoal deve gerar auditoria;
- não registrar contato, token ou payload sensível em logs;
- manter Docker como caminho oficial de execução.

## Contratos planejados

- `POST /v1/leads`;
- `GET /v1/leads/:id` com autorização administrativa;
- `POST /v1/data-subject/export`;
- `POST /v1/data-subject/delete`;
- eventos `lead.created`, `lead.duplicate`, `lead.deleted` sem PII.

## Antes de implementar persistência

Definir schema, estratégia de criptografia, HMAC de deduplicação, retenção, migrations, backup e responsabilidades LGPD. Nunca simular persistência real usando memória em produção.
