const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const AgentRun = sequelize.define('AgentRun', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false, field: 'user_id' },
  agent: { type: DataTypes.ENUM('coding', 'research', 'memory', 'browser', 'task', 'system'), allowNull: false },
  status: { type: DataTypes.ENUM('succeeded', 'failed'), allowNull: false },
  inputSummary: { type: DataTypes.STRING(500), allowNull: false, field: 'input_summary' },
  output: { type: DataTypes.TEXT, allowNull: true },
  provider: { type: DataTypes.STRING(40), allowNull: true },
  errorCode: { type: DataTypes.STRING(80), allowNull: true, field: 'error_code' },
}, { tableName: 'agent_runs', indexes: [{ fields: ['user_id', 'created_at'] }] });
module.exports = AgentRun;
