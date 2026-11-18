const User = require('./User');
const Contact = require('./Contact');
const Deal = require('./Deal');
const AgentRun = require('./AgentRun');
const AgentMemory = require('./AgentMemory');

User.hasMany(Contact, { foreignKey: 'userId' });
Contact.belongsTo(User, { foreignKey: 'userId' });
User.hasMany(Deal, { foreignKey: 'userId' });
Deal.belongsTo(User, { foreignKey: 'userId' });
Contact.hasMany(Deal, { foreignKey: 'contactId' });
Deal.belongsTo(Contact, { foreignKey: 'contactId' });
User.hasMany(AgentRun, { foreignKey: 'userId' });
AgentRun.belongsTo(User, { foreignKey: 'userId' });
User.hasMany(AgentMemory, { foreignKey: 'userId' });
AgentMemory.belongsTo(User, { foreignKey: 'userId' });

module.exports = { User, Contact, Deal, AgentRun, AgentMemory };
