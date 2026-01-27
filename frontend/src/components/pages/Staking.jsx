import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { ethers } from 'ethers';
import {
  FireIcon,
  ClockIcon,
  CurrencyDollarIcon,
  LockClosedIcon,
  ArrowTrendingUpIcon,
} from '@heroicons/react/24/outline';
import { useWallet } from '../../context/WalletContext';
import { stakingAPI } from '../../services/api';
import { getStakingContract, getTokenContract, getERC20Contract, parseEther, formatEther, CONTRACT_ADDRESSES } from '../../services/contracts';
import StatsCard from '../common/StatsCard';
import Loading from '../common/Loading';
import Modal from '../common/Modal';

export default function Staking() {
  const { account, signer, provider } = useWallet();
  const [pools, setPools] = useState([]);
  const [userPositions, setUserPositions] = useState([]);
  const [pendingRewards, setPendingRewards] = useState({});
  const [userTokenBalance, setUserTokenBalance] = useState('0');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedPool, setSelectedPool] = useState(null);
  const [stakeModalOpen, setStakeModalOpen] = useState(false);
  const [unstakeModalOpen, setUnstakeModalOpen] = useState(false);
  const [stakeAmount, setStakeAmount] = useState('');

  // Fetch pending rewards from blockchain
  const fetchPendingRewards = useCallback(async (positions) => {
    if (!provider || !account || positions.length === 0) return;

    try {
      const stakingContract = getStakingContract(provider);
      if (!stakingContract) return;

      const rewards = {};
      for (const position of positions) {
        try {
          const pending = await stakingContract.getPendingRewards(position.poolId, account);
          rewards[position.poolId] = formatEther(pending);
        } catch (err) {
          console.error(`Failed to get rewards for pool ${position.poolId}:`, err);
          rewards[position.poolId] = '0';
        }
      }
      setPendingRewards(rewards);
    } catch (error) {
      console.error('Failed to fetch pending rewards:', error);
    }
  }, [provider, account]);

  // Fetch user token balance
  const fetchUserBalance = useCallback(async (tokenAddress) => {
    if (!provider || !account || !tokenAddress) return;

    try {
      const tokenContract = getERC20Contract(tokenAddress, provider);
      const balance = await tokenContract.balanceOf(account);
      setUserTokenBalance(formatEther(balance));
    } catch (error) {
      console.error('Failed to fetch user balance:', error);
    }
  }, [provider, account]);

  useEffect(() => {
    fetchData();
  }, [account]);

  // Fetch pending rewards when positions change
  useEffect(() => {
    if (userPositions.length > 0) {
      fetchPendingRewards(userPositions);
      // Refresh rewards every 30 seconds
      const interval = setInterval(() => fetchPendingRewards(userPositions), 30000);
      return () => clearInterval(interval);
    }
  }, [userPositions, fetchPendingRewards]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [poolsRes, statsRes] = await Promise.all([
        stakingAPI.getPools({ active: 'true' }),
        stakingAPI.getStats(),
      ]);
      setPools(poolsRes.data.pools || []);
      setStats(statsRes.data);

      if (account) {
        const positionsRes = await stakingAPI.getUserPositions(account);
        const positions = positionsRes.data.positions || [];
        setUserPositions(positions);
        if (positions.length > 0) {
          fetchPendingRewards(positions);
        }
      }
    } catch (error) {
      console.error('Failed to fetch staking data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStake = async () => {
    if (!signer || !selectedPool || !stakeAmount) {
      toast.error('Please fill in all fields');
      return;
    }

    try {
      const stakingContract = getStakingContract(signer);
      const tokenContract = getTokenContract(selectedPool.stakingToken, signer);

      // Approve tokens
      const amount = parseEther(stakeAmount);
      const approveTx = await tokenContract.approve(await stakingContract.getAddress(), amount);
      toast.loading('Approving tokens...');
      await approveTx.wait();
      toast.dismiss();

      // Stake
      const stakeTx = await stakingContract.stake(selectedPool.poolId, amount);
      toast.loading('Staking...');
      const receipt = await stakeTx.wait();
      toast.dismiss();

      // Record in backend
      await stakingAPI.recordStake(selectedPool.poolId, {
        amount: amount.toString(),
        txHash: receipt.hash,
      });

      toast.success('Staked successfully!');
      setStakeModalOpen(false);
      setStakeAmount('');
      fetchData();
    } catch (error) {
      toast.dismiss();
      console.error('Stake error:', error);
      toast.error(error.message || 'Failed to stake');
    }
  };

  const handleUnstake = async () => {
    if (!signer || !selectedPool || !stakeAmount) {
      toast.error('Please fill in all fields');
      return;
    }

    try {
      const stakingContract = getStakingContract(signer);
      const amount = parseEther(stakeAmount);

      const unstakeTx = await stakingContract.unstake(selectedPool.poolId, amount);
      toast.loading('Unstaking...');
      const receipt = await unstakeTx.wait();
      toast.dismiss();

      await stakingAPI.recordUnstake(selectedPool.poolId, {
        amount: amount.toString(),
        txHash: receipt.hash,
      });

      toast.success('Unstaked successfully!');
      setUnstakeModalOpen(false);
      setStakeAmount('');
      fetchData();
    } catch (error) {
      toast.dismiss();
      console.error('Unstake error:', error);
      toast.error(error.message || 'Failed to unstake');
    }
  };

  const handleClaimRewards = async (poolId) => {
    if (!signer) {
      toast.error('Please connect your wallet');
      return;
    }

    try {
      const stakingContract = getStakingContract(signer);
      const tx = await stakingContract.claimRewards(poolId);
      toast.loading('Claiming rewards...');
      const receipt = await tx.wait();
      toast.dismiss();

      await stakingAPI.recordClaim(poolId, { txHash: receipt.hash });

      toast.success('Rewards claimed!');
      fetchData();
    } catch (error) {
      toast.dismiss();
      console.error('Claim error:', error);
      toast.error(error.message || 'Failed to claim rewards');
    }
  };

  const formatDuration = (seconds) => {
    const days = Math.floor(seconds / 86400);
    if (days > 0) return `${days} days`;
    const hours = Math.floor(seconds / 3600);
    if (hours > 0) return `${hours} hours`;
    return `${Math.floor(seconds / 60)} minutes`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loading size="lg" text="Loading staking pools..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-display font-bold mb-2 dark:text-white text-gray-900">Staking</h1>
          <p className="dark:text-dark-400 text-gray-600">Earn rewards by staking your RWA tokens</p>
        </motion.div>

        {/* Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatsCard
            title="Total Staked"
            value={`$${(stats?.totalStaked / 1e18 || 0).toLocaleString()}`}
            icon={CurrencyDollarIcon}
            index={0}
          />
          <StatsCard
            title="Active Pools"
            value={stats?.totalPools || 0}
            icon={FireIcon}
            index={1}
            gradient="from-orange-500 to-red-500"
          />
          <StatsCard
            title="Avg APR"
            value={`${stats?.avgApr?.toFixed(2) || 0}%`}
            icon={ArrowTrendingUpIcon}
            index={2}
            gradient="from-green-500 to-emerald-500"
          />
          <StatsCard
            title="Total Stakers"
            value={stats?.totalParticipants || 0}
            icon={LockClosedIcon}
            index={3}
            gradient="from-purple-500 to-violet-500"
          />
        </div>

        {/* User Positions */}
        {account && userPositions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <h2 className="text-xl font-semibold mb-4 dark:text-white text-gray-900">Your Positions</h2>
            <div className="grid md:grid-cols-2 gap-6">
              {userPositions.map((position) => (
                <div key={position.poolId} className="card">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
                        <FireIcon className="w-6 h-6 text-white" />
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

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-3">
                      <p className="text-xs dark:text-dark-500 text-gray-500">Staked</p>
                      <p className="font-semibold dark:text-white text-gray-900">{formatEther(position.staked)} tokens</p>
                    </div>
                    <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-3">
                      <p className="text-xs dark:text-dark-500 text-gray-500">Pending Rewards</p>
                      <p className="font-semibold text-green-500">
                        {pendingRewards[position.poolId] !== undefined
                          ? `${parseFloat(pendingRewards[position.poolId]).toFixed(4)} tokens`
                          : 'Loading...'}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => handleClaimRewards(position.poolId)}
                      className="btn-primary flex-1 text-sm py-2"
                    >
                      Claim Rewards
                    </button>
                    <button
                      onClick={() => {
                        setSelectedPool(position.pool);
                        setUnstakeModalOpen(true);
                      }}
                      className="btn-secondary flex-1 text-sm py-2"
                    >
                      Unstake
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Available Pools */}
        <div>
          <h2 className="text-xl font-semibold mb-4 dark:text-white text-gray-900">Available Pools</h2>
          {pools.length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pools.map((pool, index) => (
                <motion.div
                  key={pool.poolId}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="card-hover"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
                        <FireIcon className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h3 className="font-semibold dark:text-white text-gray-900">
                          {pool.stakingTokenAsset?.name || `Pool #${pool.poolId}`}
                        </h3>
                        <p className="text-sm dark:text-dark-400 text-gray-500">
                          {pool.stakingTokenAsset?.symbol || 'STAKE'}
                        </p>
                      </div>
                    </div>
                    {pool.isActive ? (
                      <span className="badge-success">Active</span>
                    ) : (
                      <span className="badge-error">Inactive</span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-3">
                      <p className="text-xs dark:text-dark-500 text-gray-500 flex items-center gap-1">
                        <ArrowTrendingUpIcon className="w-3 h-3" />
                        APR
                      </p>
                      <p className="font-semibold text-green-500">{pool.apr || 'Variable'}%</p>
                    </div>
                    <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-3">
                      <p className="text-xs dark:text-dark-500 text-gray-500 flex items-center gap-1">
                        <LockClosedIcon className="w-3 h-3" />
                        Lock Period
                      </p>
                      <p className="font-semibold dark:text-white text-gray-900">{formatDuration(pool.lockDuration)}</p>
                    </div>
                    <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-3">
                      <p className="text-xs dark:text-dark-500 text-gray-500">Total Staked</p>
                      <p className="font-semibold dark:text-white text-gray-900">{formatEther(pool.totalStaked)}</p>
                    </div>
                    <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-3">
                      <p className="text-xs dark:text-dark-500 text-gray-500">Min Stake</p>
                      <p className="font-semibold dark:text-white text-gray-900">{formatEther(pool.minStakeAmount)}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm dark:text-dark-500 text-gray-500 mb-4">
                    <span className="flex items-center gap-1">
                      <ClockIcon className="w-4 h-4" />
                      Ends: {new Date(pool.endTime).toLocaleDateString()}
                    </span>
                    <span>{pool.participants || 0} stakers</span>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedPool(pool);
                      setStakeModalOpen(true);
                      fetchUserBalance(pool.stakingToken);
                    }}
                    disabled={!pool.isActive}
                    className="btn-primary w-full"
                  >
                    Stake Now
                  </button>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 card">
              <FireIcon className="w-16 h-16 mx-auto dark:text-dark-600 text-gray-400 mb-4" />
              <p className="dark:text-dark-400 text-gray-600 text-lg">No staking pools available</p>
              <p className="dark:text-dark-500 text-gray-500 text-sm mt-2">Check back later for new opportunities</p>
            </div>
          )}
        </div>
      </div>

      {/* Stake Modal */}
      <Modal isOpen={stakeModalOpen} onClose={() => { setStakeModalOpen(false); setStakeAmount(''); }} title="Stake Tokens">
        <div className="space-y-4">
          <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-4">
            <p className="text-sm dark:text-dark-400 text-gray-500 mb-2">Pool Details</p>
            <p className="font-semibold dark:text-white text-gray-900">{selectedPool?.stakingTokenAsset?.name || 'Staking Pool'}</p>
            <div className="flex justify-between text-sm mt-2">
              <span className="dark:text-dark-400 text-gray-500">APR</span>
              <span className="text-green-500">{selectedPool?.apr?.toLocaleString() || 'Variable'}%</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="dark:text-dark-400 text-gray-500">Lock Period</span>
              <span className="dark:text-white text-gray-900">{selectedPool ? formatDuration(selectedPool.lockDuration) : '-'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="dark:text-dark-400 text-gray-500">Min Stake</span>
              <span className="dark:text-white text-gray-900">{selectedPool ? formatEther(selectedPool.minStakeAmount) : '-'} tokens</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="label mb-0">Amount to Stake</label>
              <span className="text-xs dark:text-dark-400 text-gray-500">
                Balance: {parseFloat(userTokenBalance).toFixed(2)} {selectedPool?.stakingTokenAsset?.symbol || 'tokens'}
              </span>
            </div>
            <div className="relative">
              <input
                type="number"
                value={stakeAmount}
                onChange={(e) => setStakeAmount(e.target.value)}
                placeholder="Enter amount"
                className="input pr-16"
              />
              <button
                onClick={() => setStakeAmount(userTokenBalance)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-primary-400 hover:text-primary-300"
              >
                MAX
              </button>
            </div>
          </div>

          {!account && (
            <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-xl p-3">
              <p className="text-yellow-400 text-sm">Please connect your wallet to stake</p>
            </div>
          )}

          <button
            onClick={handleStake}
            disabled={!account || !stakeAmount || parseFloat(stakeAmount) <= 0}
            className="btn-primary w-full"
          >
            {!account ? 'Connect Wallet' : 'Stake'}
          </button>
        </div>
      </Modal>

      {/* Unstake Modal */}
      <Modal isOpen={unstakeModalOpen} onClose={() => setUnstakeModalOpen(false)} title="Unstake Tokens">
        <div className="space-y-4">
          <div>
            <label className="label">Amount to Unstake</label>
            <input
              type="number"
              value={stakeAmount}
              onChange={(e) => setStakeAmount(e.target.value)}
              placeholder="Enter amount"
              className="input"
            />
          </div>

          <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-xl p-4">
            <p className="text-yellow-400 text-sm">
              Note: You can only unstake after the lock period ends. Early unstaking may result in penalties.
            </p>
          </div>

          <button
            onClick={handleUnstake}
            disabled={!stakeAmount || parseFloat(stakeAmount) <= 0}
            className="btn-primary w-full"
          >
            Unstake
          </button>
        </div>
      </Modal>
    </div>
  );
}
