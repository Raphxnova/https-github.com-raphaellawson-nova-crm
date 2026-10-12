const { Sequelize } = require('sequelize');
require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';
const dialectOptions = isProduction
  ? { ssl: { require: true, rejectUnauthorized: false } }
  : {};

const commonOptions = {
  dialect: 'postgres',
  dialectOptions,
  timezone: process.env.DB_TIMEZONE || 'Europe/Berlin',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  define: {
    timestamps: true,
    underscored: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
  pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
};

const sequelize = process.env.DATABASE_URL
  ? new Sequelize(process.env.DATABASE_URL, commonOptions)
  : new Sequelize({
      ...commonOptions,
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 5432),
      database: process.env.DB_NAME || 'nova_crm',
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    });

module.exports = sequelize;
