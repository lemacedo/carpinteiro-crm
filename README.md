# Carpinteiro CRM

Serviço responsável pelo ciclo de vida dos leads capturados nas landing pages.

## Responsabilidades

- receber leads por API versionada;
- validar e normalizar e-mail e telefone;
- registrar finalidade e consentimentos;
- deduplicar por spike;
- armazenar e proteger dados pessoais;
- permitir consulta, exportação, correção e exclusão;
- publicar eventos sem PII para o Orchestrator.

Não cria páginas, campanhas ou dashboards.

## Casca executável

```bash
docker compose up --build
curl http://localhost:3001/health
```

Esta primeira casca expõe apenas saúde e descrição do contrato. Persistência e endpoints de leads serão implementados na fase seguinte.
