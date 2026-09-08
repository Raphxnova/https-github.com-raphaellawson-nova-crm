const sequelize = require('../config/database');

const resetDatabase = async () => {
  try {
    console.log('🔄 Resetting database...');
    
    // Drop all tables
    await sequelize.drop();
    console.log('✓ Dropped all tables');

    // Sync all models
    await sequelize.sync({ force: true });
    console.log('✓ Synced all models');

    console.log('✅ Database reset successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Reset failed:', error);
    process.exit(1);
  }
};

resetDatabase();
