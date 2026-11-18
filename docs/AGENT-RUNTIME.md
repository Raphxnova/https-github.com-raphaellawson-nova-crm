# Nova Agent Runtime

All endpoints require a Nova JWT in the `Authorization: Bearer` header. Agent run history and memory records are scoped to the authenticated user.

- `GET /api/agents/status` — reports each agent's declared capabilities and limitations, recent user-scoped runs, database connectivity, and model-provider configuration (provider connectivity is not probed).
- `POST /api/agents/:agent/run` — invoke coding, supplied-source research, task planning, or system diagnostics through OpenRouter/OpenAI.
- `GET /api/agents/memory` — list the user's saved memories.
- `POST /api/agents/memory` — save an explicitly supplied memory (3–4000 chars).
- `DELETE /api/agents/memory/:id` — delete only the user's memory.

Required environment: `JWT_SECRET` (32+ chars), `DATABASE_URL`, `CORS_ORIGIN` (exact comma-separated origins in production), and at least one of `OPENROUTER_API_KEY` or `OPENAI_API_KEY` for model-backed agents. Optional `AGENT_MODEL`.

Capability limits: coding returns proposals only; no repository access, writes, code execution, or deployments. Research analyzes supplied sources only; no live web search or source fetching. Browser automation is not connected. Task produces plans only; no external task mutations. System checks API and database connectivity. Memory is persisted per user in PostgreSQL. Agents cannot send emails, place calls, charge payments, execute arbitrary code, or alter customer records.

## Production schema

Apply reviewed schema migrations before deploying API code with `npm run db:migrate`. The migration runner records applied files in `SequelizeMeta` and executes each migration transactionally. Production startup intentionally does not call `sequelize.sync()`; sync is limited to development and isolated tests. The agent migration creates both agent tables, their user-scoped history indexes, and cascading foreign keys to `users(id)`. Review the migration and take the normal database backup before applying it.
