const agents = {
  coding: {
    name: 'Coding Agent',
    mode: 'proposal-only',
    description: 'Reviews code and proposes changes. Does not write files or deploy.',
    capabilities: ['code_review', 'change_proposals'],
    limitations: ['no_repository_access', 'no_file_writes', 'no_code_execution', 'no_deployment'],
    requiresModelProvider: true,
  },
  research: {
    name: 'Research Agent',
    mode: 'supplied-sources',
    description: 'Analyzes supplied sources and labels unverified claims. Live web search is not connected.',
    capabilities: ['analyze_supplied_sources'],
    limitations: ['no_live_web_search', 'no_source_fetching'],
    requiresModelProvider: true,
  },
  memory: {
    name: 'Memory Agent',
    mode: 'persistent-user-memory',
    description: 'Stores and retrieves user-approved notes in the account database.',
    capabilities: ['store_user_approved_notes', 'retrieve_own_notes'],
    limitations: ['user_scoped', 'no_automatic_memory_capture'],
    requiresModelProvider: false,
  },
  browser: {
    name: 'Browser Agent',
    mode: 'not-connected',
    description: 'Requires a controlled browser runtime; not enabled.',
    capabilities: [],
    limitations: ['browser_runtime_not_connected', 'no_web_interaction'],
    requiresModelProvider: false,
  },
  task: {
    name: 'Task Agent',
    mode: 'planning-only',
    description: 'Creates task plans. External task actions require separate approval and integration.',
    capabilities: ['task_planning'],
    limitations: ['no_external_task_mutations', 'no_task_integration'],
    requiresModelProvider: true,
  },
  system: {
    name: 'System Agent',
    mode: 'diagnostics-only',
    description: 'Checks API and database connectivity.',
    capabilities: ['api_health_check', 'database_connectivity_check'],
    limitations: ['no_host_diagnostics', 'no_infrastructure_mutations'],
    requiresModelProvider: false,
  },
};

module.exports = { agents };
