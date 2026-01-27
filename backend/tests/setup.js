// Jest setup file
require('dotenv').config();

// Increase timeout for API tests
jest.setTimeout(30000);

// Global test setup
beforeAll(async () => {
  console.log('\n🚀 Starting API Tests...\n');
  console.log('API URL:', process.env.TEST_API_URL || 'http://localhost:5000');
});

afterAll(async () => {
  console.log('\n✅ API Tests Complete!\n');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
