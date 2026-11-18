const express = require('express');
const authMiddleware = require('../middleware/auth');
const sequelize = require('../config/database');
const AgentRun = require('../models/AgentRun');
const AgentMemory = require('../models/AgentMemory');
const { agents } = require('../agents/registry');
const router = express.Router();
router.use(authMiddleware);

router.get('/status', async (req, res) => {
  try {
    await sequelize.authenticate();
    const recentRuns = await AgentRun.findAll({ where: { userId: req.user.id }, order: [['createdAt', 'DESC']], limit: 10, attributes: ['id', 'agent', 'status', 'provider', 'createdAt'] });
    res.json({ agents: Object.entries(agents).map(([id, agent]) => ({ id, ...agent, available: id === 'memory' || id === 'system' || Boolean(process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY) && !['browser'].includes(id) })), dependencies: { database: 'connected', llm: process.env.OPENROUTER_API_KEY ? 'openrouter' : process.env.OPENAI_API_KEY ? 'openai' : 'not_configured', liveBrowser: false, liveWebResearch: false }, recentRuns });
  } catch { res.status(503).json({ error: 'Agent status unavailable' }); }
});
router.get('/memory', async (req, res) => {
  const memories = await AgentMemory.findAll({ where: { userId: req.user.id }, order: [['createdAt', 'DESC']], limit: 100 });
  res.json({ memories });
});
router.post('/memory', async (req, res) => {
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 40) : 'general';
  if (content.length < 3 || content.length > 4000) return res.status(400).json({ error: 'Memory content must be 3–4000 characters.' });
  const memory = await AgentMemory.create({ userId: req.user.id, content, category });
  res.status(201).json({ memory });
});
router.delete('/memory/:id', async (req, res) => {
  const deleted = await AgentMemory.destroy({ where: { id: req.params.id, userId: req.user.id } });
  return deleted ? res.status(204).end() : res.status(404).json({ error: 'Memory not found' });
});
router.post('/:agent/run', async (req, res) => {
  const agent = req.params.agent;
  if (!Object.hasOwn(agents, agent)) return res.status(404).json({ error: 'Unknown agent' });
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt || prompt.length > 8000) return res.status(400).json({ error: 'Prompt must be 1–8000 characters.' });
  if (agent === 'memory') return res.status(400).json({ error: 'Use /api/agents/memory to manage persistent memories.' });
  if (agent === 'browser') return res.status(501).json({ error: 'Live browser automation is not connected.' });
  if (agent === 'research' && !req.body?.sources) return res.status(501).json({ error: 'Live web search is not connected. Supply source excerpts or URLs for analysis.' });
  if (agent === 'system') {
    const result = { api: 'healthy', database: await sequelize.authenticate().then(() => 'connected').catch(() => 'unavailable'), timestamp: new Date().toISOString() };
    await AgentRun.create({ userId: req.user.id, agent, status: 'succeeded', inputSummary: prompt.slice(0, 500), output: JSON.stringify(result), provider: 'local' });
    return res.json({ agent, result });
  }
  const provider = process.env.OPENROUTER_API_KEY ? 'openrouter' : process.env.OPENAI_API_KEY ? 'openai' : null;
  if (!provider) return res.status(503).json({ error: 'Configure OPENROUTER_API_KEY or OPENAI_API_KEY on the server.' });
  const key = provider === 'openrouter' ? process.env.OPENROUTER_API_KEY : process.env.OPENAI_API_KEY;
  const model = process.env.AGENT_MODEL || (provider === 'openrouter' ? 'openai/gpt-4o-mini' : 'gpt-4o-mini');
  const memories = await AgentMemory.findAll({ where: { userId: req.user.id }, order: [['createdAt', 'DESC']], limit: 8 });
  const system = 'You are the ' + agents[agent].name + ' in Nova. ' + agents[agent].description + ' Never claim actions you did not perform. Do not send messages, call people, charge money, execute code, access external systems, or change customer records. Return concise actionable output. User-approved memory context: ' + memories.map(m => m.content).join('\n');
  try {
    const response = await fetch(provider === 'openrouter' ? 'https://openrouter.ai/api/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt + (req.body.sources ? '\n\nSUPPLIED SOURCES:\n' + String(req.body.sources).slice(0, 12000) : '') }], temperature: 0.2, max_tokens: 1200 }), signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error('PROVIDER_' + response.status);
    const data = await response.json();
    const output = data.choices?.[0]?.message?.content;
    if (typeof output !== 'string' || !output.trim()) throw new Error('EMPTY_MODEL_RESPONSE');
    await AgentRun.create({ userId: req.user.id, agent, status: 'succeeded', inputSummary: prompt.slice(0, 500), output, provider });
    return res.json({ agent, provider, model, output });
  } catch (error) {
    const code = String(error.message || 'AGENT_FAILED').slice(0, 80);
    await AgentRun.create({ userId: req.user.id, agent, status: 'failed', inputSummary: prompt.slice(0, 500), errorCode: code, provider });
    return res.status(502).json({ error: 'Agent run failed', code });
  }
});
module.exports = router;
