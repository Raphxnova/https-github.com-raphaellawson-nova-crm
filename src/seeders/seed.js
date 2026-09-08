const sequelize = require('../config/database');
const { User, Contact, Deal } = require('../models');

const seedDatabase = async () => {
  try {
    console.log('🌱 Starting database seed...');

    // Clear existing data
    await Deal.destroy({ where: {} });
    await Contact.destroy({ where: {} });
    await User.destroy({ where: {} });
    console.log('✓ Cleared existing data');

    // Create sample users
    const users = await User.bulkCreate([
      {
        email: 'admin@novacrm.com',
        password: 'admin123',
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
      },
      {
        email: 'john.doe@novacrm.com',
        password: 'john123',
        firstName: 'John',
        lastName: 'Doe',
        role: 'user',
      },
      {
        email: 'jane.smith@novacrm.com',
        password: 'jane123',
        firstName: 'Jane',
        lastName: 'Smith',
        role: 'user',
      },
    ]);
    console.log(`✓ Created ${users.length} sample users`);

    // Create sample contacts
    const contacts = await Contact.bulkCreate([
      {
        firstName: 'Alice',
        lastName: 'Johnson',
        email: 'alice.johnson@acme.com',
        phone: '+1-555-0101',
        company: 'Acme Corp',
        position: 'Sales Manager',
        address: '123 Business Ave',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        notes: 'Key contact for enterprise deals',
      },
      {
        firstName: 'Bob',
        lastName: 'Williams',
        email: 'bob.williams@techco.com',
        phone: '+1-555-0102',
        company: 'TechCo Inc',
        position: 'CTO',
        address: '456 Innovation Dr',
        city: 'San Francisco',
        state: 'CA',
        zipCode: '94105',
        notes: 'Interested in technical solutions',
      },
      {
        firstName: 'Carol',
        lastName: 'Brown',
        email: 'carol.brown@startupx.io',
        phone: '+1-555-0103',
        company: 'StartupX',
        position: 'Founder',
        address: '789 Growth Lane',
        city: 'Austin',
        state: 'TX',
        zipCode: '78701',
        notes: 'Early stage company, high growth potential',
      },
      {
        firstName: 'David',
        lastName: 'Martinez',
        email: 'david.martinez@globalco.com',
        phone: '+1-555-0104',
        company: 'Global Solutions',
        position: 'Procurement Lead',
        address: '321 Commerce Blvd',
        city: 'Chicago',
        state: 'IL',
        zipCode: '60601',
        notes: 'Budget approved for Q4 purchases',
      },
      {
        firstName: 'Emma',
        lastName: 'Davis',
        email: 'emma.davis@enterprise.com',
        phone: '+1-555-0105',
        company: 'Enterprise Plus',
        position: 'Account Executive',
        address: '654 Success St',
        city: 'Boston',
        state: 'MA',
        zipCode: '02101',
        notes: 'Warm lead, scheduled for demo',
      },
    ]);
    console.log(`✓ Created ${contacts.length} sample contacts`);

    // Create sample deals
    const deals = await Deal.bulkCreate([
      {
        title: 'Acme Corp - Enterprise License',
        description: 'Multi-year enterprise software license agreement',
        value: 150000,
        stage: 'proposal',
        probability: 75,
        expectedCloseDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        notes: 'Waiting for legal review',
        contactId: contacts[0].id,
      },
      {
        title: 'TechCo - Integration Services',
        description: 'Custom integration and implementation services',
        value: 45000,
        stage: 'negotiation',
        probability: 60,
        expectedCloseDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
        notes: 'Price negotiation in progress',
        contactId: contacts[1].id,
      },
      {
        title: 'StartupX - Startup Package',
        description: 'Discounted startup package with 6 months support',
        value: 12000,
        stage: 'won',
        probability: 100,
        expectedCloseDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        notes: 'Deal closed successfully',
        contactId: contacts[2].id,
      },
      {
        title: 'Global Solutions - Supply Agreement',
        description: 'Long-term supply and support agreement',
        value: 200000,
        stage: 'qualified',
        probability: 50,
        expectedCloseDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        notes: 'Initial meeting completed',
        contactId: contacts[3].id,
      },
      {
        title: 'Enterprise Plus - Pilot Program',
        description: 'Three-month pilot program for evaluation',
        value: 8000,
        stage: 'prospect',
        probability: 30,
        expectedCloseDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        notes: 'Demo scheduled for next week',
        contactId: contacts[4].id,
      },
      {
        title: 'Acme Corp - Support Renewal',
        description: 'Annual support and maintenance renewal',
        value: 25000,
        stage: 'lost',
        probability: 0,
        expectedCloseDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
        notes: 'Lost to competitor',
        contactId: contacts[0].id,
      },
    ]);
    console.log(`✓ Created ${deals.length} sample deals`);

    console.log('✅ Database seed completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  }
};

seedDatabase();
