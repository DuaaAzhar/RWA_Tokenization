const User = require('../models/User');
const { generateToken } = require('../middleware/auth');
const logger = require('../utils/logger');

const authController = {
  // Get nonce for wallet signature
  getNonce: async (req, res) => {
    try {
      const { walletAddress } = req.params;
      const normalizedAddress = walletAddress.toLowerCase();

      let user = await User.findOne({ walletAddress: normalizedAddress });

      if (!user) {
        user = new User({ walletAddress: normalizedAddress });
        await user.save();
      }

      const nonce = user.generateNewNonce();
      await user.save();

      res.json({
        nonce,
        message: `Sign this message to verify your wallet ownership.\n\nNonce: ${nonce}\nTimestamp: ${Date.now()}`
      });
    } catch (error) {
      logger.error('Get nonce error:', error);
      res.status(500).json({ error: 'Failed to get nonce' });
    }
  },

  // Login with wallet signature
  login: async (req, res) => {
    try {
      const { walletAddress } = req.body;
      const normalizedAddress = walletAddress.toLowerCase();

      let user = await User.findOne({ walletAddress: normalizedAddress });

      if (!user) {
        user = new User({ walletAddress: normalizedAddress });
      }

      user.lastLogin = new Date();
      user.generateNewNonce();
      await user.save();

      const token = generateToken(normalizedAddress);

      res.json({
        success: true,
        token,
        user: user.toPublicJSON()
      });
    } catch (error) {
      logger.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  },

  // Get current user profile
  getProfile: async (req, res) => {
    try {
      const user = await User.findById(req.user._id)
        .populate('favorites', 'name symbol images currentPrice assetType');

      res.json({ user: user.toPublicJSON(), favorites: user.favorites });
    } catch (error) {
      logger.error('Get profile error:', error);
      res.status(500).json({ error: 'Failed to get profile' });
    }
  },

  // Update user profile
  updateProfile: async (req, res) => {
    try {
      const { username, email, bio, avatar, settings } = req.body;

      const updates = {};
      if (username !== undefined) updates.username = username;
      if (email !== undefined) updates.email = email;
      if (bio !== undefined) updates.bio = bio;
      if (avatar !== undefined) updates.avatar = avatar;
      if (settings !== undefined) updates.settings = { ...req.user.settings, ...settings };

      const user = await User.findByIdAndUpdate(
        req.user._id,
        { $set: updates },
        { new: true, runValidators: true }
      );

      res.json({ success: true, user: user.toPublicJSON() });
    } catch (error) {
      logger.error('Update profile error:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  },

  // Get user by wallet address
  getUserByAddress: async (req, res) => {
    try {
      const { address } = req.params;
      const user = await User.findOne({ walletAddress: address.toLowerCase() });

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({ user: user.toPublicJSON() });
    } catch (error) {
      logger.error('Get user error:', error);
      res.status(500).json({ error: 'Failed to get user' });
    }
  },

  // Add/remove favorite asset
  toggleFavorite: async (req, res) => {
    try {
      const { assetId } = req.params;
      const user = req.user;

      const isFavorite = user.favorites.includes(assetId);

      if (isFavorite) {
        user.favorites = user.favorites.filter(id => id.toString() !== assetId);
      } else {
        user.favorites.push(assetId);
      }

      await user.save();

      res.json({
        success: true,
        isFavorite: !isFavorite,
        favorites: user.favorites
      });
    } catch (error) {
      logger.error('Toggle favorite error:', error);
      res.status(500).json({ error: 'Failed to toggle favorite' });
    }
  }
};

module.exports = authController;
