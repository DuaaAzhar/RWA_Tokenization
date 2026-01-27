const express = require('express');
const router = express.Router();
const marketplaceController = require('../controllers/marketplaceController');
const { verifyToken, requireKYC } = require('../middleware/auth');
const validators = require('../middleware/validation');

// Public routes
router.get('/orders', validators.pagination, marketplaceController.getOrders);
router.get('/orders/:id', marketplaceController.getOrder);
router.get('/orderbook/:tokenAddress', validators.addressParam, marketplaceController.getOrderBook);
router.get('/user/:address/orders', validators.addressParam, marketplaceController.getUserOrders);
router.get('/stats', marketplaceController.getMarketplaceStats);

// Protected routes
router.post('/orders', verifyToken, requireKYC(1), validators.createOrder, marketplaceController.createOrder);
router.post('/orders/:id/fill', verifyToken, requireKYC(1), marketplaceController.fillOrder);
router.post('/orders/:id/cancel', verifyToken, marketplaceController.cancelOrder);

module.exports = router;
