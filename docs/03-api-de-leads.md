# Etapa 3 — CRM e API de Leads

## Responsabilidade deste módulo

O CRM é a fonte de verdade para pessoas que demonstraram interesse. Ele recebe o cadastro das landing pages, valida, normaliza, deduplica e armazena os dados com consentimento e atribuição.

Não renderiza landing pages, não cria anúncios e não recebe chamadas diretas do navegador. Cada Page Worker chama a API de forma autenticada.

## Contrato inicial

```http
POST /v1/leads
Authorization: Bearer <token-interno>
Content-Type: application/json
X-Idempotency-Key: <uuid>
```

```json
{
  "eventId": "uuid",
  "spikeId": "ritmo",
  "name": "Ana",
  "contactType": "email",
  "contact": "ana@example.com",
  "consent": {
    "interestResearch": true,
    "capturedAt": "2026-08-01T12:00:00.000Z"
  },
  "attribution": {
    "utm_source": "meta",
    "utm_medium": "paid_social",
    "utm_campaign": "ritmo-validacao",
    "utm_content": "og-v1"
  },
  "pageVersion": 1
}
```

## Modelo mínimo

- `id`;
- `event_id`, único para idempotência;
- `spike_id`;
- `name_encrypted`;
- `contact_type`;
- `contact_encrypted`;
- `contact_hmac`, único por spike para deduplicação;
- consentimento e sua versão;
- UTMs;
- `created_at` e `updated_at`;
- estado: `new`, `contacted`, `qualified`, `discarded` ou `deleted`.

## Implementação entregue

- API JavaScript em Cloudflare Worker;
- Cloudflare D1 para persistência;
- SQLite persistente no caminho oficial Docker/local;
- secret para autenticação entre Workers;
- secrets separados para HMAC e criptografia AES-GCM;
- domínio opcional `crm.carpinteiro.app`, sem endpoint administrativo público;
- migrations versionadas no repositório `carpinteiro-crm`.

Arquivos centrais:

- `src/lead-service.js`: contrato, validação, criptografia e deduplicação;
- `src/worker.js`: entrada do Cloudflare Worker;
- `src/d1-repository.js`: persistência de produção em D1;
- `src/server.js` e `src/sqlite-repository.js`: execução Docker/local;
- `migrations/0001_initial.sql`: schema de produção.

## Validações

- nome obrigatório entre 2 e 80 caracteres;
- contato deve ser e-mail válido ou telefone normalizado para E.164;
- consentimento obrigatório;
- `spikeId` obrigatório e conhecido;
- payload limitado;
- idempotência obrigatória;
- nenhuma PII em logs ou respostas de métricas.

## Respostas

```text
201 lead criado
200 lead duplicado/idempotente
401 autenticação inválida
422 dados ou consentimento inválidos
429 limite de requisições atingido
500 falha interna sem expor detalhes
```

## Ordem operacional

1. implementar schema e migration D1;
2. implementar autenticação e validação;
3. implementar criptografia/HMAC e deduplicação;
4. criar testes locais;
5. executar em Docker;
6. publicar o Worker e configurar secrets;
7. configurar `CRM_API_URL` e `CRM_API_TOKEN` no Worker da página;
8. enviar um lead de teste;
9. confirmar persistência, consentimento e deduplicação;
10. marcar o contato sintético como `deleted`, preservando a trilha de auditoria e retirando-o das métricas reais;
11. somente então liberar a campanha Meta.

## Estado em 2026-08-01

- implementação e migration: concluídas;
- testes automatizados: 7 aprovados;
- Docker: health check e criação de lead sintético aprovados;
- repositório GitHub: `lemacedo/carpinteiro-crm`, branch `codex/crm-lead-api`;
- D1 de produção: `carpinteiro-crm` (`ba27b05e-92ce-4226-a3d2-e2b798af21f9`);
- Worker Cloudflare: `carpinteiro-crm`;
- build Cloudflare: `9655a980-e99e-41b0-af61-d4d6c7195c26`;
- versão publicada: `f7c228c2-888f-4b9e-9830-b3ca55295a08`;
- endpoint público: `https://crm.carpinteiro.app`;
- endpoint alternativo: `https://carpinteiro-crm.contato-b2c.workers.dev`;
- secrets de API, criptografia e HMAC: configurados no ambiente de produção do Worker;
- integração da Page: concluída com `CRM_API_URL` e `CRM_API_TOKEN` no Worker `carpinteiro-ritmo`;
- teste ponta a ponta: aprovado pela landing pública, com persistência confirmada no D1;
- lead sintético de QA: marcado como `deleted` após a validação para não contaminar métricas reais;
- campanha Meta: permanece pausada/bloqueada.

## Critérios de aceite

- cadastro válido persiste uma vez;
- retry não duplica o lead;
- e-mail/telefone inválidos são rejeitados;
- Page Worker recebe confirmação real;
- PII não aparece em logs;
- exportação e exclusão possuem caminho documentado;
- campanha permanece pausada enquanto o fluxo não estiver aprovado.
