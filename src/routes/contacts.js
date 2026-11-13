const express = require('express');
const authMiddleware = require('../middleware/auth');
const { enforcePlanLimit } = require('../middleware/plan');
const contactController = require('../controllers/contactController');

const router = express.Router();

// All contact routes require authentication
router.use(authMiddleware);

router.get('/', contactController.getAllContacts);
router.post('/', enforcePlanLimit('contacts'), contactController.createContact);
router.get('/:id', contactController.getContactById);
router.put('/:id', contactController.updateContact);
router.delete('/:id', contactController.deleteContact);

module.exports = router;
