const Order = require('../models/Order');
const Asset = require('../models/Asset');
const Transaction = require('../models/Transaction');
const { getContracts } = require('../config/blockchain');
const logger = require('../utils/logger');

const marketplaceController = {
  // Get all orders
  getOrders: async (req, res) => {
    try {
      const {
        page = 1,
        limit = 20,
        tokenAddress,
        orderType,
        status = 'Active',
        seller,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = req.query;

      const query = {};

      if (tokenAddress) query.tokenAddress = tokenAddress.toLowerCase();
      if (orderType) query.orderType = orderType;
      if (status) query.status = status;
      if (seller) query.seller = seller.toLowerCase();

      // Filter out expired orders
      if (status === 'Active') {
        query.expiresAt = { $gt: new Date() };
      }

      const sortOptions = {};
      sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;

      const skip = (parseInt(page) - 1) * parseInt(limit);

      const [orders, total] = await Promise.all([
        Order.find(query)
          .sort(sortOptions)
          .skip(skip)
          .limit(parseInt(limit))
          .populate('asset', 'name symbol images assetType')
          .lean(),
        Order.countDocuments(query)
      ]);

      res.json({
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } catch (error) {
      logger.error('Get orders error:', error);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  },

  // Get single order
  getOrder: async (req, res) => {
    try {
      const { id } = req.params;

      const order = await Order.findOne({ orderId: parseInt(id) })
        .populate('asset', 'name symbol images assetType currentPrice');

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      res.json({ order });
    } catch (error) {
      logger.error('Get order error:', error);
      res.status(500).json({ error: 'Failed to fetch order' });
    }
  },

  // Record new order (after on-chain creation)
  createOrder: async (req, res) => {
    try {
      const {
        orderId,
        tokenAddress,
        amount,
        pricePerToken,
        orderType,
        duration,
        txHash
      } = req.body;

      const existingOrder = await Order.findOne({ orderId });
      if (existingOrder) {
        return res.status(400).json({ error: 'Order already exists' });
      }

      const asset = await Asset.findOne({ tokenAddress: tokenAddress.toLowerCase() });

      const order = new Order({
        orderId,
        seller: req.walletAddress,
        tokenAddress: tokenAddress.toLowerCase(),
        asset: asset?._id,
        amount,
        pricePerToken,
        orderType,
        status: 'Active',
        expiresAt: new Date(Date.now() + duration * 1000),
        txHash,
        createdOnChain: new Date()
      });

      await order.save();

      // Record transaction
      await Transaction.create({
        txHash,
        type: 'order_created',
        from: req.walletAddress,
        tokenAddress: tokenAddress.toLowerCase(),
        asset: asset?._id,
        amount,
        data: { orderId, orderType, pricePerToken }
      });

      res.status(201).json({ success: true, order });
    } catch (error) {
      logger.error('Create order error:', error);
      res.status(500).json({ error: 'Failed to create order' });
    }
  },

  // Record order fill (after on-chain fill)
  fillOrder: async (req, res) => {
    try {
      const { id } = req.params;
      const { amount, totalPrice, txHash } = req.body;

      const order = await Order.findOne({ orderId: parseInt(id) });

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      order.fills.push({
        buyer: req.walletAddress,
        amount,
        totalPrice,
        txHash,
        filledAt: new Date()
      });

      const newFilledAmount = BigInt(order.filledAmount) + BigInt(amount);
      order.filledAmount = newFilledAmount.toString();

      if (newFilledAmount >= BigInt(order.amount)) {
        order.status = 'Filled';
      }

      await order.save();

      // Update asset trading stats
      if (order.asset) {
        await Asset.findByIdAndUpdate(order.asset, {
          $inc: {
            'tradingStats.volume24h': parseFloat(totalPrice),
            'tradingStats.trades24h': 1
          }
        });
      }

      // Record transaction
      await Transaction.create({
        txHash,
        type: 'order_filled',
        from: req.walletAddress,
        to: order.seller,
        tokenAddress: order.tokenAddress,
        asset: order.asset,
        amount,
        value: totalPrice,
        data: { orderId: order.orderId }
      });

      res.json({ success: true, order });
    } catch (error) {
      logger.error('Fill order error:', error);
      res.status(500).json({ error: 'Failed to fill order' });
    }
  },

  // Record order cancellation
  cancelOrder: async (req, res) => {
    try {
      const { id } = req.params;
      const { txHash } = req.body;

      const order = await Order.findOne({ orderId: parseInt(id) });

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      if (order.seller.toLowerCase() !== req.walletAddress && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized' });
      }

      order.status = 'Cancelled';
      await order.save();

      // Record transaction
      await Transaction.create({
        txHash,
        type: 'order_cancelled',
        from: req.walletAddress,
        tokenAddress: order.tokenAddress,
        asset: order.asset,
        data: { orderId: order.orderId }
      });

      res.json({ success: true, order });
    } catch (error) {
      logger.error('Cancel order error:', error);
      res.status(500).json({ error: 'Failed to cancel order' });
    }
  },

  // Get user's orders
  getUserOrders: async (req, res) => {
    try {
      const { address } = req.params;
      const { status, page = 1, limit = 20 } = req.query;

      const query = { seller: address.toLowerCase() };
      if (status) query.status = status;

      const skip = (parseInt(page) - 1) * parseInt(limit);

      const [orders, total] = await Promise.all([
        Order.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(parseInt(limit))
          .populate('asset', 'name symbol images')
          .lean(),
        Order.countDocuments(query)
      ]);

      res.json({
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } catch (error) {
      logger.error('Get user orders error:', error);
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  },

  // Get order book for a token
  getOrderBook: async (req, res) => {
    try {
      const { tokenAddress } = req.params;
      const { limit = 20 } = req.query;

      const [sellOrders, buyOrders] = await Promise.all([
        Order.find({
          tokenAddress: tokenAddress.toLowerCase(),
          orderType: 'Sell',
          status: 'Active',
          expiresAt: { $gt: new Date() }
        })
          .sort({ pricePerToken: 1 })
          .limit(parseInt(limit))
          .lean(),
        Order.find({
          tokenAddress: tokenAddress.toLowerCase(),
          orderType: 'Buy',
          status: 'Active',
          expiresAt: { $gt: new Date() }
        })
          .sort({ pricePerToken: -1 })
          .limit(parseInt(limit))
          .lean()
      ]);

      res.json({ sellOrders, buyOrders });
    } catch (error) {
      logger.error('Get order book error:', error);
      res.status(500).json({ error: 'Failed to fetch order book' });
    }
  },

  // Get marketplace stats
  getMarketplaceStats: async (req, res) => {
    try {
      const [orderStats, recentTrades] = await Promise.all([
        Order.aggregate([
          { $match: { status: 'Filled' } },
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              totalVolume: { $sum: { $toDouble: '$filledAmount' } }
            }
          }
        ]),
        Order.find({ status: 'Filled' })
          .sort({ updatedAt: -1 })
          .limit(10)
          .populate('asset', 'name symbol')
          .lean()
      ]);

      const activeOrders = await Order.countDocuments({
        status: 'Active',
        expiresAt: { $gt: new Date() }
      });

      res.json({
        totalOrders: orderStats[0]?.totalOrders || 0,
        totalVolume: orderStats[0]?.totalVolume || 0,
        activeOrders,
        recentTrades
      });
    } catch (error) {
      logger.error('Get marketplace stats error:', error);
      res.status(500).json({ error: 'Failed to fetch stats' });
    }
  }
};

module.exports = marketplaceController;
