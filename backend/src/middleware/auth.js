const jwt = require('jsonwebtoken');
const { ethers } = require('ethers');
const User = require('../models/User');
const logger = require('../utils/logger');

const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findOne({
      walletAddress: decoded.walletAddress.toLowerCase(),
      isActive: true
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid token. User not found.' });
    }

    req.user = user;
    req.walletAddress = decoded.walletAddress.toLowerCase();
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired.' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token.' });
    }
    logger.error('Auth middleware error:', error);
    res.status(500).json({ error: 'Authentication failed.' });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const user = await User.findOne({
        walletAddress: decoded.walletAddress.toLowerCase(),
        isActive: true
      });

      if (user) {
        req.user = user;
        req.walletAddress = decoded.walletAddress.toLowerCase();
      }
    }
    next();
  } catch (error) {
    next();
  }
};

const requireKYC = (minLevel = 1) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (req.user.kycStatus !== 'verified') {
      return res.status(403).json({ error: 'KYC verification required.' });
    }

    if (req.user.kycLevel < minLevel) {
      return res.status(403).json({
        error: `KYC level ${minLevel} required. Current level: ${req.user.kycLevel}`
      });
    }

    next();
  };
};

const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions.' });
    }

    next();
  };
};

const verifySignature = async (req, res, next) => {
  try {
    const { walletAddress, signature, message } = req.body;

    if (!walletAddress || !signature || !message) {
      return res.status(400).json({ error: 'Missing required fields.' });
    }

    const recoveredAddress = ethers.verifyMessage(message, signature);

    if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
      return res.status(401).json({ error: 'Invalid signature.' });
    }

    req.verifiedAddress = walletAddress.toLowerCase();
    next();
  } catch (error) {
    logger.error('Signature verification error:', error);
    res.status(401).json({ error: 'Signature verification failed.' });
  }
};

const generateToken = (walletAddress) => {
  return jwt.sign(
    { walletAddress: walletAddress.toLowerCase() },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

module.exports = {
  verifyToken,
  optionalAuth,
  requireKYC,
  requireRole,
  verifySignature,
  generateToken
};
