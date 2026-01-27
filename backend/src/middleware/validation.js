const { body, param, query, validationResult } = require('express-validator');
const { ethers } = require('ethers');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array().map(err => ({
        field: err.path,
        message: err.msg
      }))
    });
  }
  next();
};

const isValidAddress = (value) => {
  try {
    // ethers.isAddress returns false for invalid checksums in mixed-case addresses
    // Normalize to lowercase first to accept both checksummed and non-checksummed
    if (typeof value !== 'string') return false;
    const normalized = value.toLowerCase();
    return ethers.isAddress(normalized);
  } catch {
    return false;
  }
};

const validators = {
  // Auth validators
  login: [
    body('walletAddress')
      .custom(isValidAddress)
      .withMessage('Invalid wallet address'),
    body('signature')
      .isString()
      .notEmpty()
      .withMessage('Signature is required'),
    body('message')
      .isString()
      .notEmpty()
      .withMessage('Message is required'),
    handleValidationErrors
  ],

  // Asset validators
  createAsset: [
    body('name')
      .isString()
      .trim()
      .isLength({ min: 1, max: 100 })
      .withMessage('Name must be 1-100 characters'),
    body('symbol')
      .isString()
      .trim()
      .isLength({ min: 1, max: 10 })
      .withMessage('Symbol must be 1-10 characters'),
    body('assetType')
      .isIn(['RealEstate', 'Commodity', 'Bond', 'PrivateCredit', 'Equity', 'Other'])
      .withMessage('Invalid asset type'),
    body('totalValue')
      .isString()
      .notEmpty()
      .withMessage('Total value is required'),
    body('initialSupply')
      .isString()
      .notEmpty()
      .withMessage('Initial supply is required'),
    body('description')
      .optional()
      .isString()
      .isLength({ max: 5000 }),
    body('yieldRate')
      .optional()
      .isInt({ min: 0, max: 10000 })
      .withMessage('Yield rate must be 0-10000 basis points'),
    handleValidationErrors
  ],

  // Order validators
  createOrder: [
    body('tokenAddress')
      .custom(isValidAddress)
      .withMessage('Invalid token address'),
    body('amount')
      .isString()
      .notEmpty()
      .withMessage('Amount is required'),
    body('pricePerToken')
      .isString()
      .notEmpty()
      .withMessage('Price per token is required'),
    body('orderType')
      .isIn(['Sell', 'Buy'])
      .withMessage('Order type must be Sell or Buy'),
    body('duration')
      .isInt({ min: 3600, max: 2592000 })
      .withMessage('Duration must be 1 hour to 30 days in seconds'),
    handleValidationErrors
  ],

  // Proposal validators
  createProposal: [
    body('title')
      .isString()
      .trim()
      .isLength({ min: 10, max: 200 })
      .withMessage('Title must be 10-200 characters'),
    body('description')
      .isString()
      .trim()
      .isLength({ min: 50, max: 10000 })
      .withMessage('Description must be 50-10000 characters'),
    body('targets')
      .isArray({ min: 1 })
      .withMessage('At least one target required'),
    body('targets.*')
      .custom(isValidAddress)
      .withMessage('Invalid target address'),
    handleValidationErrors
  ],

  // Query validators
  pagination: [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be 1-100'),
    handleValidationErrors
  ],

  // Param validators
  addressParam: [
    param('address')
      .custom(isValidAddress)
      .withMessage('Invalid address'),
    handleValidationErrors
  ],

  walletAddressParam: [
    param('walletAddress')
      .custom(isValidAddress)
      .withMessage('Invalid wallet address'),
    handleValidationErrors
  ],

  idParam: [
    param('id')
      .isMongoId()
      .withMessage('Invalid ID'),
    handleValidationErrors
  ]
};

module.exports = validators;
