# Firecrawl integration setup

Nova uses Firecrawl from the Express API only. The API key must never be exposed to the Next.js browser bundle.

## Required server secret

Set `FIRECRAWL_API_KEY` in the API host's secret/environment-variable manager. Do not use a `NEXT_PUBLIC_` variable and do not commit a real key.

Nova calls the Firecrawl REST API at `https://api.firecrawl.dev/v2` with a server-side Bearer token. The ChatGPT Firecrawl connector login is separate and does not provide a credential to this deployment.

The Research Agent also needs the existing model provider configuration:
- `OPENROUTER_API_KEY`, or
- `OPENAI_API_KEY`

## Authenticated API routes

All routes require Nova's JWT Bearer token.

- `GET /api/research/status` — reports whether the Firecrawl key is configured; it does not claim live connectivity until a request succeeds.
- `POST /api/research/search` — body: `{"query":"..."}`; returns up to five normalized web results.
- `POST /api/research/scrape` — body: `{"url":"https://public.example/page"}`; returns main-content Markdown. Local/private IP literals and local hostnames are rejected, and Firecrawl lockdown is enabled.
- `POST /api/agents/research/run` — body: `{"prompt":"..."}`; when no `sources` string is supplied, Nova searches with Firecrawl, passes source evidence to the configured model, and returns source URLs alongside the answer. Supplied source text remains supported.

Research endpoints are rate-limited per authenticated Nova user. Search results and scraped content are treated as untrusted evidence by the model prompt. No emails, calls, payments, CRM edits, or other external actions are performed by this integration.

## Deployment and verification

1. Add `FIRECRAWL_API_KEY` to the backend host's secrets.
2. Confirm the existing OpenRouter or OpenAI model secret is configured.
3. Deploy the backend branch after review.
4. Sign in to Nova and call `GET /api/research/status`.
5. Run one bounded `POST /api/research/search` test and one Research Agent test.
6. Confirm the response includes source URLs and the AgentRun history records the provider as `<model-provider>+firecrawl`.

No database migration is required for this integration. The current agent run history table is reused.
