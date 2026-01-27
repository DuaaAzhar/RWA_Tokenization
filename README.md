<p align="center">
  <img src="https://img.shields.io/badge/🏛️-RWA%20Hub-blue?style=for-the-badge" alt="RWA Hub">
</p>

<h1 align="center">RWA Hub - Real World Asset Tokenization Platform</h1>

<p align="center">
  <strong>A full-stack decentralized platform for tokenizing, trading, and staking real-world assets on the blockchain</strong>
</p>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#-tech-stack">Tech Stack</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-smart-contracts">Smart Contracts</a> •
  <a href="#-api-documentation">API Docs</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Solidity-0.8.22-363636?logo=solidity&logoColor=white" alt="Solidity">
  <img src="https://img.shields.io/badge/React-18.2-61DAFB?logo=react&logoColor=white" alt="React">
  <img src="https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/MongoDB-6.0-47A248?logo=mongodb&logoColor=white" alt="MongoDB">
  <img src="https://img.shields.io/badge/Hardhat-2.19-FFF100?logo=hardhat&logoColor=black" alt="Hardhat">
  <img src="https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind">
  <img src="https://img.shields.io/badge/License-MIT-green" alt="License">
</p>

<p align="center">
  <img src="https://img.shields.io/github/stars/yourusername/RealWordAssetsTokenization?style=social" alt="Stars">
  <img src="https://img.shields.io/github/forks/yourusername/RealWordAssetsTokenization?style=social" alt="Forks">
</p>

---

## 📋 Overview

**RWA Hub** is a comprehensive decentralized finance (DeFi) platform that enables the tokenization of real-world assets such as real estate, commodities, bonds, and art. The platform provides a complete ecosystem for creating, trading, staking, and governing tokenized assets.

### 🎯 Key Highlights

| Feature | Description |
|---------|-------------|
| 🏠 **Asset Tokenization** | Convert real-world assets into ERC-20 tokens with built-in compliance |
| 💱 **Decentralized Marketplace** | Peer-to-peer trading with order book functionality |
| 💰 **Staking Rewards** | Earn yield by staking your RWA tokens (5-15% APR) |
| 🗳️ **DAO Governance** | Community-driven decision making |
| ✅ **KYC Integration** | Built-in compliance layer for regulatory requirements |
| 🌓 **Dark/Light Mode** | Seamless theme switching with smooth animations |

---

## ✨ Features

### For Asset Creators
- ✅ Create tokenized representations of real-world assets
- ✅ Set custom yield rates for token holders
- ✅ Manage asset metadata and documentation
- ✅ Track asset performance and holder analytics

### For Investors
- ✅ Browse and discover investment opportunities
- ✅ Trade tokens on the decentralized marketplace
- ✅ Earn passive income through staking pools
- ✅ Participate in governance decisions

### Platform Features
- ✅ **Dark/Light Mode** - Seamless theme switching
- ✅ **Responsive Design** - Optimized for all devices
- ✅ **Real-time Updates** - Live price and transaction data
- ✅ **Wallet Integration** - MetaMask support
- ✅ **Gas Optimized** - Efficient smart contracts
- ✅ **Animations** - Smooth Framer Motion transitions

---

## 🛠️ Tech Stack

