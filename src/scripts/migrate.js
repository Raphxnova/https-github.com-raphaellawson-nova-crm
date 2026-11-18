require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const sequelize = require('../config/database');

async function migrate() {
  await sequelize.authenticate();
  await sequelize.query('CREATE TABLE IF NOT EXISTS "SequelizeMeta" ("name" VARCHAR(255) PRIMARY KEY);');

  const migrationNames = fs.readdirSync(path.join(__dirname, '../migrations'))
    .filter((name) => name.endsWith('.js'))
    .sort();
  const [appliedRows] = await sequelize.query('SELECT "name" FROM "SequelizeMeta";');
  const applied = new Set(appliedRows.map((row) => row.name));

  for (const name of migrationNames) {
    if (applied.has(name)) continue;
    const migration = require(path.join(__dirname, '../migrations', name));
    const transaction = await sequelize.transaction();
    try {
      await migration.up(sequelize.getQueryInterface(), sequelize.constructor, { transaction });
      await sequelize.query('INSERT INTO "SequelizeMeta" ("name") VALUES (:name);', {
        replacements: { name },
        transaction,
      });
      await transaction.commit();
      console.log(`Applied migration ${name}`);
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
}

migrate()
  .catch((error) => {
    console.error('Database migration failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
