const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config();

// Initialize Sequelize with SQLite3
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: process.env.DB_PATH || path.join(__dirname, '../../data/nova_crm.db'),
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  define: {
    timestamps: true,
    underscored: true,
  },
});

// Test the connection
sequelize.authenticate()
  .then(() => {
    console.log('✓ Database connection established successfully');
  })
  .catch((err) => {
    console.error('✗ Unable to connect to the database:', err);
  });

module.exports = sequelize;
