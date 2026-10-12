const { Contact } = require('../models');

const writableFields = [
  'firstName', 'lastName', 'email', 'phone', 'company', 'position',
  'address', 'city', 'state', 'zipCode', 'notes',
];

const contactController = {
  getAllContacts: async (req, res) => {
    try {
      const contacts = await Contact.findAll({ where: { userId: req.user.id }, order: [['created_at', 'DESC']] });
      return res.json({ contacts });
    } catch {
      return res.status(500).json({ error: 'Failed to fetch contacts' });
    }
  },

  getContactById: async (req, res) => {
    try {
      const contact = await Contact.findOne({ where: { id: req.params.id, userId: req.user.id } });
      if (!contact) return res.status(404).json({ error: 'Contact not found' });
      return res.json({ contact });
    } catch {
      return res.status(500).json({ error: 'Failed to fetch contact' });
    }
  },

  createContact: async (req, res) => {
    try {
      const { firstName, lastName, email } = req.body;
      if (!firstName || !lastName || !email) {
        return res.status(400).json({ error: 'First name, last name, and email are required' });
      }
      const fields = Object.fromEntries(writableFields.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
      const contact = await Contact.create({ ...fields, userId: req.user.id });
      return res.status(201).json({ message: 'Contact created successfully', contact });
    } catch {
      return res.status(500).json({ error: 'Failed to create contact' });
    }
  },

  updateContact: async (req, res) => {
    try {
      const contact = await Contact.findOne({ where: { id: req.params.id, userId: req.user.id } });
      if (!contact) return res.status(404).json({ error: 'Contact not found' });
      const fields = Object.fromEntries(writableFields.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
      await contact.update(fields);
      return res.json({ message: 'Contact updated successfully', contact });
    } catch {
      return res.status(500).json({ error: 'Failed to update contact' });
    }
  },

  deleteContact: async (req, res) => {
    try {
      const contact = await Contact.findOne({ where: { id: req.params.id, userId: req.user.id } });
      if (!contact) return res.status(404).json({ error: 'Contact not found' });
      await contact.destroy();
      return res.json({ message: 'Contact deleted successfully' });
    } catch {
      return res.status(500).json({ error: 'Failed to delete contact' });
    }
  },
};

module.exports = contactController;
