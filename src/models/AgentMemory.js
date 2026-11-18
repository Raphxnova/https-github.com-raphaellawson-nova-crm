const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const AgentMemory = sequelize.define('AgentMemory', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false, field: 'user_id' },
  content: { type: DataTypes.TEXT, allowNull: false },
  category: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'general' },
}, { tableName: 'agent_memories', indexes: [{ fields: ['user_id', 'created_at'] }] });
module.exports = AgentMemory;
