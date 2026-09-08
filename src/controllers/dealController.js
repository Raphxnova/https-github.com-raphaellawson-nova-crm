const { Deal } = require('../models');

const dealController = {
  getAllDeals: async (req, res) => {
    try {
      const deals = await Deal.findAll();
      res.json({ deals });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch deals', message: error.message });
    }
  },

  getDealById: async (req, res) => {
    try {
      const deal = await Deal.findByPk(req.params.id);
      if (!deal) {
        return res.status(404).json({ error: 'Deal not found' });
      }
      res.json({ deal });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch deal', message: error.message });
    }
  },

  createDeal: async (req, res) => {
    try {
      const { title, description, value, stage, probability, expectedCloseDate, notes, contactId } = req.body;

      if (!title || !value) {
        return res.status(400).json({ error: 'Title and value are required' });
      }

      const deal = await Deal.create({
        title,
        description,
        value,
        stage,
        probability,
        expectedCloseDate,
        notes,
        contactId,
      });

      res.status(201).json({ message: 'Deal created successfully', deal });
    } catch (error) {
      res.status(500).json({ error: 'Failed to create deal', message: error.message });
    }
  },

  updateDeal: async (req, res) => {
    try {
      const deal = await Deal.findByPk(req.params.id);
      if (!deal) {
        return res.status(404).json({ error: 'Deal not found' });
      }

      await deal.update(req.body);
      res.json({ message: 'Deal updated successfully', deal });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update deal', message: error.message });
    }
  },

  deleteDeal: async (req, res) => {
    try {
      const deal = await Deal.findByPk(req.params.id);
      if (!deal) {
        return res.status(404).json({ error: 'Deal not found' });
      }

      await deal.destroy();
      res.json({ message: 'Deal deleted successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete deal', message: error.message });
    }
  },
};

module.exports = dealController;
