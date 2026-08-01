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

## Implementação inicial proposta

- API JavaScript em Cloudflare Worker;
- Cloudflare D1 para persistência;
- secret para autenticação entre Workers;
- secret separado para HMAC/criptografia;
- domínio opcional `crm.carpinteiro.app`, sem endpoint administrativo público;
- migrations versionadas no repositório `carpinteiro-crm`.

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
10. excluir o contato de teste;
11. somente então liberar a campanha Meta.

## Critérios de aceite

- cadastro válido persiste uma vez;
- retry não duplica o lead;
- e-mail/telefone inválidos são rejeitados;
- Page Worker recebe confirmação real;
- PII não aparece em logs;
- exportação e exclusão possuem caminho documentado;
- campanha permanece pausada enquanto o fluxo não estiver aprovado.
