const express = require('express');
const router = express.Router();
const stakingController = require('../controllers/stakingController');
const { verifyToken, requireRole } = require('../middleware/auth');
const validators = require('../middleware/validation');

// Public routes
router.get('/pools', validators.pagination, stakingController.getPools);
router.get('/pools/:id', stakingController.getPool);
router.get('/stats', stakingController.getStats);
router.get('/user/:address/positions', validators.addressParam, stakingController.getUserPositions);

// Protected routes
router.post('/pools', verifyToken, requireRole('admin'), stakingController.createPool);
router.post('/pools/:id/stake', verifyToken, stakingController.recordStake);
router.post('/pools/:id/unstake', verifyToken, stakingController.recordUnstake);
router.post('/pools/:id/claim', verifyToken, stakingController.recordRewardsClaim);

module.exports = router;
