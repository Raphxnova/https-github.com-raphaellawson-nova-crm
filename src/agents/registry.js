const agents = {
  coding: { name: 'Coding Agent', mode: 'proposal-only', description: 'Reviews code and proposes changes. Does not write files or deploy.' },
  research: { name: 'Research Agent', mode: 'supplied-sources', description: 'Analyzes supplied sources and labels unverified claims. Live web search is not connected.' },
  memory: { name: 'Memory Agent', mode: 'persistent-user-memory', description: 'Stores and retrieves user-approved notes in the account database.' },
  browser: { name: 'Browser Agent', mode: 'not-connected', description: 'Requires a controlled browser runtime; not enabled.' },
  task: { name: 'Task Agent', mode: 'planning-only', description: 'Creates task plans. External task actions require separate approval and integration.' },
  system: { name: 'System Agent', mode: 'diagnostics-only', description: 'Checks API and database connectivity.' },
};
module.exports = { agents };
