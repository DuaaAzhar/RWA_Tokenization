const Asset = require('../models/Asset');
const Transaction = require('../models/Transaction');
const { getContracts, getTokenContract } = require('../config/blockchain');
const logger = require('../utils/logger');
const { ethers } = require('ethers');

const assetController = {
  // Get all assets with filters
  getAssets: async (req, res) => {
    try {
      const {
        page = 1,
        limit = 20,
        assetType,
        status = 'Active',
        sortBy = 'createdAt',
        sortOrder = 'desc',
        search,
        minPrice,
        maxPrice,
        minYield,
        verified,
        featured
      } = req.query;

      const query = { isHidden: false };

      if (assetType) query.assetType = assetType;
      if (status) query.status = status;
      if (verified === 'true') query.isVerified = true;
      if (featured === 'true') query.isFeatured = true;

      if (search) {
        query.$text = { $search: search };
      }

      if (minYield) {
        query.yieldRate = { ...query.yieldRate, $gte: parseInt(minYield) };
      }

      const sortOptions = {};
      sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;

      const skip = (parseInt(page) - 1) * parseInt(limit);

      const [assets, total] = await Promise.all([
        Asset.find(query)
          .sort(sortOptions)
          .skip(skip)
          .limit(parseInt(limit))
          .lean(),
        Asset.countDocuments(query)
      ]);

      res.json({
        assets,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } catch (error) {
      logger.error('Get assets error:', error);
      res.status(500).json({ error: 'Failed to fetch assets' });
    }
  },

  // Get single asset by ID or address
  getAsset: async (req, res) => {
    try {
      const { id } = req.params;

      let asset;
      if (ethers.isAddress(id)) {
        asset = await Asset.findOne({ tokenAddress: id.toLowerCase() });
      } else {
        asset = await Asset.findById(id);
      }

      if (!asset) {
        return res.status(404).json({ error: 'Asset not found' });
      }

      // Increment views
      asset.views += 1;
      await asset.save();

      // Get on-chain data
      let onChainData = null;
      try {
        const tokenContract = getTokenContract(asset.tokenAddress);
        const details = await tokenContract.getAssetDetails();
        const price = await tokenContract.getTokenPrice();

        onChainData = {
          totalSupply: details.totalSupply.toString(),
          status: ['Pending', 'Active', 'Paused', 'Redeemed'][details.status],
          currentPrice: price.toString(),
          lastYieldDistribution: new Date(Number(details.lastYieldDistribution) * 1000)
        };
      } catch (err) {
        logger.warn('Failed to fetch on-chain data:', err.message);
      }

      res.json({ asset: asset.toPublicJSON(), onChainData });
    } catch (error) {
      logger.error('Get asset error:', error);
      res.status(500).json({ error: 'Failed to fetch asset' });
    }
  },

  // Create new asset (backend record after on-chain creation)
  createAsset: async (req, res) => {
    try {
      const {
        tokenAddress,
        assetId,
        name,
        symbol,
        assetType,
        totalValue,
        initialSupply,
        description,
        shortDescription,
        images,
        documentURI,
        yieldRate,
        location,
        details,
        txHash
      } = req.body;

      // Use initialSupply as totalSupply
      const totalSupply = initialSupply;

      const existingAsset = await Asset.findOne({
        $or: [
          { tokenAddress: tokenAddress.toLowerCase() },
          { assetId }
        ]
      });

      if (existingAsset) {
        return res.status(400).json({ error: 'Asset already exists' });
      }

      const asset = new Asset({
        tokenAddress: tokenAddress.toLowerCase(),
        assetId,
        creator: req.walletAddress,
        name,
        symbol,
        assetType,
        totalValue,
        totalSupply,
        currentPrice: (BigInt(totalValue) / BigInt(totalSupply)).toString(),
        description,
        shortDescription,
        images,
        documentURI,
        yieldRate: yieldRate || 0,
        location,
        details,
        createdOnChain: new Date(),
        lastSynced: new Date()
      });

      await asset.save();

      // Record transaction
      if (txHash) {
        await Transaction.create({
          txHash,
          type: 'asset_created',
          from: req.walletAddress,
          tokenAddress: tokenAddress.toLowerCase(),
          asset: asset._id,
          data: { name, symbol, assetType }
        });
      }

      res.status(201).json({ success: true, asset: asset.toPublicJSON() });
    } catch (error) {
      logger.error('Create asset error:', error);
      res.status(500).json({ error: 'Failed to create asset' });
    }
  },

  // Update asset metadata
  updateAsset: async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const asset = await Asset.findById(id);

      if (!asset) {
        return res.status(404).json({ error: 'Asset not found' });
      }

      if (asset.creator.toLowerCase() !== req.walletAddress && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized to update this asset' });
      }

      // Only allow certain fields to be updated
      const allowedUpdates = ['description', 'shortDescription', 'images', 'documents', 'location', 'details', 'status'];
      const filteredUpdates = {};

      for (const key of allowedUpdates) {
        if (updates[key] !== undefined) {
          filteredUpdates[key] = updates[key];
        }
      }

      const updatedAsset = await Asset.findByIdAndUpdate(
        id,
        { $set: filteredUpdates },
        { new: true }
      );

      res.json({ success: true, asset: updatedAsset.toPublicJSON() });
    } catch (error) {
      logger.error('Update asset error:', error);
      res.status(500).json({ error: 'Failed to update asset' });
    }
  },

  // Get featured assets
  getFeatured: async (req, res) => {
    try {
      const assets = await Asset.find({
        isFeatured: true,
        isHidden: false,
        status: 'Active'
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();

      res.json({ assets });
    } catch (error) {
      logger.error('Get featured error:', error);
      res.status(500).json({ error: 'Failed to fetch featured assets' });
    }
  },

  // Get top assets by volume
  getTopByVolume: async (req, res) => {
    try {
      const { period = '24h', limit = 10 } = req.query;

      const volumeField = `tradingStats.volume${period === '7d' ? '7d' : period === '30d' ? '30d' : '24h'}`;

      const assets = await Asset.find({
        isHidden: false,
        status: 'Active'
      })
        .sort({ [volumeField]: -1 })
        .limit(parseInt(limit))
        .lean();

      res.json({ assets });
    } catch (error) {
      logger.error('Get top by volume error:', error);
      res.status(500).json({ error: 'Failed to fetch top assets' });
    }
  },

  // Get assets by creator
  getByCreator: async (req, res) => {
    try {
      const { address } = req.params;
      const { page = 1, limit = 20 } = req.query;

      const skip = (parseInt(page) - 1) * parseInt(limit);

      const [assets, total] = await Promise.all([
        Asset.find({ creator: address.toLowerCase(), isHidden: false })
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(parseInt(limit))
          .lean(),
        Asset.countDocuments({ creator: address.toLowerCase(), isHidden: false })
      ]);

      res.json({
        assets,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } catch (error) {
      logger.error('Get by creator error:', error);
      res.status(500).json({ error: 'Failed to fetch assets' });
    }
  },

  // Get asset statistics
  getStats: async (req, res) => {
    try {
      const stats = await Asset.aggregate([
        { $match: { isHidden: false } },
        {
          $group: {
            _id: null,
            totalAssets: { $sum: 1 },
            totalValue: { $sum: { $toDouble: '$totalValue' } },
            byType: {
              $push: {
                type: '$assetType',
                value: { $toDouble: '$totalValue' }
              }
            }
          }
        }
      ]);

      const typeStats = await Asset.aggregate([
        { $match: { isHidden: false } },
        {
          $group: {
            _id: '$assetType',
            count: { $sum: 1 },
            totalValue: { $sum: { $toDouble: '$totalValue' } }
          }
        }
      ]);

      res.json({
        totalAssets: stats[0]?.totalAssets || 0,
        totalValue: stats[0]?.totalValue || 0,
        byType: typeStats
      });
    } catch (error) {
      logger.error('Get stats error:', error);
      res.status(500).json({ error: 'Failed to fetch statistics' });
    }
  },

  // Like asset
  likeAsset: async (req, res) => {
    try {
      const { id } = req.params;

      const asset = await Asset.findByIdAndUpdate(
        id,
        { $inc: { likes: 1 } },
        { new: true }
      );

      if (!asset) {
        return res.status(404).json({ error: 'Asset not found' });
      }

      res.json({ success: true, likes: asset.likes });
    } catch (error) {
      logger.error('Like asset error:', error);
      res.status(500).json({ error: 'Failed to like asset' });
    }
  }
};

module.exports = assetController;
