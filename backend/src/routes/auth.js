const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken, verifySignature } = require('../middleware/auth');
const validators = require('../middleware/validation');

// Get nonce for wallet
router.get('/nonce/:walletAddress', validators.walletAddressParam, authController.getNonce);

// Login with wallet signature
router.post('/login', validators.login, verifySignature, authController.login);

// Get current user profile
router.get('/profile', verifyToken, authController.getProfile);

// Update user profile
router.put('/profile', verifyToken, authController.updateProfile);

// Get user by wallet address
router.get('/user/:address', validators.addressParam, authController.getUserByAddress);

// Toggle favorite asset
router.post('/favorites/:assetId', verifyToken, validators.idParam, authController.toggleFavorite);

module.exports = router;
