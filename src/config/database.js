const { Sequelize } = require('sequelize');
require('dotenv').config();

// PostgreSQL Connection with Dublin Timezone Support
const sequelize = new Sequelize({
  dialect: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'nova_crm',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  timezone: process.env.DB_TIMEZONE || 'Europe/Dublin',
  dialectOptions: {
    useUTC: false,
    dateStrings: true,
  },
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  define: {
    timestamps: true,
    underscored: true,
    // Store dates with Dublin timezone
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
});

// Test the connection
sequelize.authenticate()
  .then(() => {
    console.log('✓ PostgreSQL connection established successfully');
    console.log(`✓ Database timezone: ${process.env.DB_TIMEZONE || 'Europe/Dublin'}`);
    console.log(`✓ Region: Ireland (GMT/IST)`);
  })
  .catch((err) => {
    console.error('✗ Unable to connect to the database:', err);
  });

module.exports = sequelize;
