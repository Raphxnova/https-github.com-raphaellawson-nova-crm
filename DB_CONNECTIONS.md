# Nova CRM - Database Connection Aliases

## Connection Profiles

### Development (Local PostgreSQL)
```bash
# Alias: dev-db
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nova_crm_dev
DB_USER=your_username_here
DB_PASSWORD=your_password_here
DB_TIMEZONE=Europe/Dublin
NODE_ENV=development
```

### Production (Remote PostgreSQL)
```bash
# Alias: prod-db
DB_HOST=your-prod-server.com
DB_PORT=5432
DB_NAME=nova_crm_prod
DB_USER=your_username_here
DB_PASSWORD=your_password_here
DB_TIMEZONE=Europe/Dublin
NODE_ENV=production
```

### Testing (Test Database)
```bash
# Alias: test-db
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nova_crm_test
DB_USER=your_username_here
DB_PASSWORD=your_password_here
DB_TIMEZONE=Europe/Dublin
NODE_ENV=test
```

### Staging (Pre-Production)
```bash
# Alias: staging-db
DB_HOST=staging-server.com
DB_PORT=5432
DB_NAME=nova_crm_staging
DB_USER=your_username_here
PASSWORD=your_password_he
DB_TIMEZONE=Europe/Dublin
NODE_ENV=staging
```

## Usage

### Quick Connection Switch

**Development:**
```bash
package.json run dev
# Uses .env file with dev-db settings
```

**Production:**
```bash
package.json run start
# Uses production database settings
```

**Testing:**
```bash
package.json run test
# Uses test database settings
```

## Connection String Format

**Direct PostgreSQL Connection:**
```
postgresql://username:password@host:port/database?timezone=Europe/Dublin
```

**Example:**
```
postgresql://postgres:dev_password@localhost:5432/nova_crm_dev?timezone=Europe/Dublin
```

## GitHub Profile Integration

**Your GitHub:** https://github.com/lolomita063-max  
**Repository:** https-github.com-raphaellawson-nova-crm

### Database Connection Metadata
- **Primary Timezone:** Europe/Dublin
- **Connection Pool:** Max 5 connections
- **ORM:** Sequelize
- **Database Driver:** pg, pg-hstore
- **Node Version:** 18+

## Security Notes

⚠️ **IMPORTANT:**
- Never commit .gitignore files with real credentials
- Use environment variables in CI/CD pipelines
- Rotate passwords regularly
- Use strong, unique passwords for each environment
- Enable SSL/TLS for production connections

## Connection Test

```bash
# Test database connection
package.json run db:test

# View connection details
package.json run db:status
```
