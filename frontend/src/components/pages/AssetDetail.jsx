import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Tab } from '@headlessui/react';
import toast from 'react-hot-toast';
import {
  ArrowLeftIcon,
  HeartIcon,
  ShareIcon,
  DocumentDuplicateIcon,
  MapPinIcon,
  CalendarIcon,
  UserGroupIcon,
  ChartBarIcon,
  ShieldCheckIcon,
  ArrowTrendingUpIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import { HeartIcon as HeartSolidIcon } from '@heroicons/react/24/solid';
import { useWallet } from '../../context/WalletContext';
import { assetAPI, marketplaceAPI } from '../../services/api';
import { getTokenContract, getMarketplaceContract, formatEther, parseEther, CONTRACT_ADDRESSES } from '../../services/contracts';
import Loading from '../common/Loading';
import Modal from '../common/Modal';

export default function AssetDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { account, signer, provider } = useWallet();
  const [asset, setAsset] = useState(null);
  const [onChainData, setOnChainData] = useState(null);
  const [orders, setOrders] = useState({ sellOrders: [], buyOrders: [] });
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [userBalance, setUserBalance] = useState('0');
  const [pendingYield, setPendingYield] = useState('0');
  const [assetStatus, setAssetStatus] = useState(null); // 0=Pending, 1=Active, 2=Paused, 3=Redeemed
  const [isCreator, setIsCreator] = useState(false);
  const [activating, setActivating] = useState(false);

  // Modals
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [sellModalOpen, setSellModalOpen] = useState(false);
  const [buyAmount, setBuyAmount] = useState('');
  const [sellAmount, setSellAmount] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchAssetData();
  }, [id, provider]);

  useEffect(() => {
    if (account && asset?.tokenAddress && provider) {
      fetchUserData();
    }
  }, [account, asset, provider]);

  const fetchAssetData = async () => {
    setLoading(true);
    try {
      const assetRes = await assetAPI.getById(id);
      setAsset(assetRes.data.asset);
      setOnChainData(assetRes.data.onChainData);

      // Fetch on-chain status for all users (not just connected wallet)
      if (provider && assetRes.data.asset?.tokenAddress) {
        try {
          const tokenContract = getTokenContract(assetRes.data.asset.tokenAddress, provider);
          const details = await tokenContract.getAssetDetails();
          setAssetStatus(Number(details.status));

          // Check creator status if wallet connected
          if (account) {
            const creatorAddress = details.creator.toLowerCase();
            const isAssetCreator = account.toLowerCase() === creatorAddress;

            let hasAdminRole = false;
            try {
              const adminRole = await tokenContract.ADMIN_ROLE();
              hasAdminRole = await tokenContract.hasRole(adminRole, account);
            } catch (e) {
              // Ignore if hasRole fails
            }

            setIsCreator(isAssetCreator || hasAdminRole);
          }
        } catch (e) {
          console.warn('Failed to fetch on-chain asset status:', e);
        }
      }

      // Fetch orders from blockchain
      if (provider && assetRes.data.asset?.tokenAddress) {
        try {
          const marketplaceContract = getMarketplaceContract(provider);
          const tokenAddress = assetRes.data.asset.tokenAddress.toLowerCase();
          console.log('Fetching orders for token:', tokenAddress);

          // Get total order count and fetch all orders to filter by token
          const orderCount = await marketplaceContract.orderCount();
          console.log('Total orders in marketplace:', orderCount.toString());

          const allOrders = [];
          for (let i = 0; i < Number(orderCount); i++) {
            try {
              const order = await marketplaceContract.getOrder(i);
              const orderStatus = Number(order.status);
              const orderToken = order.token.toLowerCase();
              const expiresAt = Number(order.expiresAt) * 1000;

              console.log(`Order ${i}: token=${orderToken}, status=${orderStatus}, expires=${new Date(expiresAt).toISOString()}`);

              // Check if order is for this token and is active
              if (orderToken === tokenAddress &&
                  orderStatus === 0 && // 0 = Active
                  Date.now() < expiresAt) {
                allOrders.push(order);
                console.log(`Order ${i} matches!`);
              }
            } catch (e) {
              console.warn(`Failed to get order ${i}:`, e.message);
            }
          }
          console.log('Active orders for this token:', allOrders.length);

          // Separate into sell and buy orders
          const sellOrders = allOrders
            .filter(o => Number(o.orderType) === 0) // 0 = Sell
            .map(o => ({
              orderId: o.orderId.toString(),
              seller: o.seller,
              token: o.token,
              amount: (BigInt(o.amount) - BigInt(o.filledAmount)).toString(), // Remaining amount
              pricePerToken: o.pricePerToken.toString(),
              filledAmount: o.filledAmount.toString(),
              orderType: 'Sell',
              status: 'Active',
              createdAt: new Date(Number(o.createdAt) * 1000).toISOString(),
              expiresAt: new Date(Number(o.expiresAt) * 1000).toISOString(),
            }));

          const buyOrders = allOrders
            .filter(o => Number(o.orderType) === 1) // 1 = Buy
            .map(o => ({
              orderId: o.orderId.toString(),
              seller: o.seller,
              token: o.token,
              amount: (BigInt(o.amount) - BigInt(o.filledAmount)).toString(),
              pricePerToken: o.pricePerToken.toString(),
              filledAmount: o.filledAmount.toString(),
              orderType: 'Buy',
              status: 'Active',
              createdAt: new Date(Number(o.createdAt) * 1000).toISOString(),
              expiresAt: new Date(Number(o.expiresAt) * 1000).toISOString(),
            }));

          console.log('Sell orders:', sellOrders.length, 'Buy orders:', buyOrders.length);
          setOrders({ sellOrders, buyOrders });
        } catch (err) {
          console.warn('Failed to fetch orders from blockchain:', err);
          setOrders({ sellOrders: [], buyOrders: [] });
        }
      }
    } catch (error) {
      console.error('Failed to fetch asset:', error);
      toast.error('Failed to load asset');
    } finally {
      setLoading(false);
    }
  };

  const fetchUserData = async () => {
    try {
      const tokenContract = getTokenContract(asset.tokenAddress, provider);
      const balance = await tokenContract.balanceOf(account);
      const pending = await tokenContract.pendingYield(account);
      setUserBalance(formatEther(balance));
      setPendingYield(formatEther(pending));
    } catch (error) {
      console.error('Failed to fetch user data:', error);
    }
  };

  const handleLike = async () => {
    if (!asset?._id) {
      toast.error('Cannot like: Asset ID not available');
      return;
    }
    try {
      const response = await assetAPI.like(asset._id);
      if (response.data?.success) {
        setLiked(!liked);
        setAsset({ ...asset, likes: response.data.likes || asset.likes + (liked ? -1 : 1) });
        toast.success(liked ? 'Like removed' : 'Asset liked!');
      }
    } catch (error) {
      console.error('Like error:', error.response?.data || error.message);
      toast.error(error.response?.data?.error || 'Failed to like asset');
    }
  };

  const copyAddress = () => {
    navigator.clipboard.writeText(asset.tokenAddress);
    toast.success('Address copied!');
  };

  const handleClaimYield = async () => {
    if (!signer) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const tokenContract = getTokenContract(asset.tokenAddress, signer);
      const tx = await tokenContract.claimYield();
      toast.loading('Claiming yield...');
      await tx.wait();
      toast.dismiss();
      toast.success('Yield claimed successfully!');
      fetchUserData();
    } catch (error) {
      toast.dismiss();
      toast.error(error.message || 'Failed to claim yield');
    }
  };

  const handleActivateAsset = async () => {
    if (!signer) {
      toast.error('Please connect your wallet');
      return;
    }

    setActivating(true);
    try {
      const tokenContract = getTokenContract(asset.tokenAddress, signer);

      // Update status to Active (1)
      const tx = await tokenContract.updateAssetStatus(1);
      toast.loading('Activating asset...');
      await tx.wait();

      // Update local state
      setAssetStatus(1);

      // Sync to backend
      try {
        await assetAPI.update(asset._id, { status: 'Active' });
      } catch (e) {
        console.warn('Backend sync failed:', e);
      }

      toast.dismiss();
      toast.success('Asset activated successfully! It will now appear in the marketplace.');

      // Refresh data
      fetchAssetData();
    } catch (error) {
      toast.dismiss();
      console.error('Activation error:', error);
      toast.error(error.reason || error.message || 'Failed to activate asset');
    } finally {
      setActivating(false);
    }
  };

  const getStatusLabel = (status) => {
    const labels = ['Pending', 'Active', 'Paused', 'Redeemed'];
    return labels[status] || 'Unknown';
  };

  const getStatusColor = (status) => {
    const colors = ['text-yellow-400', 'text-green-400', 'text-orange-400', 'text-gray-400'];
    return colors[status] || 'text-gray-400';
  };

  // Handle creating a sell order
  const handleCreateSellOrder = async () => {
    if (!signer) {
      toast.error('Please connect your wallet');
      return;
    }

    if (!sellAmount || !sellPrice) {
      toast.error('Please enter amount and price');
      return;
    }

    if (parseFloat(sellAmount) > parseFloat(userBalance)) {
      toast.error('Insufficient balance');
      return;
    }

    setProcessing(true);
    try {
      const tokenContract = getTokenContract(asset.tokenAddress, signer);
      const marketplaceContract = getMarketplaceContract(signer);

      const amountWei = parseEther(sellAmount);
      const priceWei = parseEther(sellPrice);
      const duration = 7 * 24 * 60 * 60; // 7 days

      // Step 1: Approve marketplace to spend tokens
      toast.loading('Approving tokens...');
      const approveTx = await tokenContract.approve(CONTRACT_ADDRESSES.MARKETPLACE, amountWei);
      await approveTx.wait();

      // Step 2: Create sell order
      toast.dismiss();
      toast.loading('Creating sell order...');
      const tx = await marketplaceContract.createSellOrder(
        asset.tokenAddress,
        amountWei,
        priceWei,
        duration
      );
      await tx.wait();

      toast.dismiss();
      toast.success('Sell order created successfully!');

      // Reset and refresh
      setSellAmount('');
      setSellPrice('');
      setSellModalOpen(false);
      fetchAssetData();
      fetchUserData();
    } catch (error) {
      toast.dismiss();
      console.error('Sell order error:', error);
      toast.error(error.reason || error.message || 'Failed to create sell order');
    } finally {
      setProcessing(false);
    }
  };

  // Handle buying from a sell order
  const handleBuyOrder = async (order) => {
    if (!signer) {
      toast.error('Please connect your wallet');
      return;
    }

    if (!buyAmount) {
      toast.error('Please enter amount to buy');
      return;
    }

    setProcessing(true);
    try {
      const marketplaceContract = getMarketplaceContract(signer);
      const amountWei = parseEther(buyAmount);

      // Calculate total cost
      const pricePerToken = BigInt(order.pricePerToken);
      const amount = BigInt(amountWei);
      const totalCost = (amount * pricePerToken) / BigInt(10 ** 18);

      toast.loading('Processing purchase...');
      const tx = await marketplaceContract.fillSellOrder(order.orderId, amountWei, {
        value: totalCost
      });
      await tx.wait();

      toast.dismiss();
      toast.success('Purchase successful!');

      // Reset and refresh
      setBuyAmount('');
      setSelectedOrder(null);
      setBuyModalOpen(false);
      fetchAssetData();
      fetchUserData();
    } catch (error) {
      toast.dismiss();
      console.error('Buy order error:', error);
      toast.error(error.reason || error.message || 'Failed to buy tokens');
    } finally {
      setProcessing(false);
    }
  };

  // Open buy modal with selected order
  const openBuyModal = (order = null) => {
    setSelectedOrder(order);
    setBuyAmount('');
    setBuyModalOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loading size="lg" text="Loading asset..." />
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <p className="text-dark-400 text-lg mb-4">Asset not found</p>
        <Link to="/marketplace" className="btn-primary">
          Back to Marketplace
        </Link>
      </div>
    );
  }

  const formatValue = (value) => {
    const num = parseFloat(value) / 1e18;
    if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
    if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
    if (num >= 1e3) return `$${(num / 1e3).toFixed(2)}K`;
    return `$${num.toFixed(2)}`;
  };

  return (
    <div className="min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Button */}
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center text-dark-400 hover:text-white mb-6"
        >
          <ArrowLeftIcon className="w-5 h-5 mr-2" />
          Back
        </button>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column - Images & Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Main Image */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative rounded-2xl overflow-hidden"
            >
              {asset.images?.[0]?.url ? (
                <img
                  src={asset.images[0].url}
                  alt={asset.name}
                  className="w-full aspect-video object-cover"
                />
              ) : (
                <div className="w-full aspect-video bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
                  <span className="text-white/50 text-2xl font-bold">{asset.symbol}</span>
                </div>
              )}

              {/* Actions */}
              <div className="absolute top-4 right-4 flex gap-2">
                <button
                  onClick={handleLike}
                  className="p-3 rounded-xl bg-dark-900/80 backdrop-blur-sm hover:bg-dark-800 transition-colors"
                >
                  {liked ? (
                    <HeartSolidIcon className="w-6 h-6 text-red-500" />
                  ) : (
                    <HeartIcon className="w-6 h-6 text-white" />
                  )}
                </button>
                <button className="p-3 rounded-xl bg-dark-900/80 backdrop-blur-sm hover:bg-dark-800 transition-colors">
                  <ShareIcon className="w-6 h-6 text-white" />
                </button>
              </div>

              {/* Badges */}
              <div className="absolute bottom-4 left-4 flex gap-2">
                <span className="badge bg-primary-500 text-white">{asset.assetType}</span>
                {asset.isVerified && (
                  <span className="badge-success flex items-center gap-1">
                    <ShieldCheckIcon className="w-4 h-4" />
                    Verified
                  </span>
                )}
              </div>
            </motion.div>

            {/* Tabs */}
            <Tab.Group>
              <Tab.List className="flex space-x-1 bg-dark-900 p-1 rounded-xl">
                {['Overview', 'Details', 'Documents', 'Activity'].map((tab) => (
                  <Tab
                    key={tab}
                    className={({ selected }) =>
                      `w-full py-3 text-sm font-medium rounded-lg transition-colors ${
                        selected
                          ? 'bg-dark-800 text-white'
                          : 'text-dark-400 hover:text-white hover:bg-dark-800/50'
                      }`
                    }
                  >
                    {tab}
                  </Tab>
                ))}
              </Tab.List>
              <Tab.Panels className="mt-6">
                {/* Overview */}
                <Tab.Panel className="space-y-6">
                  <div className="card">
                    <h3 className="text-lg font-semibold mb-4">Description</h3>
                    <p className="text-dark-400 whitespace-pre-wrap">
                      {asset.description || 'No description available'}
                    </p>
                  </div>

                  {asset.location?.address && (
                    <div className="card">
                      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                        <MapPinIcon className="w-5 h-5 text-primary-400" />
                        Location
                      </h3>
                      <p className="text-dark-400">
                        {asset.location.address}
                        {asset.location.city && `, ${asset.location.city}`}
                        {asset.location.state && `, ${asset.location.state}`}
                        {asset.location.country && `, ${asset.location.country}`}
                      </p>
                    </div>
                  )}
                </Tab.Panel>

                {/* Details */}
                <Tab.Panel>
                  <div className="card">
                    <h3 className="text-lg font-semibold mb-4">Asset Details</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {asset.details?.propertyType && (
                        <div>
                          <p className="text-dark-500 text-sm">Property Type</p>
                          <p className="text-white font-medium">{asset.details.propertyType}</p>
                        </div>
                      )}
                      {asset.details?.squareFeet && (
                        <div>
                          <p className="text-dark-500 text-sm">Square Feet</p>
                          <p className="text-white font-medium">{asset.details.squareFeet.toLocaleString()}</p>
                        </div>
                      )}
                      {asset.details?.bedrooms && (
                        <div>
                          <p className="text-dark-500 text-sm">Bedrooms</p>
                          <p className="text-white font-medium">{asset.details.bedrooms}</p>
                        </div>
                      )}
                      {asset.details?.bathrooms && (
                        <div>
                          <p className="text-dark-500 text-sm">Bathrooms</p>
                          <p className="text-white font-medium">{asset.details.bathrooms}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </Tab.Panel>

                {/* Documents */}
                <Tab.Panel>
                  <div className="card">
                    <h3 className="text-lg font-semibold mb-4">Documents</h3>
                    {asset.documents?.length > 0 ? (
                      <div className="space-y-3">
                        {asset.documents.map((doc, i) => (
                          <a
                            key={i}
                            href={doc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between p-4 bg-dark-800 rounded-xl hover:bg-dark-700 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <DocumentDuplicateIcon className="w-6 h-6 text-primary-400" />
                              <span>{doc.name}</span>
                            </div>
                            <span className="badge bg-dark-700">{doc.type}</span>
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="text-dark-400">No documents available</p>
                    )}
                  </div>
                </Tab.Panel>

                {/* Activity */}
                <Tab.Panel>
                  <div className="card">
                    <h3 className="text-lg font-semibold mb-4">Recent Activity</h3>
                    <p className="text-dark-400">Activity feed coming soon...</p>
                  </div>
                </Tab.Panel>
              </Tab.Panels>
            </Tab.Group>
          </div>

          {/* Right Column - Purchase & Stats */}
          <div className="space-y-6">
            {/* Title & Price */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="card"
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-2xl font-bold mb-1">{asset.name}</h1>
                  <p className="text-dark-400">{asset.symbol}</p>
                </div>
                <div className="text-right">
                  {assetStatus !== null && (
                    <span className={`text-sm font-medium ${getStatusColor(assetStatus)}`}>
                      {getStatusLabel(assetStatus)}
                    </span>
                  )}
                  <p className="text-sm text-dark-500">{asset.likes} likes</p>
                </div>
              </div>

              {/* Pending Asset Alert */}
              {assetStatus === 0 && isCreator && (
                <div className="mb-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                  <div className="flex items-start gap-3">
                    <ExclamationTriangleIcon className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-yellow-400 font-medium text-sm">Asset Pending Activation</p>
                      <p className="text-dark-400 text-xs mt-1">
                        This asset is not yet visible in the marketplace. Activate it to make it tradeable.
                      </p>
                      <button
                        onClick={handleActivateAsset}
                        disabled={activating}
                        className="mt-3 px-4 py-2 bg-yellow-500 hover:bg-yellow-600 text-black font-medium rounded-lg text-sm transition-colors disabled:opacity-50"
                      >
                        {activating ? 'Activating...' : 'Activate Asset'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <button
                onClick={copyAddress}
                className="flex items-center gap-2 text-sm text-dark-400 hover:text-white mb-6 max-w-full overflow-hidden"
              >
                <span className="truncate max-w-[200px] sm:max-w-[280px]">{asset.tokenAddress}</span>
                <DocumentDuplicateIcon className="w-4 h-4 flex-shrink-0" />
              </button>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="p-4 bg-dark-800 rounded-xl">
                  <p className="text-dark-500 text-sm mb-1">Total Value</p>
                  <p className="text-xl font-bold">{formatValue(asset.totalValue)}</p>
                </div>
                <div className="p-4 bg-dark-800 rounded-xl">
                  <p className="text-dark-500 text-sm mb-1">APY</p>
                  <p className="text-xl font-bold text-green-400">
                    {asset.yieldRate > 0 ? `${(asset.yieldRate / 100).toFixed(2)}%` : 'N/A'}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => openBuyModal()}
                  className="btn-primary w-full"
                  disabled={assetStatus !== 1}
                >
                  {assetStatus !== 1 ? 'Asset Not Active' : 'Buy Tokens'}
                </button>
                {account && parseFloat(userBalance) > 0 && (
                  <button
                    onClick={() => setSellModalOpen(true)}
                    className="btn-secondary w-full"
                  >
                    Sell Tokens
                  </button>
                )}
              </div>
            </motion.div>

            {/* User Holdings */}
            {account && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="card"
              >
                <h3 className="text-lg font-semibold mb-4">Your Holdings</h3>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-dark-400">Balance</span>
                    <span className="font-medium">{parseFloat(userBalance).toFixed(4)} {asset.symbol}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-dark-400">Pending Yield</span>
                    <span className="font-medium text-green-400">{parseFloat(pendingYield).toFixed(6)} ETH</span>
                  </div>
                  {parseFloat(pendingYield) > 0 && (
                    <button onClick={handleClaimYield} className="btn-primary w-full">
                      Claim Yield
                    </button>
                  )}
                </div>
              </motion.div>
            )}

            {/* Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="card"
            >
              <h3 className="text-lg font-semibold mb-4">Statistics</h3>
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-dark-400 flex items-center gap-2">
                    <UserGroupIcon className="w-5 h-5" />
                    Holders
                  </span>
                  <span className="font-medium">{asset.tradingStats?.holders || 1}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-dark-400 flex items-center gap-2">
                    <ChartBarIcon className="w-5 h-5" />
                    24h Volume
                  </span>
                  <span className="font-medium">{formatValue(asset.tradingStats?.volume24h || '0')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-dark-400 flex items-center gap-2">
                    <CalendarIcon className="w-5 h-5" />
                    Created
                  </span>
                  <span className="font-medium">
                    {new Date(asset.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </motion.div>

            {/* Order Book Preview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="card"
            >
              <h3 className="text-lg font-semibold mb-4">Order Book</h3>
              <div className="space-y-4">
                <div>
                  <p className="text-dark-500 text-sm mb-2">Sell Orders</p>
                  {orders.sellOrders.length > 0 ? (
                    <div className="space-y-2">
                      {orders.sellOrders.slice(0, 3).map((order) => (
                        <div key={order.orderId} className="flex justify-between text-sm">
                          <span className="text-red-400">{formatEther(order.pricePerToken)} ETH</span>
                          <span className="text-dark-400">{formatEther(order.amount)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-dark-500 text-sm">No sell orders</p>
                  )}
                </div>
                <div>
                  <p className="text-dark-500 text-sm mb-2">Buy Orders</p>
                  {orders.buyOrders.length > 0 ? (
                    <div className="space-y-2">
                      {orders.buyOrders.slice(0, 3).map((order) => (
                        <div key={order.orderId} className="flex justify-between text-sm">
                          <span className="text-green-400">{formatEther(order.pricePerToken)} ETH</span>
                          <span className="text-dark-400">{formatEther(order.amount)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-dark-500 text-sm">No buy orders</p>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Buy Modal */}
      <Modal isOpen={buyModalOpen} onClose={() => setBuyModalOpen(false)} title="Buy Tokens">
        <div className="space-y-4">
          {orders.sellOrders.length > 0 ? (
            <>
              <div>
                <label className="label">Select Sell Order</label>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {orders.sellOrders.map((order) => (
                    <button
                      key={order.orderId}
                      onClick={() => setSelectedOrder(order)}
                      className={`w-full p-3 rounded-lg text-left transition-colors ${
                        selectedOrder?.orderId === order.orderId
                          ? 'bg-primary-500/20 border border-primary-500'
                          : 'bg-dark-800 hover:bg-dark-700'
                      }`}
                    >
                      <div className="flex justify-between">
                        <span className="text-sm">Price: {formatEther(order.pricePerToken)} ETH</span>
                        <span className="text-sm text-dark-400">Available: {formatEther(order.amount)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              {selectedOrder && (
                <>
                  <div>
                    <label className="label">Amount to Buy</label>
                    <input
                      type="number"
                      value={buyAmount}
                      onChange={(e) => setBuyAmount(e.target.value)}
                      placeholder="Enter amount"
                      className="input"
                      max={formatEther(selectedOrder.amount)}
                    />
                    <p className="text-xs text-dark-500 mt-1">
                      Max: {formatEther(selectedOrder.amount)} tokens
                    </p>
                  </div>
                  {buyAmount && (
                    <div className="p-3 bg-dark-800 rounded-lg">
                      <p className="text-sm text-dark-400">Total Cost:</p>
                      <p className="text-lg font-bold">
                        {(parseFloat(buyAmount) * parseFloat(formatEther(selectedOrder.pricePerToken))).toFixed(6)} ETH
                      </p>
                    </div>
                  )}
                  <button
                    onClick={() => handleBuyOrder(selectedOrder)}
                    disabled={processing || !buyAmount}
                    className="btn-primary w-full disabled:opacity-50"
                  >
                    {processing ? 'Processing...' : 'Buy Now'}
                  </button>
                </>
              )}
            </>
          ) : (
            <div className="text-center py-8">
              <p className="text-dark-400">No sell orders available</p>
              <p className="text-sm text-dark-500 mt-2">
                Check back later or create a buy order
              </p>
            </div>
          )}
        </div>
      </Modal>

      {/* Sell Modal */}
      <Modal isOpen={sellModalOpen} onClose={() => setSellModalOpen(false)} title="Create Sell Order">
        <div className="space-y-4">
          <div>
            <label className="label">Amount to Sell</label>
            <input
              type="number"
              value={sellAmount}
              onChange={(e) => setSellAmount(e.target.value)}
              placeholder="Enter amount"
              className="input"
              max={userBalance}
            />
            <p className="text-sm text-dark-500 mt-1">Balance: {parseFloat(userBalance).toFixed(4)} {asset?.symbol}</p>
          </div>
          <div>
            <label className="label">Price per Token (ETH)</label>
            <input
              type="number"
              value={sellPrice}
              onChange={(e) => setSellPrice(e.target.value)}
              placeholder="Enter price"
              className="input"
              step="0.001"
            />
          </div>
          {sellAmount && sellPrice && (
            <div className="p-3 bg-dark-800 rounded-lg">
              <p className="text-sm text-dark-400">You will receive:</p>
              <p className="text-lg font-bold">
                {(parseFloat(sellAmount) * parseFloat(sellPrice)).toFixed(6)} ETH
              </p>
              <p className="text-xs text-dark-500 mt-1">Order expires in 7 days</p>
            </div>
          )}
          <button
            onClick={handleCreateSellOrder}
            disabled={processing || !sellAmount || !sellPrice}
            className="btn-primary w-full disabled:opacity-50"
          >
            {processing ? 'Processing...' : 'Create Sell Order'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
