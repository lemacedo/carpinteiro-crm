# Carpinteiro CRM

API autenticada que recebe e protege os leads capturados nas landing pages do Carpinteiro.

## Responsabilidades

- validar nome, e-mail ou telefone e consentimento;
- deduplicar retries por `eventId` e contatos por spike;
- criptografar nome e contato com AES-GCM;
- armazenar somente HMAC do contato para busca e deduplicação;
- persistir atribuição UTM, versão da página e auditoria;
- não devolver nem registrar PII em respostas ou logs.

Não cria páginas, campanhas ou dashboards.

## Desenvolvimento com Docker

```bash
docker compose up --build
curl http://localhost:3001/health
```

O volume `crm-data` mantém o SQLite entre reinícios. Os secrets do `docker-compose.yml` são exclusivamente locais e devem ser substituídos em qualquer ambiente compartilhado.

## Contrato

```http
POST /v1/leads
Authorization: Bearer <CRM_API_TOKEN>
Content-Type: application/json
X-Idempotency-Key: <mesmo UUID de eventId>
```

Veja o payload e a ordem operacional em [`docs/03-api-de-leads.md`](docs/03-api-de-leads.md).

## Testes

```bash
npm install
npm test
```

## Cloudflare Worker + D1

1. criar o D1 `carpinteiro-crm`;
2. substituir `SUBSTITUIR_APOS_CRIAR_D1` em `wrangler.jsonc` pelo ID retornado;
3. executar `npm run db:migrate:remote`;
4. cadastrar `CRM_API_TOKEN`, `CRM_ENCRYPTION_SECRET` e `CRM_HMAC_SECRET` como secrets;
5. executar `npm run deploy`;
6. configurar o Worker da Page com a URL e o mesmo token.

Nunca commitar os três secrets.
