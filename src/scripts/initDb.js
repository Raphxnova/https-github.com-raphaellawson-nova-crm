const sequelize = require('../config/database');

const initDatabase = async () => {
  try {
    console.log('🔧 Initializing database...');
    
    // Sync all models (create tables if they don't exist)
    await sequelize.sync({ alter: false });
    console.log('✓ Database synced');

    console.log('✅ Database initialized successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Initialization failed:', error);
    process.exit(1);
  }
};

initDatabase();