### Blockchain Layer
| Technology | Purpose | Version |
|------------|---------|---------|
| ![Solidity](https://img.shields.io/badge/-Solidity-363636?logo=solidity&logoColor=white) | Smart Contracts | 0.8.22 |
| ![Hardhat](https://img.shields.io/badge/-Hardhat-FFF100?logo=hardhat&logoColor=black) | Development | 2.19 |
| ![OpenZeppelin](https://img.shields.io/badge/-OpenZeppelin-4E5EE4?logo=openzeppelin&logoColor=white) | Security | 5.0 |
| ![Ethers.js](https://img.shields.io/badge/-Ethers.js-2535A0?logoColor=white) | Web3 | 6.9 |

### Backend
| Technology | Purpose | Version |
|------------|---------|---------|
| ![Node.js](https://img.shields.io/badge/-Node.js-339933?logo=node.js&logoColor=white) | Runtime | 18+ |
| ![Express](https://img.shields.io/badge/-Express-000000?logo=express&logoColor=white) | Framework | 4.18 |
| ![MongoDB](https://img.shields.io/badge/-MongoDB-47A248?logo=mongodb&logoColor=white) | Database | 6.0 |
| ![JWT](https://img.shields.io/badge/-JWT-000000?logo=jsonwebtokens&logoColor=white) | Auth | - |

### Frontend
| Technology | Purpose | Version |
|------------|---------|---------|
| ![React](https://img.shields.io/badge/-React-61DAFB?logo=react&logoColor=black) | UI Framework | 18.2 |
| ![Vite](https://img.shields.io/badge/-Vite-646CFF?logo=vite&logoColor=white) | Build Tool | 5.4 |
| ![Tailwind](https://img.shields.io/badge/-Tailwind-06B6D4?logo=tailwindcss&logoColor=white) | Styling | 3.4 |
| ![Framer Motion](https://img.shields.io/badge/-Framer_Motion-0055FF?logo=framer&logoColor=white) | Animations | 11 |

---

## 🏗️ Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              RWA Hub Platform                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│    ┌──────────────┐     ┌──────────────┐     ┌──────────────┐               │
│    │    React     │     │   Express    │     │   MongoDB    │               │
│    │   Frontend   │◄───►│   Backend    │◄───►│   Database   │               │
│    │  (Port 3000) │     │  (Port 5000) │     │ (Port 27017) │               │
│    └──────────────┘     └──────────────┘     └──────────────┘               │
│           │                    │                                             │
│           │                    │                                             │
│           ▼                    ▼                                             │
│    ┌─────────────────────────────────────────────────────────────────────┐  │
│    │                      Ethereum Blockchain                             │  │
│    │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐   │  │
│    │  │   KYC    │ │   RWA    │ │  Market  │ │ Staking  │ │Governance│   │  │
│    │  │ Registry │ │ Factory  │ │  place   │ │  Pools   │ │   DAO    │   │  │
│    │  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘   │  │
│    └─────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Smart Contract Architecture

```
                            ┌─────────────────┐
                            │  KYC Registry   │
                            │                 │
                            │ • verifyUser()  │
                            │ • revokeUser()  │
                            └────────▲────────┘
                                     │
            ┌────────────────────────┼────────────────────────┐
            │                        │                        │
   ┌────────┴────────┐    ┌─────────┴─────────┐    ┌─────────┴─────────┐
   │   RWA Factory   │    │   RWA Marketplace │    │    RWA Staking    │
   │                 │    │                   │    │                   │
   │ • createAsset() │    │ • createOrder()   │    │ • createPool()    │
   │ • getAssetInfo()│    │ • fillOrder()     │    │ • stake()         │
   │                 │    │ • cancelOrder()   │    │ • unstake()       │
   └────────┬────────┘    └───────────────────┘    │ • claimRewards()  │
            │                                       └───────────────────┘
            │ Creates
            ▼
   ┌─────────────────┐              ┌─────────────────┐
   │    RWA Token    │              │  RWA Governance │
   │                 │              │                 │
   │ • ERC-20 Token  │◄────────────►│ • propose()     │
   │ • Yield Dist.   │  Governance  │ • vote()        │
   │ • Access Ctrl.  │    Token     │ • execute()     │
   └─────────────────┘              └─────────────────┘
```

### Data Flow Diagram

```
┌──────────┐       ┌──────────┐       ┌──────────┐       ┌──────────┐
│   User   │       │ Frontend │       │ Backend  │       │Blockchain│
└────┬─────┘       └────┬─────┘       └────┬─────┘       └────┬─────┘
     │                  │                  │                  │
     │ 1. Connect Wallet│                  │                  │
     ├─────────────────►│                  │                  │
     │                  │ 2. Get Nonce     │                  │
     │                  ├─────────────────►│                  │
     │                  │ 3. Nonce         │                  │
     │                  │◄─────────────────┤                  │
     │ 4. Sign Message  │                  │                  │
     │◄─────────────────┤                  │                  │
     │ 5. Signature     │                  │                  │
     ├─────────────────►│                  │                  │
     │                  │ 6. Verify        │                  │
     │                  ├─────────────────►│                  │
     │                  │ 7. JWT Token     │                  │
     │                  │◄─────────────────┤                  │
     │                  │                  │                  │
     │ 8. Create Asset  │                  │                  │
     ├─────────────────►│                  │                  │
     │                  │ 9. Send Tx       │                  │
     │                  ├──────────────────┼─────────────────►│
     │                  │                  │ 10. Confirm      │
     │                  │◄─────────────────┼──────────────────┤
     │                  │ 11. Save to DB   │                  │
     │                  ├─────────────────►│                  │
     │ 12. Success      │                  │                  │
     │◄─────────────────┤                  │                  │
     │                  │                  │                  │
```

---

## 📁 Project Structure

```
RealWordAssetsTokenization/
├── 📂 blockchain/                    # Smart Contracts
│   ├── 📂 contracts/
│   │   ├── 📄 KYCRegistry.sol       # KYC/AML compliance
│   │   ├── 📄 RWAFactory.sol        # Asset factory
│   │   ├── 📄 RWAToken.sol          # ERC-20 token with yield
│   │   ├── 📄 RWAMarketplace.sol    # Trading platform
│   │   ├── 📄 RWAStaking.sol        # Staking pools
│   │   └── 📄 RWAGovernance.sol     # DAO governance
│   ├── 📂 scripts/
│   │   ├── 📄 deploy.js             # Deployment script
│   │   └── 📄 setup-realistic-staking.js
│   ├── 📂 test/
│   │   └── 📄 RWA.test.js           # Comprehensive tests
│   └── 📄 hardhat.config.js
│
├── 📂 backend/                       # Node.js API
│   ├── 📂 src/
│   │   ├── 📂 config/               # Configuration
│   │   ├── 📂 controllers/          # Business logic
│   │   ├── 📂 middleware/           # Auth, validation
│   │   ├── 📂 models/               # Mongoose schemas
│   │   ├── 📂 routes/               # API endpoints
│   │   └── 📄 server.js             # Entry point
│   └── 📄 package.json
│
├── 📂 frontend/                      # React Application
│   ├── 📂 src/
│   │   ├── 📂 components/
│   │   │   ├── 📂 common/           # Reusable (Modal, Loading, etc.)
│   │   │   ├── 📂 layout/           # Navbar, Footer
│   │   │   └── 📂 pages/            # Page components
│   │   ├── 📂 context/              # WalletContext, ThemeContext
│   │   ├── 📂 services/             # API & contract services
│   │   └── 📄 App.jsx
│   ├── 📄 tailwind.config.js
│   └── 📄 package.json
│
├── 📄 start.sh                       # Start all services
└── 📄 README.md
```

---

## 🚀 Getting Started

### Prerequisites

| Requirement | Version |
|-------------|---------|
| Node.js | >= 18.0.0 |
| MongoDB | >= 6.0 |
| MetaMask | Latest |
| Git | Latest |

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/RealWordAssetsTokenization.git
cd RealWordAssetsTokenization

# 2. Install dependencies
cd blockchain && npm install
cd ../backend && npm install
cd ../frontend && npm install

# 3. Set up environment variables
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 4. Start MongoDB
mongod --dbpath /path/to/data

# 5. Deploy contracts (in blockchain folder)
npx hardhat node                    # Terminal 1
npx hardhat run scripts/deploy.js --network localhost   # Terminal 2
npx hardhat run scripts/setup-realistic-staking.js --network localhost

# 6. Sync staking pools
cd ../backend && node scripts/sync-staking-pools.js

# 7. Start the application
./start.sh   # Or start each service manually
```

### Access the Application

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000 |
| Hardhat Node | http://localhost:8545 |

---

## 📜 Smart Contracts

### Deployed Contracts (Localhost)

| Contract | Address | Description |
|----------|---------|-------------|
| KYC Registry | `0x5FbDB2315678afecb367f032d93F642f64180aa3` | User verification |
| RWA Factory | `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512` | Asset creation |
| RWA Marketplace | `0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0` | Trading |
| RWA Staking | `0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9` | Staking pools |
| Governance Token | `0xCafac3dD18aC6c6e92c921884f9E4176737C052c` | RWAGT token |
| RWA Governance | `0x5FC8d32690cc91D4c39d9d3abcBD16989F875707` | DAO voting |

### Security Features

| Feature | Implementation |
|---------|----------------|
| 🔒 ReentrancyGuard | Protection against reentrancy attacks |
| 🔑 AccessControl | Role-based permissions (Admin, Manager) |
| ⏸️ Pausable | Emergency stop functionality |
| 💱 SafeERC20 | Safe token transfer operations |
| ✅ Input Validation | Comprehensive parameter checks |

### Staking Pools

| Pool | APR | Lock Period | Min Stake |
|------|-----|-------------|-----------|
| Pool 3 | ~5% | 7 days | 100 RWAGT |
| Pool 4 | ~10% | 14 days | 500 RWAGT |
| Pool 5 | ~15% | 30 days | 1,000 RWAGT |

---

## 📡 API Documentation

### Authentication

```http
Authorization: Bearer <JWT_TOKEN>
```

### Endpoints

#### 🔐 Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/auth/nonce/:address` | Get signing nonce |
| POST | `/api/auth/login` | Wallet login |
| GET | `/api/auth/profile` | Get profile |

#### 🏠 Assets
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/assets` | List all assets |
| GET | `/api/assets/:id` | Get asset details |
| POST | `/api/assets` | Create asset |
| GET | `/api/assets/stats` | Platform stats |

#### 💱 Marketplace
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/marketplace/orders` | List orders |
| POST | `/api/marketplace/orders` | Create order |
| DELETE | `/api/marketplace/orders/:id` | Cancel order |

#### 💰 Staking
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/staking/pools` | List pools |
| GET | `/api/staking/stats` | Staking stats |
| POST | `/api/staking/pools/:id/stake` | Record stake |

#### 🗳️ Governance
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/governance/proposals` | List proposals |
| POST | `/api/governance/proposals` | Create proposal |
| POST | `/api/governance/proposals/:id/vote` | Cast vote |

---

## 🧪 Testing

```bash
# Smart contract tests
cd blockchain && npx hardhat test

# Backend tests
cd backend && npm test

# Frontend build test
cd frontend && npm run build
```

---

## 🚢 Deployment

### Testnet (Sepolia)

```bash
# Update hardhat.config.js with RPC URL and private key
cd blockchain
npx hardhat run scripts/deploy.js --network sepolia
npx hardhat verify --network sepolia <CONTRACT_ADDRESS>
```

### Production Checklist

- [ ] Smart contract audit
- [ ] Environment variables secured
- [ ] HTTPS enabled
- [ ] Rate limiting configured
- [ ] Database backups
- [ ] Monitoring setup (Sentry, LogRocket)
- [ ] Use production RPC (Alchemy, Infura)

---

## 🗺️ Roadmap

- [x] Core smart contracts
- [x] Backend API
- [x] Frontend application
- [x] Staking functionality
- [x] Governance module
- [x] Dark/Light mode
- [x] Error boundaries
- [ ] Multi-wallet support (WalletConnect)
- [ ] Mobile app (React Native)
- [ ] Multi-chain support
- [ ] Advanced analytics
- [ ] AMM integration

---

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- [OpenZeppelin](https://openzeppelin.com/) - Smart contract libraries
- [Hardhat](https://hardhat.org/) - Development environment
- [Tailwind CSS](https://tailwindcss.com/) - Styling framework
- [Framer Motion](https://www.framer.com/motion/) - Animation library

---

<p align="center">
  <strong>Built with ❤️ for the Web3 ecosystem</strong>
</p>

<p align="center">
  <a href="https://github.com/yourusername">
    <img src="https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white" alt="GitHub">
  </a>
  <a href="https://linkedin.com/in/yourusername">
    <img src="https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white" alt="LinkedIn">
  </a>
</p>
