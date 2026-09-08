const express = require('express');
const authMiddleware = require('../middleware/auth');
const dealController = require('../controllers/dealController');

const router = express.Router();

// All deal routes require authentication
router.use(authMiddleware);

router.get('/', dealController.getAllDeals);
router.post('/', dealController.createDeal);
router.get('/:id', dealController.getDealById);
router.put('/:id', dealController.updateDeal);
router.delete('/:id', dealController.deleteDeal);

module.exports = router;
