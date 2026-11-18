# Nova Agent Runtime

All endpoints require a Nova JWT in the Authorization: Bearer header. Database records are scoped to the authenticated user.

- GET /api/agents/status — capability and dependency status.
- POST /api/agents/:agent/run — invoke coding, supplied-source research, task planning, or system diagnostics through OpenRouter/OpenAI.
- GET /api/agents/memory — list the user's saved memories.
- POST /api/agents/memory — save an explicitly supplied memory (3–4000 chars).
- DELETE /api/agents/memory/:id — delete only the user's memory.

Required environment: JWT_SECRET (32+ chars), DATABASE_URL, CORS_ORIGIN (exact comma-separated origins in production), and at least one of OPENROUTER_API_KEY or OPENAI_API_KEY for model-backed agents. Optional AGENT_MODEL.

Capability limits: coding returns proposals only; no repository writes or deployments. Research analyzes supplied sources only; no live web search. Browser automation is not connected. Task produces plans only; no external task mutations. System checks API and database. Memory is persisted per user in PostgreSQL. Agents cannot send emails, place calls, charge payments, execute arbitrary code, or alter customer records.

Existing Sequelize startup sync creates the tables. Use a reviewed migration for production schema changes rather than development alter-sync.
