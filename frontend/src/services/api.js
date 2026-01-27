import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

export default api;

// Asset API
export const assetAPI = {
  getAll: (params) => api.get('/assets', { params }),
  getById: (id) => api.get(`/assets/${id}`),
  getFeatured: () => api.get('/assets/featured'),
  getTop: (params) => api.get('/assets/top', { params }),
  getStats: () => api.get('/assets/stats'),
  getByCreator: (address, params) => api.get(`/assets/creator/${address}`, { params }),
  create: (data) => api.post('/assets', data),
  update: (id, data) => api.put(`/assets/${id}`, data),
  like: (id) => api.post(`/assets/${id}/like`)
};

// Marketplace API
export const marketplaceAPI = {
  getOrders: (params) => api.get('/marketplace/orders', { params }),
  getOrder: (id) => api.get(`/marketplace/orders/${id}`),
  getOrderBook: (tokenAddress) => api.get(`/marketplace/orderbook/${tokenAddress}`),
  getUserOrders: (address, params) => api.get(`/marketplace/user/${address}/orders`, { params }),
  getStats: () => api.get('/marketplace/stats'),
  createOrder: (data) => api.post('/marketplace/orders', data),
  fillOrder: (id, data) => api.post(`/marketplace/orders/${id}/fill`, data),
  cancelOrder: (id, data) => api.post(`/marketplace/orders/${id}/cancel`, data)
};

// Staking API
export const stakingAPI = {
  getPools: (params) => api.get('/staking/pools', { params }),
  getPool: (id) => api.get(`/staking/pools/${id}`),
  getStats: () => api.get('/staking/stats'),
  getUserPositions: (address) => api.get(`/staking/user/${address}/positions`),
  recordStake: (id, data) => api.post(`/staking/pools/${id}/stake`, data),
  recordUnstake: (id, data) => api.post(`/staking/pools/${id}/unstake`, data),
  recordClaim: (id, data) => api.post(`/staking/pools/${id}/claim`, data)
};

// Governance API
export const governanceAPI = {
  getProposals: (params) => api.get('/governance/proposals', { params }),
  getProposal: (id) => api.get(`/governance/proposals/${id}`),
  getStats: () => api.get('/governance/stats'),
  getUserVotes: (address) => api.get(`/governance/user/${address}/votes`),
  createProposal: (data) => api.post('/governance/proposals', data),
  recordVote: (id, data) => api.post(`/governance/proposals/${id}/vote`, data)
};

// Auth API
export const authAPI = {
  getNonce: (address) => api.get(`/auth/nonce/${address}`),
  login: (data) => api.post('/auth/login', data),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
  toggleFavorite: (assetId) => api.post(`/auth/favorites/${assetId}`)
};
