const express = require('express');
const router = express.Router();
const assetController = require('../controllers/assetController');
const { verifyToken, optionalAuth, requireKYC } = require('../middleware/auth');
const validators = require('../middleware/validation');

// Public routes
router.get('/', validators.pagination, assetController.getAssets);
router.get('/featured', assetController.getFeatured);
router.get('/top', assetController.getTopByVolume);
router.get('/stats', assetController.getStats);
router.get('/creator/:address', validators.addressParam, assetController.getByCreator);
router.get('/:id', optionalAuth, assetController.getAsset);

// Protected routes
// TODO: Re-enable requireKYC(1) for production
router.post('/', verifyToken, validators.createAsset, assetController.createAsset);
router.put('/:id', verifyToken, validators.idParam, assetController.updateAsset);
router.post('/:id/like', optionalAuth, validators.idParam, assetController.likeAsset);

module.exports = router;
