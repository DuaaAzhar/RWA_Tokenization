import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ChartBarIcon,
  CurrencyDollarIcon,
  ArrowTrendingUpIcon,
  CubeIcon,
  ClockIcon,
  ArrowRightIcon,
  PlusCircleIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  WalletIcon,
  SparklesIcon,
  BanknotesIcon,
} from '@heroicons/react/24/outline';
import { useWallet } from '../../context/WalletContext';
import { assetAPI, marketplaceAPI, stakingAPI } from '../../services/api';
import { getTokenContract, getMarketplaceContract, formatEther } from '../../services/contracts';
import { PerformanceChart, AllocationChart } from '../common/PortfolioChart';
import AnimatedCounter, { CurrencyCounter, IntegerCounter } from '../common/AnimatedCounter';
import Loading from '../common/Loading';

// Enhanced Stats Card with animations
function EnhancedStatsCard({ title, value, icon: Icon, index = 0, gradient = 'from-primary-500 to-accent-500', prefix = '', suffix = '', type = 'number' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className="card group hover:scale-[1.02] transition-transform duration-300"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium dark:text-dark-400 text-gray-500 mb-1">{title}</p>
          <div className="text-2xl font-bold dark:text-white text-gray-900">
            {type === 'currency' ? (
              <CurrencyCounter value={value} />
            ) : type === 'integer' ? (
              <IntegerCounter value={value} />
            ) : (
              <span>{prefix}{value}{suffix}</span>
            )}
          </div>
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-br ${gradient} opacity-80 group-hover:opacity-100 transition-opacity`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </motion.div>
  );
}

// Activity Item Component
function ActivityItem({ activity, index }) {
  const getActivityIcon = (type) => {
    switch (type) {
      case 'stake': return BanknotesIcon;
      case 'claim': return SparklesIcon;
      case 'buy': return ArrowTrendingUpIcon;
      case 'sell': return CurrencyDollarIcon;
      default: return CubeIcon;
    }
  };

  const getActivityColor = (type) => {
    switch (type) {
      case 'stake': return 'from-orange-500 to-amber-500';
      case 'claim': return 'from-green-500 to-emerald-500';
      case 'buy': return 'from-blue-500 to-cyan-500';
      case 'sell': return 'from-red-500 to-pink-500';
      default: return 'from-primary-500 to-accent-500';
    }
  };

  const Icon = getActivityIcon(activity.type);

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className="flex items-center gap-4 py-3"
    >
      <div className={`p-2 rounded-lg bg-gradient-to-br ${getActivityColor(activity.type)}`}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium dark:text-white text-gray-900">{activity.description}</p>
        <p className="text-xs dark:text-dark-500 text-gray-500">{activity.time}</p>
      </div>
      {activity.amount && (
        <p className={`text-sm font-semibold ${
          activity.type === 'sell' ? 'text-red-500' : 'text-green-500'
        }`}>
          {activity.type === 'sell' ? '-' : '+'}{activity.amount}
        </p>
      )}
    </motion.div>
  );
}

export default function Portfolio() {
  const { account, connectWallet, isConnecting, provider, signer } = useWallet();
  const [holdings, setHoldings] = useState([]);
  const [myAssets, setMyAssets] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stakingPositions, setStakingPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [activatingAsset, setActivatingAsset] = useState(null);

  // Sample recent activity
  const [recentActivity] = useState([
    { type: 'stake', description: 'Staked 1,000 RWAGT tokens', time: '2 hours ago', amount: '1,000 RWAGT' },
    { type: 'claim', description: 'Claimed staking rewards', time: '1 day ago', amount: '25.5 RWAGT' },
    { type: 'buy', description: 'Purchased Manhattan Office tokens', time: '3 days ago', amount: '$5,000' },
  ]);

  useEffect(() => {
    if (account) {
      fetchPortfolioData();
    }
  }, [account]);

  const fetchPortfolioData = async () => {
    setLoading(true);
    try {
      const [ordersRes, stakingRes, myAssetsRes] = await Promise.allSettled([
        marketplaceAPI.getUserOrders(account, { limit: 50 }),
        stakingAPI.getUserPositions(account),
        assetAPI.getByCreator(account, { limit: 50 }),
      ]);

      // Fetch orders from blockchain
      if (provider) {
        try {
          const marketplaceContract = getMarketplaceContract(provider);
          const orderIds = await marketplaceContract.getUserOrders(account);

          const userOrdersData = await Promise.all(
            orderIds.map(async (orderId) => {
              const order = await marketplaceContract.getOrder(orderId);
              return {
                orderId: order.orderId.toString(),
                seller: order.seller,
                token: order.token,
                amount: order.amount.toString(),
                pricePerToken: order.pricePerToken.toString(),
                filledAmount: order.filledAmount.toString(),
                orderType: order.orderType === 0 ? 'Sell' : 'Buy',
                status: ['Active', 'Filled', 'Cancelled', 'Expired'][order.status],
                createdAt: new Date(Number(order.createdAt) * 1000).toISOString(),
                expiresAt: new Date(Number(order.expiresAt) * 1000).toISOString(),
              };
            })
          );
          setOrders(userOrdersData);
        } catch (err) {
          console.warn('Failed to fetch orders from blockchain:', err);
          if (ordersRes.status === 'fulfilled') {
            setOrders(ordersRes.value.data.orders || []);
          }
        }
      } else if (ordersRes.status === 'fulfilled') {
        setOrders(ordersRes.value.data.orders || []);
      }

      if (stakingRes.status === 'fulfilled') {
        setStakingPositions(stakingRes.value.data.positions || []);
      }

      if (myAssetsRes.status === 'fulfilled') {
        const assets = myAssetsRes.value.data.assets || [];

        if (provider && assets.length > 0) {
          const assetsWithStatus = await Promise.all(
            assets.map(async (asset) => {
              try {
                const tokenContract = getTokenContract(asset.tokenAddress, provider);
                const details = await tokenContract.getAssetDetails();
                const statusLabels = ['Pending', 'Active', 'Paused', 'Redeemed'];
                return {
                  ...asset,
                  status: statusLabels[Number(details.status)] || asset.status
                };
              } catch (e) {
                console.warn('Failed to fetch on-chain status for', asset.name);
                return asset;
              }
            })
          );
          setMyAssets(assetsWithStatus);
        } else {
          setMyAssets(assets);
        }
      }

      setHoldings([]);
    } catch (error) {
      console.error('Failed to fetch portfolio:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatValue = (value) => {
    const num = parseFloat(value) / 1e18;
    if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
    if (num >= 1e3) return `$${(num / 1e3).toFixed(2)}K`;
    return `$${num.toFixed(2)}`;
  };

  const handleActivateAsset = async (e, asset) => {
    e.preventDefault();
    e.stopPropagation();

    if (!signer) {
      toast.error('Please connect your wallet');
      return;
    }

    setActivatingAsset(asset._id);
    try {
      const tokenContract = getTokenContract(asset.tokenAddress, signer);
      const tx = await tokenContract.updateAssetStatus(1);
      toast.loading('Activating asset...');
      await tx.wait();

      setMyAssets(prev => prev.map(a =>
        a._id === asset._id ? { ...a, status: 'Active' } : a
      ));

      try {
        await assetAPI.update(asset._id, { status: 'Active' });
      } catch (e) {
        console.warn('Backend sync failed:', e);
      }

      toast.dismiss();
      toast.success('Asset activated successfully!');
    } catch (error) {
      toast.dismiss();
      console.error('Activation error:', error);
      toast.error(error.reason || error.message || 'Failed to activate asset');
    } finally {
      setActivatingAsset(null);
    }
  };

  // Calculate portfolio stats
  const totalValue = 12500; // Sample value
  const totalYield = 750;
  const activeOrders = orders.filter(o => o.status === 'Active').length;

  if (!account) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
            className="w-24 h-24 mx-auto mb-6 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center"
          >
            <WalletIcon className="w-12 h-12 text-white" />
          </motion.div>
          <h2 className="text-2xl font-bold mb-4 dark:text-white text-gray-900">Connect Your Wallet</h2>
          <p className="dark:text-dark-400 text-gray-500 mb-6 max-w-sm mx-auto">
            Connect your wallet to view your portfolio, track investments, and manage your assets
          </p>
          <motion.button
            onClick={connectWallet}
            disabled={isConnecting}
            className="btn-primary"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {isConnecting ? 'Connecting...' : 'Connect Wallet'}
          </motion.button>
        </motion.div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loading size="lg" text="Loading portfolio..." />
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'myAssets', label: 'My Assets', count: myAssets.length },
    { id: 'holdings', label: 'Holdings', count: holdings.length },
    { id: 'orders', label: 'Orders', count: orders.length },
    { id: 'staking', label: 'Staking', count: stakingPositions.length },
  ];

  return (
    <div className="min-h-screen py-8 dark:bg-dark-950 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-display font-bold mb-2 dark:text-white text-gray-900">
            Portfolio Dashboard
          </h1>
          <p className="dark:text-dark-400 text-gray-500">
            Track your investments, yields, and asset performance
          </p>
        </motion.div>

        {/* Stats Overview */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <EnhancedStatsCard
            title="Total Portfolio Value"
            value={totalValue}
            icon={CurrencyDollarIcon}
            index={0}
            type="currency"
          />
          <EnhancedStatsCard
            title="Total Yield Earned"
            value={totalYield}
            icon={ArrowTrendingUpIcon}
            index={1}
            gradient="from-green-500 to-emerald-500"
            type="currency"
          />
          <EnhancedStatsCard
            title="Assets Created"
            value={myAssets.length}
            icon={PlusCircleIcon}
            index={2}
            gradient="from-blue-500 to-cyan-500"
            type="integer"
          />
          <EnhancedStatsCard
            title="Active Orders"
            value={activeOrders}
            icon={ClockIcon}
            index={3}
            gradient="from-purple-500 to-violet-500"
            type="integer"
          />
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b dark:border-dark-800 border-gray-200 overflow-x-auto scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-3 font-medium transition-colors relative whitespace-nowrap ${
                activeTab === tab.id
                  ? 'dark:text-white text-gray-900'
                  : 'dark:text-dark-400 text-gray-500 dark:hover:text-white hover:text-gray-900'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className="ml-2 px-2 py-0.5 text-xs dark:bg-dark-700 bg-gray-200 rounded-full">
                  {tab.count}
                </span>
              )}
              {activeTab === tab.id && (
                <motion.div
                  layoutId="activePortfolioTab"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500"
                />
              )}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div
              key="overview"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <PerformanceChart />
                </div>
                <div>
                  <AllocationChart holdings={holdings} />
                </div>
              </div>

              {/* Recent Activity */}
              <div className="card">
                <h3 className="text-lg font-semibold mb-4 dark:text-white text-gray-900">Recent Activity</h3>
                <div className="divide-y dark:divide-dark-800 divide-gray-200">
                  {recentActivity.map((activity, index) => (
                    <ActivityItem key={index} activity={activity} index={index} />
                  ))}
                </div>
                {recentActivity.length === 0 && (
                  <p className="text-center py-8 dark:text-dark-400 text-gray-500">
                    No recent activity
                  </p>
                )}
              </div>
            </motion.div>
          )}

          {/* My Assets Tab */}
          {activeTab === 'myAssets' && (
            <motion.div
              key="myAssets"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              {myAssets.length > 0 ? (
                <div className="space-y-4">
                  {myAssets.map((asset, index) => (
                    <motion.div
                      key={asset._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Link
                        to={`/asset/${asset._id}`}
                        className="card flex items-center justify-between hover:scale-[1.01] transition-transform"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center overflow-hidden">
                            {asset.images?.[0]?.url ? (
                              <img
                                src={asset.images[0].url}
                                alt={asset.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <CubeIcon className="w-6 h-6 text-white" />
                            )}
                          </div>
                          <div>
                            <h3 className="font-semibold dark:text-white text-gray-900">{asset.name}</h3>
                            <p className="text-sm dark:text-dark-400 text-gray-500">
                              {asset.symbol} - {asset.assetType}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="font-semibold dark:text-white text-gray-900">{formatValue(asset.totalValue)}</p>
                            <p className="text-sm dark:text-dark-400 text-gray-500">
                              {asset.yieldRate > 0 ? `${(asset.yieldRate / 100).toFixed(2)}% APY` : 'No yield'}
                            </p>
                          </div>
                          {asset.status === 'Pending' ? (
                            <div className="flex items-center gap-2">
                              <span className="flex items-center gap-1 px-3 py-1 bg-yellow-500/20 text-yellow-500 rounded-lg text-sm">
                                <ExclamationTriangleIcon className="w-4 h-4" />
                                Pending
                              </span>
                              <button
                                onClick={(e) => handleActivateAsset(e, asset)}
                                disabled={activatingAsset === asset._id}
                                className="flex items-center gap-1 px-3 py-1 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                              >
                                <CheckCircleIcon className="w-4 h-4" />
                                {activatingAsset === asset._id ? 'Activating...' : 'Activate'}
                              </button>
                            </div>
                          ) : (
                            <span className="px-3 py-1 bg-green-500/20 text-green-500 rounded-lg text-sm">
                              Active
                            </span>
                          )}
                        </div>
                      </Link>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-20 card">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 200 }}
                    className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-primary-500/20 to-accent-500/20 flex items-center justify-center"
                  >
                    <PlusCircleIcon className="w-10 h-10 text-primary-500" />
                  </motion.div>
                  <p className="dark:text-dark-400 text-gray-500 text-lg mb-2">No assets created yet</p>
                  <p className="dark:text-dark-500 text-gray-400 text-sm mb-6">
                    Create and tokenize your first real-world asset
                  </p>
                  <Link to="/create" className="btn-primary inline-flex items-center gap-2">
                    Create Asset
                    <ArrowRightIcon className="w-5 h-5" />
                  </Link>
                </div>
              )}
            </motion.div>
          )}

          {/* Holdings Tab */}
          {activeTab === 'holdings' && (
            <motion.div
              key="holdings"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <div className="text-center py-20 card">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 200 }}
                  className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-primary-500/20 to-accent-500/20 flex items-center justify-center"
                >
                  <CubeIcon className="w-10 h-10 text-primary-500" />
                </motion.div>
                <p className="dark:text-dark-400 text-gray-500 text-lg mb-2">No holdings yet</p>
                <p className="dark:text-dark-500 text-gray-400 text-sm mb-6">
                  Start investing in tokenized real-world assets
                </p>
                <Link to="/marketplace" className="btn-primary inline-flex items-center gap-2">
                  Browse Marketplace
                  <ArrowRightIcon className="w-5 h-5" />
                </Link>
              </div>
            </motion.div>
          )}

          {/* Orders Tab */}
          {activeTab === 'orders' && (
            <motion.div
              key="orders"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              {orders.length > 0 ? (
                <div className="card overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="text-left dark:text-dark-500 text-gray-500 text-sm border-b dark:border-dark-800 border-gray-200">
                        <th className="pb-4 font-medium">Asset</th>
                        <th className="pb-4 font-medium">Type</th>
                        <th className="pb-4 font-medium">Amount</th>
                        <th className="pb-4 font-medium">Price</th>
                        <th className="pb-4 font-medium">Status</th>
                        <th className="pb-4 font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-dark-800 divide-gray-200">
                      {orders.map((order, index) => {
                        const assetInfo = myAssets.find(a => a.tokenAddress?.toLowerCase() === order.token?.toLowerCase());
                        const assetName = assetInfo?.name || order.asset?.name || `${order.token?.slice(0, 6)}...${order.token?.slice(-4)}`;

                        return (
                          <motion.tr
                            key={order.orderId}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: index * 0.05 }}
                            className="text-sm"
                          >
                            <td className="py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg dark:bg-dark-700 bg-gray-200 flex items-center justify-center">
                                  <CubeIcon className="w-4 h-4 dark:text-dark-400 text-gray-500" />
                                </div>
                                <span className="dark:text-white text-gray-900">{assetName}</span>
                              </div>
                            </td>
                            <td className="py-4">
                              <span className={`badge ${
                                order.orderType === 'Buy'
                                  ? 'bg-green-500/20 text-green-500'
                                  : 'bg-red-500/20 text-red-500'
                              }`}>
                                {order.orderType}
                              </span>
                            </td>
                            <td className="py-4 dark:text-white text-gray-900">
                              {parseFloat(formatEther(order.amount)).toFixed(4)} tokens
                            </td>
                            <td className="py-4 dark:text-white text-gray-900">
                              {parseFloat(formatEther(order.pricePerToken)).toFixed(6)} ETH
                            </td>
                            <td className="py-4">
                              <span className={`badge ${
                                order.status === 'Active'
                                  ? 'bg-blue-500/20 text-blue-500'
                                  : order.status === 'Filled'
                                  ? 'bg-green-500/20 text-green-500'
                                  : 'dark:bg-dark-600 bg-gray-200 dark:text-dark-400 text-gray-500'
                              }`}>
                                {order.status}
                              </span>
                            </td>
                            <td className="py-4 dark:text-dark-400 text-gray-500">
                              {new Date(order.createdAt).toLocaleDateString()}
                            </td>
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-20 card">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 200 }}
                    className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-primary-500/20 to-accent-500/20 flex items-center justify-center"
                  >
                    <ClockIcon className="w-10 h-10 text-primary-500" />
                  </motion.div>
                  <p className="dark:text-dark-400 text-gray-500 text-lg mb-2">No orders yet</p>
                  <p className="dark:text-dark-500 text-gray-400 text-sm mb-6">
                    Your buy and sell orders will appear here
                  </p>
                  <Link to="/marketplace" className="btn-primary inline-flex items-center gap-2">
                    Start Trading
                    <ArrowRightIcon className="w-5 h-5" />
                  </Link>
                </div>
              )}
            </motion.div>
          )}

          {/* Staking Tab */}
          {activeTab === 'staking' && (
            <motion.div
              key="staking"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              {stakingPositions.length > 0 ? (
                <div className="grid md:grid-cols-2 gap-6">
                  {stakingPositions.map((position, index) => (
                    <motion.div
                      key={position.poolId}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="card"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center">
                            <ChartBarIcon className="w-6 h-6 text-white" />
                          </div>
                          <div>
                            <h3 className="font-semibold dark:text-white text-gray-900">
                              {position.pool?.stakingTokenAsset?.name || 'Staking Pool'}
                            </h3>
                            <p className="text-sm dark:text-dark-400 text-gray-500">Pool #{position.poolId}</p>
                          </div>
                        </div>
                        <span className="badge-success">Active</span>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-3">
                          <p className="text-xs dark:text-dark-500 text-gray-500">Staked</p>
                          <p className="font-semibold dark:text-white text-gray-900">{formatValue(position.staked)}</p>
                        </div>
                        <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-3">
                          <p className="text-xs dark:text-dark-500 text-gray-500">Rewards</p>
                          <p className="font-semibold text-green-500">View on-chain</p>
                        </div>
                      </div>

                      <Link
                        to="/staking"
                        className="btn-secondary w-full mt-4 text-center"
                      >
                        Manage Stake
                      </Link>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-20 card">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 200 }}
                    className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-orange-500/20 to-red-500/20 flex items-center justify-center"
                  >
                    <ChartBarIcon className="w-10 h-10 text-orange-500" />
                  </motion.div>
                  <p className="dark:text-dark-400 text-gray-500 text-lg mb-2">No staking positions</p>
                  <p className="dark:text-dark-500 text-gray-400 text-sm mb-6">
                    Stake your tokens to earn rewards
                  </p>
                  <Link to="/staking" className="btn-primary inline-flex items-center gap-2">
                    View Staking Pools
                    <ArrowRightIcon className="w-5 h-5" />
                  </Link>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
