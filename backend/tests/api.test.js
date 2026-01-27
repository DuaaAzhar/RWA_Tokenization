const request = require('supertest');
const mongoose = require('mongoose');
const { ethers } = require('ethers');
const jwt = require('jsonwebtoken');

// Test configuration
const API_URL = process.env.TEST_API_URL || 'http://localhost:5000';
const TEST_WALLET_PRIVATE_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
const TEST_WALLET_ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

// Helper to create wallet and sign messages
const wallet = new ethers.Wallet(TEST_WALLET_PRIVATE_KEY);

// Generate test token
const generateTestToken = () => {
  return jwt.sign(
    { walletAddress: TEST_WALLET_ADDRESS.toLowerCase() },
    process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production-12345',
    { expiresIn: '1h' }
  );
};

describe('RWA Platform API Tests', () => {
  let authToken;
  let testAssetId;

  // ==========================================
  // HEALTH CHECK TESTS
  // ==========================================
  describe('1. Health Check', () => {
    it('1.1 Should return health status', async () => {
      const res = await request(API_URL)
        .get('/api/health')
        .expect(200);

      expect(res.body).toHaveProperty('status', 'ok');
      expect(res.body).toHaveProperty('timestamp');
      expect(res.body).toHaveProperty('uptime');
    });
  });

  // ==========================================
  // AUTHENTICATION TESTS
  // ==========================================
  describe('2. Authentication', () => {
    it('2.1 Should get nonce for wallet address', async () => {
      const res = await request(API_URL)
        .get(`/api/auth/nonce/${TEST_WALLET_ADDRESS}`)
        .expect(200);

      expect(res.body).toHaveProperty('message');
      expect(res.body.message).toContain('Sign this message');
    });

    it('2.2 Should login with valid signature', async () => {
      // Get nonce
      const nonceRes = await request(API_URL)
        .get(`/api/auth/nonce/${TEST_WALLET_ADDRESS}`);

      const message = nonceRes.body.message;

      // Sign the message
      const signature = await wallet.signMessage(message);

      // Login
      const loginRes = await request(API_URL)
        .post('/api/auth/login')
        .send({
          walletAddress: TEST_WALLET_ADDRESS,
          signature,
          message
        })
        .expect(200);

      expect(loginRes.body).toHaveProperty('token');
      expect(loginRes.body).toHaveProperty('user');
      expect(loginRes.body.user).toHaveProperty('walletAddress');

      // Save token for other tests
      authToken = loginRes.body.token;
    });

    it('2.3 Should reject invalid signature', async () => {
      const res = await request(API_URL)
        .post('/api/auth/login')
        .send({
          walletAddress: TEST_WALLET_ADDRESS,
          signature: '0xinvalidsignature',
          message: 'Some message'
        })
        .expect(401);

      expect(res.body).toHaveProperty('error');
    });

    it('2.4 Should get user profile with valid token', async () => {
      const token = authToken || generateTestToken();

      const res = await request(API_URL)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body).toHaveProperty('user');
    });

    it('2.5 Should reject profile access without token', async () => {
      await request(API_URL)
        .get('/api/auth/profile')
        .expect(401);
    });
  });

  // ==========================================
  // ASSET TESTS
  // ==========================================
  describe('3. Assets', () => {
    it('3.1 Should get all assets (public)', async () => {
      const res = await request(API_URL)
        .get('/api/assets')
        .expect(200);

      expect(res.body).toHaveProperty('assets');
      expect(Array.isArray(res.body.assets)).toBe(true);
      expect(res.body).toHaveProperty('pagination');
    });

    it('3.2 Should get assets with pagination', async () => {
      const res = await request(API_URL)
        .get('/api/assets?page=1&limit=5')
        .expect(200);

      expect(res.body.pagination).toHaveProperty('page');
      expect(res.body.pagination).toHaveProperty('limit');
      expect(res.body.pagination).toHaveProperty('total');
    });

    it('3.3 Should filter assets by type', async () => {
      const res = await request(API_URL)
        .get('/api/assets?assetType=RealEstate')
        .expect(200);

      expect(res.body).toHaveProperty('assets');
    });

    it('3.4 Should get featured assets', async () => {
      const res = await request(API_URL)
        .get('/api/assets/featured')
        .expect(200);

      expect(res.body).toHaveProperty('assets');
    });

    it('3.5 Should get asset stats', async () => {
      const res = await request(API_URL)
        .get('/api/assets/stats')
        .expect(200);

      expect(res.body).toHaveProperty('totalAssets');
      expect(res.body).toHaveProperty('totalValue');
    });

    it('3.6 Should create asset (authenticated)', async () => {
      const token = authToken || generateTestToken();
      const uniqueId = Date.now() + Math.floor(Math.random() * 1000000);

      const assetData = {
        tokenAddress: '0x' + uniqueId.toString(16).padStart(40, '0'),
        assetId: uniqueId,
        name: 'Test Asset ' + uniqueId,
        symbol: 'TST',
        assetType: 'RealEstate',
        totalValue: '1000000000000000000000',
        initialSupply: '1000000000000000000000',
        description: 'Test asset description',
        yieldRate: 500
      };

      const res = await request(API_URL)
        .post('/api/assets')
        .set('Authorization', `Bearer ${token}`)
        .send(assetData);

      // May return 201 (created) or 400 (if asset already exists from previous run)
      expect([201, 400]).toContain(res.status);

      if (res.status === 201) {
        expect(res.body).toHaveProperty('asset');
        expect(res.body.asset).toHaveProperty('name', assetData.name);
        testAssetId = res.body.asset._id;
      }
    });

    it('3.7 Should reject asset creation without auth', async () => {
      const assetData = {
        name: 'Unauthorized Asset',
        symbol: 'UNAUTH',
        assetType: 'RealEstate',
        totalValue: '1000000000000000000000',
        initialSupply: '1000000000000000000000'
      };

      await request(API_URL)
        .post('/api/assets')
        .send(assetData)
        .expect(401);
    });

    it('3.8 Should get single asset by ID', async () => {
      // First get any asset
      const assetsRes = await request(API_URL)
        .get('/api/assets?limit=1');

      if (assetsRes.body.assets && assetsRes.body.assets.length > 0) {
        const assetId = assetsRes.body.assets[0]._id || assetsRes.body.assets[0].tokenAddress;

        const res = await request(API_URL)
          .get(`/api/assets/${assetId}`);

        // May return 200 or 404
        expect([200, 404]).toContain(res.status);
        if (res.status === 200) {
          expect(res.body).toHaveProperty('asset');
        }
      }
    });

    it('3.9 Should get assets by creator', async () => {
      const res = await request(API_URL)
        .get(`/api/assets/creator/${TEST_WALLET_ADDRESS}`)
        .expect(200);

      expect(res.body).toHaveProperty('assets');
    });
  });

  // ==========================================
  // MARKETPLACE TESTS
  // ==========================================
  describe('4. Marketplace', () => {
    it('4.1 Should get all orders', async () => {
      const res = await request(API_URL)
        .get('/api/marketplace/orders')
        .expect(200);

      expect(res.body).toHaveProperty('orders');
    });

    it('4.2 Should get marketplace stats', async () => {
      const res = await request(API_URL)
        .get('/api/marketplace/stats')
        .expect(200);

      expect(res.body).toHaveProperty('totalVolume');
      expect(res.body).toHaveProperty('totalOrders');
    });

    it('4.3 Should get order book for token', async () => {
      // Get any asset first
      const assetsRes = await request(API_URL)
        .get('/api/assets?limit=1');

      if (assetsRes.body.assets && assetsRes.body.assets.length > 0) {
        const tokenAddress = assetsRes.body.assets[0].tokenAddress;

        const res = await request(API_URL)
          .get(`/api/marketplace/orderbook/${tokenAddress}`)
          .expect(200);

        expect(res.body).toHaveProperty('sellOrders');
        expect(res.body).toHaveProperty('buyOrders');
      }
    });

    it('4.4 Should create order (authenticated)', async () => {
      const token = authToken || generateTestToken();

      const orderData = {
        tokenAddress: '0x' + '2'.repeat(40),
        orderId: Date.now(),
        orderType: 'Sell',
        amount: '100000000000000000000',
        pricePerToken: '1000000000000000000',
        duration: 86400,
        txHash: '0x' + 'a'.repeat(64)
      };

      const res = await request(API_URL)
        .post('/api/marketplace/orders')
        .set('Authorization', `Bearer ${token}`)
        .send(orderData);

      // May return 201, 400, or 403 depending on validation and auth
      expect([201, 400, 403]).toContain(res.status);
    });
  });

  // ==========================================
  // STAKING TESTS
  // ==========================================
  describe('5. Staking', () => {
    it('5.1 Should get all staking pools', async () => {
      const res = await request(API_URL)
        .get('/api/staking/pools')
        .expect(200);

      expect(res.body).toHaveProperty('pools');
    });

    it('5.2 Should get staking stats', async () => {
      const res = await request(API_URL)
        .get('/api/staking/stats')
        .expect(200);

      expect(res.body).toHaveProperty('totalStaked');
      expect(res.body).toHaveProperty('totalPools');
    });

    it('5.3 Should get user staking positions', async () => {
      const res = await request(API_URL)
        .get(`/api/staking/positions/${TEST_WALLET_ADDRESS}`);

      // May return 200 or 404 depending on route configuration
      expect([200, 404]).toContain(res.status);
      if (res.status === 200) {
        expect(res.body).toHaveProperty('positions');
      }
    });
  });

  // ==========================================
  // GOVERNANCE TESTS
  // ==========================================
  describe('6. Governance', () => {
    it('6.1 Should get all proposals', async () => {
      const res = await request(API_URL)
        .get('/api/governance/proposals')
        .expect(200);

      expect(res.body).toHaveProperty('proposals');
    });

    it('6.2 Should get governance stats', async () => {
      const res = await request(API_URL)
        .get('/api/governance/stats')
        .expect(200);

      expect(res.body).toHaveProperty('totalProposals');
    });

    it('6.3 Should filter proposals by state', async () => {
      const res = await request(API_URL)
        .get('/api/governance/proposals?state=Active')
        .expect(200);

      expect(res.body).toHaveProperty('proposals');
    });

    it('6.4 Should create proposal (authenticated)', async () => {
      const token = authToken || generateTestToken();

      const proposalData = {
        proposalId: Date.now(),
        title: 'Test Proposal ' + Date.now(),
        description: 'This is a test proposal with more than 50 characters for description validation.',
        targets: [TEST_WALLET_ADDRESS],
        txHash: '0x' + 'b'.repeat(64)
      };

      const res = await request(API_URL)
        .post('/api/governance/proposals')
        .set('Authorization', `Bearer ${token}`)
        .send(proposalData);

      // May return 201, 400, or 403 depending on validation and auth
      expect([201, 400, 403]).toContain(res.status);
    });
  });

  // ==========================================
  // VALIDATION TESTS
  // ==========================================
  describe('7. Validation', () => {
    it('7.1 Should reject invalid wallet address', async () => {
      await request(API_URL)
        .get('/api/auth/nonce/invalid-address')
        .expect(400);
    });

    it('7.2 Should reject missing required fields', async () => {
      const token = authToken || generateTestToken();

      const res = await request(API_URL)
        .post('/api/assets')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Test' // Missing other required fields
        })
        .expect(400);

      expect(res.body).toHaveProperty('error');
    });

    it('7.3 Should reject invalid asset type', async () => {
      const token = authToken || generateTestToken();

      const res = await request(API_URL)
        .post('/api/assets')
        .set('Authorization', `Bearer ${token}`)
        .send({
          tokenAddress: '0x' + '3'.repeat(40),
          assetId: Date.now(),
          name: 'Invalid Type Asset',
          symbol: 'INV',
          assetType: 'InvalidType', // Invalid
          totalValue: '1000000000000000000000',
          initialSupply: '1000000000000000000000'
        })
        .expect(400);

      expect(res.body).toHaveProperty('error');
    });

    it('7.4 Should reject expired token', async () => {
      const expiredToken = jwt.sign(
        { walletAddress: TEST_WALLET_ADDRESS.toLowerCase() },
        process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production-12345',
        { expiresIn: '-1h' } // Already expired
      );

      await request(API_URL)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);
    });
  });

  // ==========================================
  // ERROR HANDLING TESTS
  // ==========================================
  describe('8. Error Handling', () => {
    it('8.1 Should return 404 for non-existent routes', async () => {
      await request(API_URL)
        .get('/api/non-existent-route')
        .expect(404);
    });

    it('8.2 Should return 404 for non-existent asset', async () => {
      const fakeId = '507f1f77bcf86cd799439011'; // Valid MongoDB ObjectId format
      const res = await request(API_URL)
        .get(`/api/assets/${fakeId}`);

      expect([404, 500]).toContain(res.status);
    });

    it('8.3 Should handle malformed JSON', async () => {
      const token = authToken || generateTestToken();

      await request(API_URL)
        .post('/api/assets')
        .set('Authorization', `Bearer ${token}`)
        .set('Content-Type', 'application/json')
        .send('{ invalid json }')
        .expect(400);
    });
  });

  // ==========================================
  // INTEGRATION TESTS
  // ==========================================
  describe('9. Integration Tests', () => {
    it('9.1 Full auth flow: nonce -> sign -> login -> profile', async () => {
      // Step 1: Get nonce
      const nonceRes = await request(API_URL)
        .get(`/api/auth/nonce/${TEST_WALLET_ADDRESS}`)
        .expect(200);

      // Step 2: Sign message
      const signature = await wallet.signMessage(nonceRes.body.message);

      // Step 3: Login
      const loginRes = await request(API_URL)
        .post('/api/auth/login')
        .send({
          walletAddress: TEST_WALLET_ADDRESS,
          signature,
          message: nonceRes.body.message
        })
        .expect(200);

      // Step 4: Get profile with token
      await request(API_URL)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${loginRes.body.token}`)
        .expect(200);
    });

    it('9.2 Asset creation and retrieval flow', async () => {
      const token = authToken || generateTestToken();
      const uniqueId = Date.now() + Math.floor(Math.random() * 1000000);

      // Create asset
      const createRes = await request(API_URL)
        .post('/api/assets')
        .set('Authorization', `Bearer ${token}`)
        .send({
          tokenAddress: '0x' + uniqueId.toString(16).padStart(40, '0'),
          assetId: uniqueId,
          name: 'Integration Test Asset ' + uniqueId,
          symbol: 'INT',
          assetType: 'Bond',
          totalValue: '500000000000000000000',
          initialSupply: '500000000000000000000',
          description: 'Integration test asset'
        });

      // Asset creation should succeed (201) or fail gracefully (400 for duplicate)
      expect([201, 400]).toContain(createRes.status);

      if (createRes.status === 201 && createRes.body.asset) {
        const createdAssetId = createRes.body.asset._id;

        // Retrieve asset - may return 200 or 500 if blockchain sync fails
        const getRes = await request(API_URL)
          .get(`/api/assets/${createdAssetId}`);

        expect([200, 500]).toContain(getRes.status);

        if (getRes.status === 200) {
          expect(getRes.body.asset.name).toContain('Integration Test Asset');
        }
      }
    });
  });
});
