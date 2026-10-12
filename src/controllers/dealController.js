const { Contact, Deal } = require('../models');

const writableFields = ['title', 'description', 'value', 'stage', 'probability', 'expectedCloseDate', 'notes', 'contactId'];

const dealController = {
  getAllDeals: async (req, res) => {
    try {
      const deals = await Deal.findAll({ where: { userId: req.user.id }, order: [['created_at', 'DESC']] });
      return res.json({ deals });
    } catch {
      return res.status(500).json({ error: 'Failed to fetch deals' });
    }
  },

  getDealById: async (req, res) => {
    try {
      const deal = await Deal.findOne({ where: { id: req.params.id, userId: req.user.id } });
      if (!deal) return res.status(404).json({ error: 'Deal not found' });
      return res.json({ deal });
    } catch {
      return res.status(500).json({ error: 'Failed to fetch deal' });
    }
  },

  createDeal: async (req, res) => {
    try {
      const { title, value, contactId } = req.body;
      if (!title || value === undefined || value === null || Number(value) < 0) {
        return res.status(400).json({ error: 'A title and non-negative value are required' });
      }
      if (contactId) {
        const contact = await Contact.findOne({ where: { id: contactId, userId: req.user.id } });
        if (!contact) return res.status(400).json({ error: 'Contact not found in your workspace' });
      }
      const fields = Object.fromEntries(writableFields.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
      const deal = await Deal.create({ ...fields, userId: req.user.id });
      return res.status(201).json({ message: 'Deal created successfully', deal });
    } catch {
      return res.status(500).json({ error: 'Failed to create deal' });
    }
  },

  updateDeal: async (req, res) => {
    try {
      const deal = await Deal.findOne({ where: { id: req.params.id, userId: req.user.id } });
      if (!deal) return res.status(404).json({ error: 'Deal not found' });
      if (req.body.contactId) {
        const contact = await Contact.findOne({ where: { id: req.body.contactId, userId: req.user.id } });
        if (!contact) return res.status(400).json({ error: 'Contact not found in your workspace' });
      }
      const fields = Object.fromEntries(writableFields.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
      await deal.update(fields);
      return res.json({ message: 'Deal updated successfully', deal });
    } catch {
      return res.status(500).json({ error: 'Failed to update deal' });
    }
  },

  deleteDeal: async (req, res) => {
    try {
      const deal = await Deal.findOne({ where: { id: req.params.id, userId: req.user.id } });
      if (!deal) return res.status(404).json({ error: 'Deal not found' });
      await deal.destroy();
      return res.json({ message: 'Deal deleted successfully' });
    } catch {
      return res.status(500).json({ error: 'Failed to delete deal' });
    }
  },
};

module.exports = dealController;
