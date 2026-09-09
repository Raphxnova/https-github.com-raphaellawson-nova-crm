require('dotenv').config();

require('dotenv').config();

module.exports = {
  development: {
    username: process.env.DB_USER || 'Raphealtheking1',
    password: process.env.DB_PASSWORD || 'callmeDon123@',
    database: process.env.DB_NAME || 'Nova-CRM',
    host: process.env.DB_HOST || '127.0.0.1',
    port: 5432,
    dialect: 'postgres',
    logging: console.log,
  },
  test: {
    dialect: 'sqlite',
    storage: ':memory:',
    logging: false,
  },
  production: {
    use_env_variable: 'DATABASE_URL',
    dialect: 'postgres',
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false
      }
    },
    logging: false,
  },
};
