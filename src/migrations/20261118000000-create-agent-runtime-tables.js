const { DataTypes } = require('sequelize');

module.exports = {
  async up(queryInterface, _Sequelize, { transaction } = {}) {
    await queryInterface.createTable('agent_runs', {
      id: { type: DataTypes.BIGINT, allowNull: false, autoIncrement: true, primaryKey: true },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      agent: {
        type: DataTypes.ENUM('coding', 'research', 'memory', 'browser', 'task', 'system'),
        allowNull: false,
      },
      status: { type: DataTypes.ENUM('succeeded', 'failed'), allowNull: false },
      input_summary: { type: DataTypes.STRING(500), allowNull: false },
      output: { type: DataTypes.TEXT, allowNull: true },
      provider: { type: DataTypes.STRING(40), allowNull: true },
      error_code: { type: DataTypes.STRING(80), allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    }, { transaction });
    await queryInterface.addIndex('agent_runs', ['user_id', 'created_at'], {
      name: 'agent_runs_user_created_at_idx', transaction,
    });

    await queryInterface.createTable('agent_memories', {
      id: { type: DataTypes.BIGINT, allowNull: false, autoIncrement: true, primaryKey: true },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      content: { type: DataTypes.TEXT, allowNull: false },
      category: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'general' },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    }, { transaction });
    await queryInterface.addIndex('agent_memories', ['user_id', 'created_at'], {
      name: 'agent_memories_user_created_at_idx', transaction,
    });
  },

  async down(queryInterface, _Sequelize, { transaction } = {}) {
    await queryInterface.dropTable('agent_memories', { transaction });
    await queryInterface.dropTable('agent_runs', { transaction });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_agent_runs_status";', { transaction });
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_agent_runs_agent";', { transaction });
  },
};
