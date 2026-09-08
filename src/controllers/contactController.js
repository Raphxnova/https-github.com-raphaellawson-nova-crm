const { Contact } = require('../models');

const contactController = {
  getAllContacts: async (req, res) => {
    try {
      const contacts = await Contact.findAll();
      res.json({ contacts });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch contacts', message: error.message });
    }
  },

  getContactById: async (req, res) => {
    try {
      const contact = await Contact.findByPk(req.params.id);
      if (!contact) {
        return res.status(404).json({ error: 'Contact not found' });
      }
      res.json({ contact });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch contact', message: error.message });
    }
  },

  createContact: async (req, res) => {
    try {
      const { firstName, lastName, email, phone, company, position, address, city, state, zipCode, notes } = req.body;

      if (!firstName || !lastName || !email) {
        return res.status(400).json({ error: 'First name, last name, and email are required' });
      }

      const contact = await Contact.create({
        firstName,
        lastName,
        email,
        phone,
        company,
        position,
        address,
        city,
        state,
        zipCode,
        notes,
      });

      res.status(201).json({ message: 'Contact created successfully', contact });
    } catch (error) {
      res.status(500).json({ error: 'Failed to create contact', message: error.message });
    }
  },

  updateContact: async (req, res) => {
    try {
      const contact = await Contact.findByPk(req.params.id);
      if (!contact) {
        return res.status(404).json({ error: 'Contact not found' });
      }

      await contact.update(req.body);
      res.json({ message: 'Contact updated successfully', contact });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update contact', message: error.message });
    }
  },

  deleteContact: async (req, res) => {
    try {
      const contact = await Contact.findByPk(req.params.id);
      if (!contact) {
        return res.status(404).json({ error: 'Contact not found' });
      }

      await contact.destroy();
      res.json({ message: 'Contact deleted successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete contact', message: error.message });
    }
  },
};

module.exports = contactController;
