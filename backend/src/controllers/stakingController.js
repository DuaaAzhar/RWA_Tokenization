const StakingPool = require('../models/StakingPool');
const Transaction = require('../models/Transaction');
const Asset = require('../models/Asset');
const logger = require('../utils/logger');

const stakingController = {
  // Get all staking pools
  getPools: async (req, res) => {
    try {
      const { active, page = 1, limit = 20 } = req.query;

      const query = {};
      if (active === 'true') {
        query.isActive = true;
        query.endTime = { $gt: new Date() };
      }

      const skip = (parseInt(page) - 1) * parseInt(limit);

      const [pools, total] = await Promise.all([
        StakingPool.find(query)
          .sort({ apr: -1, createdAt: -1 })
          .skip(skip)
          .limit(parseInt(limit))
          .populate('stakingTokenAsset', 'name symbol images')
          .populate('rewardTokenAsset', 'name symbol images')
          .lean(),
        StakingPool.countDocuments(query)
      ]);

      res.json({
        pools,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } catch (error) {
      logger.error('Get pools error:', error);
      res.status(500).json({ error: 'Failed to fetch pools' });
    }
  },

  // Get single pool
  getPool: async (req, res) => {
    try {
      const { id } = req.params;

      const pool = await StakingPool.findOne({ poolId: parseInt(id) })
        .populate('stakingTokenAsset', 'name symbol images currentPrice')
        .populate('rewardTokenAsset', 'name symbol images currentPrice');

      if (!pool) {
        return res.status(404).json({ error: 'Pool not found' });
      }

      res.json({ pool });
    } catch (error) {
      logger.error('Get pool error:', error);
      res.status(500).json({ error: 'Failed to fetch pool' });
    }
  },

  // Create staking pool (record after on-chain creation)
  createPool: async (req, res) => {
    try {
      const {
        poolId,
        stakingToken,
        rewardToken,
        rewardRate,
        startTime,
        endTime,
        minStakeAmount,
        lockDuration,
        txHash
      } = req.body;

      const existingPool = await StakingPool.findOne({ poolId });
      if (existingPool) {
        return res.status(400).json({ error: 'Pool already exists' });
      }

      const [stakingAsset, rewardAsset] = await Promise.all([
        Asset.findOne({ tokenAddress: stakingToken.toLowerCase() }),
        Asset.findOne({ tokenAddress: rewardToken.toLowerCase() })
      ]);

      const pool = new StakingPool({
        poolId,
        stakingToken: stakingToken.toLowerCase(),
        stakingTokenAsset: stakingAsset?._id,
        rewardToken: rewardToken.toLowerCase(),
        rewardTokenAsset: rewardAsset?._id,
        rewardRate,
        startTime: new Date(startTime * 1000),
        endTime: new Date(endTime * 1000),
        minStakeAmount,
        lockDuration,
        isActive: true
      });

      await pool.save();

      res.status(201).json({ success: true, pool });
    } catch (error) {
      logger.error('Create pool error:', error);
      res.status(500).json({ error: 'Failed to create pool' });
    }
  },

  // Record stake
  recordStake: async (req, res) => {
    try {
      const { id } = req.params;
      const { amount, txHash } = req.body;

      const pool = await StakingPool.findOne({ poolId: parseInt(id) });

      if (!pool) {
        return res.status(404).json({ error: 'Pool not found' });
      }

      pool.totalStaked = (BigInt(pool.totalStaked) + BigInt(amount)).toString();
      pool.participants += 1;
      await pool.save();

      await Transaction.create({
        txHash,
        type: 'stake',
        from: req.walletAddress,
        tokenAddress: pool.stakingToken,
        amount,
        data: { poolId: pool.poolId }
      });

      res.json({ success: true, pool });
    } catch (error) {
      logger.error('Record stake error:', error);
      res.status(500).json({ error: 'Failed to record stake' });
    }
  },

  // Record unstake
  recordUnstake: async (req, res) => {
    try {
      const { id } = req.params;
      const { amount, txHash } = req.body;

      const pool = await StakingPool.findOne({ poolId: parseInt(id) });

      if (!pool) {
        return res.status(404).json({ error: 'Pool not found' });
      }

      pool.totalStaked = (BigInt(pool.totalStaked) - BigInt(amount)).toString();
      await pool.save();

      await Transaction.create({
        txHash,
        type: 'unstake',
        from: req.walletAddress,
        tokenAddress: pool.stakingToken,
        amount,
        data: { poolId: pool.poolId }
      });

      res.json({ success: true, pool });
    } catch (error) {
      logger.error('Record unstake error:', error);
      res.status(500).json({ error: 'Failed to record unstake' });
    }
  },

  // Record rewards claim
  recordRewardsClaim: async (req, res) => {
    try {
      const { id } = req.params;
      const { amount, txHash } = req.body;

      const pool = await StakingPool.findOne({ poolId: parseInt(id) });

      if (!pool) {
        return res.status(404).json({ error: 'Pool not found' });
      }

      await Transaction.create({
        txHash,
        type: 'rewards_claimed',
        from: req.walletAddress,
        tokenAddress: pool.rewardToken,
        amount,
        data: { poolId: pool.poolId }
      });

      res.json({ success: true });
    } catch (error) {
      logger.error('Record rewards claim error:', error);
      res.status(500).json({ error: 'Failed to record claim' });
    }
  },

  // Get user staking positions
  getUserPositions: async (req, res) => {
    try {
      const { address } = req.params;

      const stakeTxs = await Transaction.find({
        from: address.toLowerCase(),
        type: { $in: ['stake', 'unstake'] }
      })
        .sort({ createdAt: -1 })
        .lean();

      // Group by pool
      const positionsByPool = {};
      for (const tx of stakeTxs) {
        const poolId = tx.data?.poolId;
        if (!positionsByPool[poolId]) {
          positionsByPool[poolId] = { staked: BigInt(0), poolId };
        }
        if (tx.type === 'stake') {
          positionsByPool[poolId].staked += BigInt(tx.amount);
        } else {
          positionsByPool[poolId].staked -= BigInt(tx.amount);
        }
      }

      const positions = Object.values(positionsByPool)
        .filter(p => p.staked > 0)
        .map(p => ({ ...p, staked: p.staked.toString() }));

      // Fetch pool details
      const poolIds = positions.map(p => p.poolId);
      const pools = await StakingPool.find({ poolId: { $in: poolIds } })
        .populate('stakingTokenAsset', 'name symbol')
        .populate('rewardTokenAsset', 'name symbol')
        .lean();

      const poolsMap = {};
      pools.forEach(p => poolsMap[p.poolId] = p);

      const enrichedPositions = positions.map(p => ({
        ...p,
        pool: poolsMap[p.poolId]
      }));

      res.json({ positions: enrichedPositions });
    } catch (error) {
      logger.error('Get user positions error:', error);
      res.status(500).json({ error: 'Failed to fetch positions' });
    }
  },

  // Get staking stats
  getStats: async (req, res) => {
    try {
      const stats = await StakingPool.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            totalPools: { $sum: 1 },
            totalStaked: { $sum: { $toDouble: '$totalStaked' } },
            totalParticipants: { $sum: '$participants' },
            avgApr: { $avg: '$apr' }
          }
        }
      ]);

      res.json({
        totalPools: stats[0]?.totalPools || 0,
        totalStaked: stats[0]?.totalStaked || 0,
        totalParticipants: stats[0]?.totalParticipants || 0,
        avgApr: stats[0]?.avgApr || 0
      });
    } catch (error) {
      logger.error('Get staking stats error:', error);
      res.status(500).json({ error: 'Failed to fetch stats' });
    }
  }
};

module.exports = stakingController;
