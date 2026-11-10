const express = require('express');
const authMiddleware = require('../middleware/auth');
const { enforcePlanLimit } = require('../middleware/plan');
const dealController = require('../controllers/dealController');

const router = express.Router();

// All deal routes require authentication
router.use(authMiddleware);

router.get('/', dealController.getAllDeals);
router.post('/', enforcePlanLimit('deals'), dealController.createDeal);
router.get('/:id', dealController.getDealById);
router.put('/:id', dealController.updateDeal);
router.delete('/:id', dealController.deleteDeal);

module.exports = router;
