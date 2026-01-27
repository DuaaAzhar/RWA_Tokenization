const express = require('express');
const router = express.Router();

const authRoutes = require('./auth');
const assetRoutes = require('./assets');
const marketplaceRoutes = require('./marketplace');
const stakingRoutes = require('./staking');
const governanceRoutes = require('./governance');

// Health check
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// API routes
router.use('/auth', authRoutes);
router.use('/assets', assetRoutes);
router.use('/marketplace', marketplaceRoutes);
router.use('/staking', stakingRoutes);
router.use('/governance', governanceRoutes);

module.exports = router;
