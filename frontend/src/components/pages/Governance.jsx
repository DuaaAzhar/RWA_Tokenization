import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  BuildingLibraryIcon,
  HandThumbUpIcon,
  HandThumbDownIcon,
  MinusIcon,
  PlusIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  InformationCircleIcon,
  WalletIcon,
  CurrencyDollarIcon,
  ExclamationTriangleIcon,
  SparklesIcon,
  ArrowPathIcon,
  TrashIcon,
  NoSymbolIcon,
} from '@heroicons/react/24/outline';
import { useWallet } from '../../context/WalletContext';
import { governanceAPI } from '../../services/api';
import {
  getGovernanceContract,
  getGovernanceTokenContract,
  getERC20Contract,
  CONTRACT_ADDRESSES,
  formatEther,
  parseEther
} from '../../services/contracts';
import StatsCard from '../common/StatsCard';
import Loading from '../common/Loading';
import Modal from '../common/Modal';

const proposalStates = {
  Pending: { label: 'Pending', color: 'bg-yellow-500/20 text-yellow-400' },
  Active: { label: 'Active', color: 'bg-blue-500/20 text-blue-400' },
  Cancelled: { label: 'Cancelled', color: 'bg-gray-500/20 text-gray-400' },
  Defeated: { label: 'Defeated', color: 'bg-red-500/20 text-red-400' },
  Succeeded: { label: 'Succeeded', color: 'bg-green-500/20 text-green-400' },
  Queued: { label: 'Queued', color: 'bg-purple-500/20 text-purple-400' },
  Executed: { label: 'Executed', color: 'bg-emerald-500/20 text-emerald-400' },
  Expired: { label: 'Expired', color: 'bg-orange-500/20 text-orange-400' },
};

export default function Governance() {
  const { account, signer, provider } = useWallet();
  const [proposals, setProposals] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [voteModalOpen, setVoteModalOpen] = useState(false);
  const [selectedProposal, setSelectedProposal] = useState(null);

  // Governance info state
  const [governanceInfo, setGovernanceInfo] = useState({
    tokenAddress: '',
    tokenSymbol: 'RWAGT',
    tokenName: 'RWA Governance Token',
    userBalance: '0',
    proposalThreshold: '0',
    quorumVotes: '0',
    votingPeriod: 0,
    totalSupply: '0',
  });
  const [loadingInfo, setLoadingInfo] = useState(true);

  // Create proposal form
  const [newProposal, setNewProposal] = useState({
    title: '',
    description: '',
  });

  // Request test tokens state
  const [requestingTokens, setRequestingTokens] = useState(false);

  // Sync from blockchain state
  const [syncing, setSyncing] = useState(false);
  const [onChainProposalCount, setOnChainProposalCount] = useState(0);
  const [blockchainProposals, setBlockchainProposals] = useState([]);

  // User's active proposal state
  const [userActiveProposal, setUserActiveProposal] = useState(null);

  // Cancel proposal state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [proposalToCancel, setProposalToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    fetchData();
    fetchGovernanceInfo();
    checkUserActiveProposal();
  }, [filter, provider, account]);

  // Check if user has an active/pending proposal
  const checkUserActiveProposal = async () => {
    if (!provider || !account) {
      setUserActiveProposal(null);
      return;
    }

    try {
      const govContract = getGovernanceContract(provider);
      if (!govContract) return;

      // Get user's latest proposal ID
      const latestProposalId = await govContract.latestProposalIds(account);

      if (latestProposalId > 0) {
        const state = await govContract.getProposalState(latestProposalId);
        const proposal = await govContract.getProposal(latestProposalId);

        // State 0 = Pending, State 1 = Active
        if (state === 0n || state === 1n) {
          setUserActiveProposal({
            id: latestProposalId.toString(),
            title: proposal.title,
            state: state === 0n ? 'Pending' : 'Active'
          });
          return;
        }
      }
      setUserActiveProposal(null);
    } catch (error) {
      console.error('Error checking active proposal:', error);
      setUserActiveProposal(null);
    }
  };

  const fetchGovernanceInfo = async () => {
    if (!provider) return;
    setLoadingInfo(true);

    try {
      const govContract = getGovernanceContract(provider);
      if (!govContract) return;

      // Fetch governance parameters
      const [threshold, quorum, votingPeriod, tokenAddress] = await Promise.all([
        govContract.proposalThreshold(),
        govContract.quorumVotes(),
        govContract.votingPeriod(),
        govContract.governanceToken(),
      ]);

      // Fetch token info
      const tokenContract = getERC20Contract(tokenAddress, provider);
      const [name, symbol, totalSupply] = await Promise.all([
        tokenContract.name(),
        tokenContract.symbol(),
        tokenContract.totalSupply(),
      ]);

      // Fetch user balance if connected
      let userBalance = '0';
      if (account) {
        const balance = await tokenContract.balanceOf(account);
        userBalance = formatEther(balance);
      }

      setGovernanceInfo({
        tokenAddress,
        tokenSymbol: symbol,
        tokenName: name,
        userBalance,
        proposalThreshold: formatEther(threshold),
        quorumVotes: formatEther(quorum),
        votingPeriod: Number(votingPeriod),
        totalSupply: formatEther(totalSupply),
      });
    } catch (error) {
      console.error('Failed to fetch governance info:', error);
    } finally {
      setLoadingInfo(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [proposalsRes, statsRes] = await Promise.all([
        governanceAPI.getProposals({
          state: filter === 'all' ? undefined : filter,
          limit: 20,
        }),
        governanceAPI.getStats(),
      ]);
      setProposals(proposalsRes.data.proposals || []);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Failed to fetch governance data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (voteType) => {
    if (!signer || !selectedProposal) {
      toast.error('Please connect your wallet');
      return;
    }

    // Check if user has voting power
    if (parseFloat(governanceInfo.userBalance) <= 0) {
      toast.error('You need governance tokens to vote');
      return;
    }

    try {
      const govContract = getGovernanceContract(signer);
      const voteTypeNum = voteType === 'For' ? 1 : voteType === 'Against' ? 0 : 2;

      const tx = await govContract.castVote(selectedProposal.proposalId, voteTypeNum);
      toast.loading('Casting vote...');
      const receipt = await tx.wait();
      toast.dismiss();

      await governanceAPI.recordVote(selectedProposal.proposalId, {
        voteType,
        votes: governanceInfo.userBalance,
        txHash: receipt.hash,
      });

      toast.success('Vote cast successfully!');
      setVoteModalOpen(false);
      fetchData();
    } catch (error) {
      toast.dismiss();
      console.error('Vote error:', error);
      toast.error(error.reason || error.message || 'Failed to vote');
    }
  };

  const handleCreateProposal = async () => {
    if (!signer || !newProposal.title || !newProposal.description) {
      toast.error('Please fill in all fields');
      return;
    }

    // Check if user has enough tokens
    const userBalance = parseFloat(governanceInfo.userBalance);
    const threshold = parseFloat(governanceInfo.proposalThreshold);

    if (userBalance < threshold) {
      toast.error(`You need at least ${threshold} ${governanceInfo.tokenSymbol} to create a proposal. You have ${userBalance.toFixed(2)}`);
      return;
    }

    // Check if user already has an active proposal
    if (userActiveProposal) {
      toast.error(
        `You already have an ${userActiveProposal.state.toLowerCase()} proposal (#${userActiveProposal.id}). Please wait for it to complete before creating a new one.`,
        { duration: 5000 }
      );
      return;
    }

    try {
      const govContract = getGovernanceContract(signer);

      // Use the governance contract itself as a dummy target with empty calldata
      // This is a common pattern for "signaling" proposals that don't execute any code
      const targets = [CONTRACT_ADDRESSES.GOVERNANCE];
      const values = [0]; // No ETH to send
      const calldatas = ['0x']; // Empty calldata

      const tx = await govContract.propose(
        newProposal.title,
        newProposal.description,
        targets,
        values,
        calldatas
      );

      toast.loading('Creating proposal...');
      const receipt = await tx.wait();
      toast.dismiss();

      // Get proposal ID from event
      const proposalCreatedEvent = receipt.logs.find(
        log => log.fragment && log.fragment.name === 'ProposalCreated'
      );
      const proposalId = proposalCreatedEvent?.args?.[0]?.toString();

      // Record in backend
      try {
        await governanceAPI.createProposal({
          proposalId: proposalId || Date.now().toString(),
          title: newProposal.title,
          description: newProposal.description,
          targets,
          values: values.map(v => v.toString()),
          calldatas,
          txHash: receipt.hash,
        });
      } catch (e) {
        console.warn('Failed to record proposal in backend:', e);
      }

      toast.success('Proposal created successfully!');
      setCreateModalOpen(false);
      setNewProposal({ title: '', description: '' });
      fetchData();
      checkUserActiveProposal(); // Refresh active proposal state
    } catch (error) {
      toast.dismiss();
      console.error('Create proposal error:', error);

      // Handle specific error for active proposal
      const errorMessage = error.reason || error.message || '';
      if (errorMessage.includes('active proposal exists')) {
        toast.error(
          'You already have an active or pending proposal. Each user can only have one proposal at a time. Please wait for your current proposal to complete.',
          { duration: 6000 }
        );
        checkUserActiveProposal(); // Refresh state
      } else {
        toast.error(errorMessage || 'Failed to create proposal');
      }
    }
  };

  // Cancel proposal handler
  const handleCancelProposal = async () => {
    if (!signer || !proposalToCancel) {
      toast.error('Please connect your wallet');
      return;
    }

    setCancelling(true);
    try {
      const govContract = getGovernanceContract(signer);

      const tx = await govContract.cancel(proposalToCancel.proposalId);
      toast.loading('Cancelling proposal...');
      await tx.wait();
      toast.dismiss();

      // Update backend state if needed
      try {
        await governanceAPI.updateProposalState(proposalToCancel.proposalId, {
          state: 'Cancelled'
        });
      } catch (e) {
        console.warn('Failed to update proposal state in backend:', e);
      }

      toast.success('Proposal cancelled successfully!');
      setCancelModalOpen(false);
      setProposalToCancel(null);
      fetchData();
      checkUserActiveProposal(); // Refresh active proposal state
    } catch (error) {
      toast.dismiss();
      console.error('Cancel proposal error:', error);

      const errorMessage = error.reason || error.message || '';
      if (errorMessage.includes('not authorized')) {
        toast.error('You are not authorized to cancel this proposal. Only the proposer or admin can cancel.');
      } else if (errorMessage.includes('cannot cancel')) {
        toast.error('This proposal cannot be cancelled. It may already be executed or cancelled.');
      } else {
        toast.error(errorMessage || 'Failed to cancel proposal');
      }
    } finally {
      setCancelling(false);
    }
  };

  // Helper to check if user can cancel a proposal
  const canCancelProposal = (proposal) => {
    if (!account) return false;

    // User can cancel if they are the proposer
    const isProposer = proposal.proposer?.toLowerCase() === account.toLowerCase();

    // Can only cancel if not already executed or cancelled
    const cancelableStates = ['Pending', 'Active', 'Succeeded', 'Queued'];
    const isCancelable = cancelableStates.includes(proposal.state);

    return isProposer && isCancelable;
  };

  // Helper to get total votes on a proposal
  const getTotalVotes = (proposal) => {
    const forVotes = BigInt(proposal.forVotes || 0);
    const againstVotes = BigInt(proposal.againstVotes || 0);
    const abstainVotes = BigInt(proposal.abstainVotes || 0);
    return forVotes + againstVotes + abstainVotes;
  };

  // Request test tokens (only works on local network with Hardhat)
  const handleRequestTestTokens = async () => {
    if (!signer || !account) {
      toast.error('Please connect your wallet');
      return;
    }

    setRequestingTokens(true);
    try {
      // This will only work if connected to local Hardhat network
      // and the deployer account is available (Account #0)
      const DEPLOYER_ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

      // Check if connected wallet is the deployer
      if (account.toLowerCase() === DEPLOYER_ADDRESS.toLowerCase()) {
        toast.error('You are the deployer and already have all tokens!');
        setRequestingTokens(false);
        return;
      }

      // Try to impersonate deployer and transfer tokens (Hardhat only)
      toast.loading('Requesting test tokens... (Hardhat local network only)');

      // For local testing, we need to use Hardhat's impersonation
      // This won't work in production - show instructions instead
      toast.dismiss();
      toast.error(
        'Auto-transfer not available. Please use Hardhat console:\n' +
        'npx hardhat console --network localhost\n' +
        'Then transfer tokens manually from deployer',
        { duration: 8000 }
      );

    } catch (error) {
      toast.dismiss();
      console.error('Request tokens error:', error);
      toast.error('Failed to request tokens');
    } finally {
      setRequestingTokens(false);
    }
  };

  // Proposal state enum mapping
  const proposalStateEnum = [
    'Pending',
    'Active',
    'Cancelled',
    'Defeated',
    'Succeeded',
    'Queued',
    'Expired',
    'Executed'
  ];

  // Sync proposals from blockchain
  const syncFromBlockchain = async () => {
    if (!provider) {
      toast.error('Please connect your wallet');
      return;
    }

    setSyncing(true);
    try {
      const govContract = getGovernanceContract(provider);
      if (!govContract) {
        toast.error('Governance contract not available');
        return;
      }

      // Get total proposal count from blockchain
      const proposalCount = await govContract.proposalCount();
      const count = Number(proposalCount);
      setOnChainProposalCount(count);

      if (count === 0) {
        toast.success('No proposals found on blockchain');
        setBlockchainProposals([]);
        setSyncing(false);
        return;
      }

      toast.loading(`Syncing ${count} proposals from blockchain...`);

      // Get existing proposal IDs from backend
      const existingIds = new Set(proposals.map(p => p.proposalId?.toString()));

      // Fetch all proposals from blockchain
      const blockchainProposalsList = [];
      for (let i = 1; i <= count; i++) {
        try {
          const proposal = await govContract.getProposal(i);
          const state = await govContract.getProposalState(i);

          // Only include if not already in database
          if (!existingIds.has(i.toString())) {
            blockchainProposalsList.push({
              proposalId: i.toString(),
              title: proposal.title || `Proposal #${i}`,
              description: proposal.description || 'No description available',
              proposer: proposal.proposer,
              forVotes: proposal.forVotes.toString(),
              againstVotes: proposal.againstVotes.toString(),
              abstainVotes: proposal.abstainVotes.toString(),
              startBlock: Number(proposal.startBlock),
              endBlock: Number(proposal.endBlock),
              state: proposalStateEnum[Number(state)] || 'Unknown',
              createdAt: new Date().toISOString(), // Approximate
              fromBlockchain: true, // Flag to indicate this is from blockchain only
            });
          }
        } catch (e) {
          console.warn(`Failed to fetch proposal ${i}:`, e);
        }
      }

      toast.dismiss();

      if (blockchainProposalsList.length > 0) {
        setBlockchainProposals(blockchainProposalsList);
        toast.success(`Found ${blockchainProposalsList.length} proposal(s) not in database`);
      } else {
        setBlockchainProposals([]);
        toast.success('All blockchain proposals are already synced');
      }
    } catch (error) {
      toast.dismiss();
      console.error('Sync error:', error);
      toast.error('Failed to sync from blockchain');
    } finally {
      setSyncing(false);
    }
  };

  const formatVotes = (votes) => {
    const num = parseFloat(votes) / 1e18;
    if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
    if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
    return num.toFixed(0);
  };

  const getVotePercentage = (proposal) => {
    const total = BigInt(proposal.forVotes) + BigInt(proposal.againstVotes) + BigInt(proposal.abstainVotes);
    if (total === BigInt(0)) return { for: 0, against: 0, abstain: 0 };

    return {
      for: Number((BigInt(proposal.forVotes) * BigInt(100)) / total),
      against: Number((BigInt(proposal.againstVotes) * BigInt(100)) / total),
      abstain: Number((BigInt(proposal.abstainVotes) * BigInt(100)) / total),
    };
  };

  const canCreateProposal = parseFloat(governanceInfo.userBalance) >= parseFloat(governanceInfo.proposalThreshold);

  if (loading && loadingInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loading size="lg" text="Loading governance..." />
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
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8"
        >
          <div>
            <h1 className="text-3xl font-display font-bold mb-2 dark:text-white text-gray-900">Governance</h1>
            <p className="dark:text-dark-400 text-gray-600">Participate in platform decisions</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={syncFromBlockchain}
              disabled={!provider || syncing}
              className="btn-secondary flex items-center gap-2 disabled:opacity-50"
            >
              <ArrowPathIcon className={`w-5 h-5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Sync from Blockchain'}
            </button>
            <button
              onClick={() => setCreateModalOpen(true)}
              disabled={!account}
              className="btn-primary flex items-center gap-2 disabled:opacity-50"
            >
              <PlusIcon className="w-5 h-5" />
              Create Proposal
            </button>
          </div>
        </motion.div>

        {/* Governance Token Info Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card mb-8"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center">
              <BuildingLibraryIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-semibold dark:text-white text-gray-900">Governance Token</h2>
              <p className="text-sm dark:text-dark-400 text-gray-600">{governanceInfo.tokenName} ({governanceInfo.tokenSymbol})</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-4">
              <p className="text-sm dark:text-dark-500 text-gray-500 mb-1">Your Balance</p>
              <p className="text-xl font-bold dark:text-white text-gray-900">
                {parseFloat(governanceInfo.userBalance).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                <span className="text-sm dark:text-dark-400 text-gray-600 ml-1">{governanceInfo.tokenSymbol}</span>
              </p>
            </div>
            <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-4">
              <p className="text-sm dark:text-dark-500 text-gray-500 mb-1">Proposal Threshold</p>
              <p className="text-xl font-bold dark:text-white text-gray-900">
                {parseFloat(governanceInfo.proposalThreshold).toLocaleString()}
                <span className="text-sm dark:text-dark-400 text-gray-600 ml-1">{governanceInfo.tokenSymbol}</span>
              </p>
            </div>
            <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-4">
              <p className="text-sm dark:text-dark-500 text-gray-500 mb-1">Quorum Required</p>
              <p className="text-xl font-bold dark:text-white text-gray-900">
                {parseFloat(governanceInfo.quorumVotes).toLocaleString()}
                <span className="text-sm dark:text-dark-400 text-gray-600 ml-1">{governanceInfo.tokenSymbol}</span>
              </p>
            </div>
            <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-4">
              <p className="text-sm dark:text-dark-500 text-gray-500 mb-1">Voting Period</p>
              <p className="text-xl font-bold dark:text-white text-gray-900">
                ~{Math.round(governanceInfo.votingPeriod * 13.2 / 86400)} days
              </p>
            </div>
          </div>

          {/* Token Address */}
          <div className="flex items-center justify-between p-3 dark:bg-dark-800 bg-gray-100 rounded-xl text-sm">
            <span className="dark:text-dark-400 text-gray-600">Token Contract:</span>
            <span className="font-mono dark:text-dark-300 text-gray-700 truncate max-w-[200px] sm:max-w-none">
              {governanceInfo.tokenAddress}
            </span>
          </div>

          {/* Requirements Alert */}
          {account && !canCreateProposal && (
            <div className="mt-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
              <div className="flex items-start gap-3">
                <ExclamationTriangleIcon className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-yellow-400 font-medium text-sm">Insufficient Governance Tokens</p>
                  <p className="dark:text-dark-400 text-gray-600 text-xs mt-1">
                    You need at least {parseFloat(governanceInfo.proposalThreshold).toLocaleString()} {governanceInfo.tokenSymbol} to create proposals.
                    You currently have {parseFloat(governanceInfo.userBalance).toLocaleString()} tokens.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={handleRequestTestTokens}
                      disabled={requestingTokens}
                      className="text-xs px-3 py-1.5 bg-yellow-500 hover:bg-yellow-600 text-black font-medium rounded-lg transition-colors disabled:opacity-50"
                    >
                      <SparklesIcon className="w-3 h-3 inline mr-1" />
                      {requestingTokens ? 'Requesting...' : 'Get Test Tokens (Local Only)'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!account && (
            <div className="mt-4 p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
              <div className="flex items-center gap-3">
                <WalletIcon className="w-5 h-5 text-blue-400" />
                <p className="text-blue-400 text-sm">Connect your wallet to view your governance token balance and participate</p>
              </div>
            </div>
          )}
        </motion.div>

        {/* Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatsCard
            title="Total Proposals"
            value={stats?.totalProposals || 0}
            icon={BuildingLibraryIcon}
            index={0}
          />
          <StatsCard
            title="Active Proposals"
            value={stats?.activeProposals || 0}
            icon={ClockIcon}
            index={1}
            gradient="from-blue-500 to-cyan-500"
          />
          <StatsCard
            title="Executed"
            value={stats?.executedProposals || 0}
            icon={CheckCircleIcon}
            index={2}
            gradient="from-green-500 to-emerald-500"
          />
          <StatsCard
            title="Total Votes"
            value={stats?.totalVotes || 0}
            icon={HandThumbUpIcon}
            index={3}
            gradient="from-purple-500 to-violet-500"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {['all', 'Active', 'Succeeded', 'Executed', 'Defeated'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                filter === f
                  ? 'bg-primary-500 text-white'
                  : 'dark:bg-dark-800 bg-gray-100 dark:text-dark-400 text-gray-600 dark:hover:bg-dark-700 hover:bg-gray-200'
              }`}
            >
              {f === 'all' ? 'All' : f}
            </button>
          ))}
        </div>

        {/* Blockchain Sync Info */}
        {blockchainProposals.length > 0 && (
          <div className="mb-6 p-4 bg-indigo-500/10 border border-indigo-500/30 rounded-xl">
            <div className="flex items-center gap-3">
              <ArrowPathIcon className="w-5 h-5 text-indigo-400" />
              <div>
                <p className="text-indigo-400 font-medium text-sm">
                  {blockchainProposals.length} proposal(s) found on blockchain (not in database)
                </p>
                <p className="dark:text-dark-400 text-gray-600 text-xs mt-0.5">
                  These proposals exist on-chain but haven't been recorded in the backend database.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Proposals */}
        {(proposals.length > 0 || blockchainProposals.length > 0) ? (
          <div className="space-y-6">
            {[...proposals, ...blockchainProposals].map((proposal, index) => {
              const stateInfo = proposalStates[proposal.state] || proposalStates.Pending;
              const votePercent = getVotePercentage(proposal);
              const isBlockchainOnly = proposal.fromBlockchain;

              return (
                <motion.div
                  key={`${proposal.proposalId}-${isBlockchainOnly ? 'bc' : 'db'}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className={`card ${isBlockchainOnly ? 'border-2 border-indigo-500/30' : ''}`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2 flex-wrap">
                        <span className={`badge ${stateInfo.color}`}>{stateInfo.label}</span>
                        <span className="text-sm dark:text-dark-500 text-gray-500">
                          Proposal #{proposal.proposalId}
                        </span>
                        {/* Show "Your Proposal" badge if user is the proposer */}
                        {account && proposal.proposer?.toLowerCase() === account.toLowerCase() && (
                          <span className="badge bg-primary-500/20 text-primary-400 border border-primary-500/30">
                            Your Proposal
                          </span>
                        )}
                        {isBlockchainOnly && (
                          <span className="badge bg-indigo-500/20 text-indigo-400">
                            <ArrowPathIcon className="w-3 h-3 mr-1 inline" />
                            Blockchain Only
                          </span>
                        )}
                      </div>
                      <h3 className="text-xl font-semibold mb-2 dark:text-white text-gray-900">{proposal.title}</h3>
                      <p className="dark:text-dark-400 text-gray-600 line-clamp-2">{proposal.description}</p>
                    </div>

                    <div className="flex gap-2 flex-wrap">
                      {proposal.state === 'Active' && (
                        <button
                          onClick={() => {
                            setSelectedProposal(proposal);
                            setVoteModalOpen(true);
                          }}
                          disabled={!account || parseFloat(governanceInfo.userBalance) <= 0}
                          className="btn-primary whitespace-nowrap disabled:opacity-50"
                        >
                          Cast Vote
                        </button>
                      )}

                      {/* Cancel button - only show to proposer for cancelable proposals */}
                      {canCancelProposal(proposal) && (
                        <button
                          onClick={() => {
                            setProposalToCancel(proposal);
                            setCancelModalOpen(true);
                          }}
                          className="px-4 py-2 rounded-lg text-sm font-medium bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30 transition-colors whitespace-nowrap flex items-center gap-2"
                        >
                          <NoSymbolIcon className="w-4 h-4" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Vote Progress */}
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-green-400 flex items-center gap-1">
                          <HandThumbUpIcon className="w-4 h-4" />
                          For ({formatVotes(proposal.forVotes)})
                        </span>
                        <span className="dark:text-white text-gray-900">{votePercent.for}%</span>
                      </div>
                      <div className="h-2 dark:bg-dark-800 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-green-500 rounded-full"
                          style={{ width: `${votePercent.for}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-red-400 flex items-center gap-1">
                          <HandThumbDownIcon className="w-4 h-4" />
                          Against ({formatVotes(proposal.againstVotes)})
                        </span>
                        <span className="dark:text-white text-gray-900">{votePercent.against}%</span>
                      </div>
                      <div className="h-2 dark:bg-dark-800 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-red-500 rounded-full"
                          style={{ width: `${votePercent.against}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-dark-400 flex items-center gap-1">
                          <MinusIcon className="w-4 h-4" />
                          Abstain ({formatVotes(proposal.abstainVotes)})
                        </span>
                        <span className="dark:text-white text-gray-900">{votePercent.abstain}%</span>
                      </div>
                      <div className="h-2 dark:bg-dark-800 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full dark:bg-dark-600 bg-gray-400 rounded-full"
                          style={{ width: `${votePercent.abstain}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Meta */}
                  <div className="flex items-center justify-between mt-4 pt-4 border-t dark:border-dark-800 border-gray-200 text-sm dark:text-dark-500 text-gray-500">
                    <span>
                      Proposed by {proposal.proposer?.slice(0, 6)}...{proposal.proposer?.slice(-4)}
                    </span>
                    <span>{new Date(proposal.createdAt).toLocaleDateString()}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-20 card">
            <BuildingLibraryIcon className="w-16 h-16 mx-auto dark:text-dark-600 text-gray-400 mb-4" />
            <p className="dark:text-dark-400 text-gray-600 text-lg">No proposals found</p>
            <p className="dark:text-dark-500 text-gray-500 text-sm mt-2">
              {filter === 'all'
                ? 'Be the first to create a proposal!'
                : `No ${filter.toLowerCase()} proposals`}
            </p>
            <button
              onClick={syncFromBlockchain}
              disabled={!provider || syncing}
              className="mt-4 btn-secondary inline-flex items-center gap-2 disabled:opacity-50"
            >
              <ArrowPathIcon className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Sync from Blockchain'}
            </button>
          </div>
        )}
      </div>

      {/* Create Proposal Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Proposal"
        size="lg"
      >
        <div className="space-y-4">
          {/* Active Proposal Warning */}
          {userActiveProposal && (
            <div className="p-4 rounded-xl bg-orange-500/10 border border-orange-500/30">
              <div className="flex items-start gap-3">
                <ExclamationTriangleIcon className="w-5 h-5 text-orange-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-sm text-orange-400">
                    You already have an {userActiveProposal.state.toLowerCase()} proposal
                  </p>
                  <p className="text-xs dark:text-dark-400 text-gray-600 mt-1">
                    Proposal #{userActiveProposal.id}: "{userActiveProposal.title}"
                  </p>
                  <p className="text-xs dark:text-dark-500 text-gray-500 mt-2">
                    Each user can only have one active or pending proposal at a time.
                    Please wait for your current proposal to complete (be voted on, executed, defeated, or cancelled) before creating a new one.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Requirements Check */}
          {!userActiveProposal && (
            <div className={`p-4 rounded-xl ${canCreateProposal ? 'bg-green-500/10 border border-green-500/30' : 'bg-red-500/10 border border-red-500/30'}`}>
              <div className="flex items-center gap-3">
                {canCreateProposal ? (
                  <CheckCircleIcon className="w-5 h-5 text-green-400" />
                ) : (
                  <XCircleIcon className="w-5 h-5 text-red-400" />
                )}
                <div>
                  <p className={`font-medium text-sm ${canCreateProposal ? 'text-green-400' : 'text-red-400'}`}>
                    {canCreateProposal ? 'You can create proposals' : 'Cannot create proposal'}
                  </p>
                  <p className="text-xs dark:text-dark-400 text-gray-600 mt-0.5">
                    Balance: {parseFloat(governanceInfo.userBalance).toLocaleString()} / {parseFloat(governanceInfo.proposalThreshold).toLocaleString()} {governanceInfo.tokenSymbol} required
                  </p>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="label">Title</label>
            <input
              type="text"
              value={newProposal.title}
              onChange={(e) => setNewProposal({ ...newProposal, title: e.target.value })}
              placeholder="Proposal title"
              className="input"
              disabled={!canCreateProposal || userActiveProposal}
            />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              value={newProposal.description}
              onChange={(e) => setNewProposal({ ...newProposal, description: e.target.value })}
              placeholder="Describe your proposal in detail..."
              rows={6}
              className="input"
              disabled={!canCreateProposal || userActiveProposal}
            />
          </div>

          <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-4">
            <div className="flex items-start gap-2">
              <InformationCircleIcon className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm dark:text-dark-400 text-gray-600">
                <p className="font-medium dark:text-dark-300 text-gray-700 mb-1">How Governance Works:</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Proposals require {parseFloat(governanceInfo.proposalThreshold).toLocaleString()} {governanceInfo.tokenSymbol} to create</li>
                  <li>Voting period lasts ~{Math.round(governanceInfo.votingPeriod * 13.2 / 86400)} days</li>
                  <li>Proposals need {parseFloat(governanceInfo.quorumVotes).toLocaleString()} votes to pass (quorum)</li>
                  <li>Your voting power equals your token balance at time of vote</li>
                </ul>
              </div>
            </div>
          </div>

          <button
            onClick={handleCreateProposal}
            disabled={!canCreateProposal || userActiveProposal || !newProposal.title || !newProposal.description}
            className="btn-primary w-full disabled:opacity-50"
          >
            {userActiveProposal
              ? 'You Have an Active Proposal'
              : canCreateProposal
              ? 'Submit Proposal'
              : 'Insufficient Tokens'}
          </button>
        </div>
      </Modal>

      {/* Vote Modal */}
      <Modal isOpen={voteModalOpen} onClose={() => setVoteModalOpen(false)} title="Cast Your Vote">
        <div className="space-y-4">
          <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-4">
            <h4 className="font-semibold mb-2 dark:text-white text-gray-900">{selectedProposal?.title}</h4>
            <p className="text-sm dark:text-dark-400 text-gray-600 line-clamp-3">{selectedProposal?.description}</p>
          </div>

          {/* Voting Power Info */}
          <div className="p-3 bg-primary-500/10 border border-primary-500/30 rounded-xl">
            <div className="flex items-center justify-between">
              <span className="text-sm dark:text-dark-400 text-gray-600">Your Voting Power:</span>
              <span className="font-bold text-primary-400">
                {parseFloat(governanceInfo.userBalance).toLocaleString()} {governanceInfo.tokenSymbol}
              </span>
            </div>
          </div>

          {parseFloat(governanceInfo.userBalance) <= 0 ? (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-center">
              <XCircleIcon className="w-8 h-8 mx-auto text-red-400 mb-2" />
              <p className="text-red-400 font-medium">No Voting Power</p>
              <p className="text-xs dark:text-dark-400 text-gray-600 mt-1">
                You need {governanceInfo.tokenSymbol} tokens to vote
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => handleVote('For')}
                className="p-4 rounded-xl bg-green-500/20 border-2 border-green-500/50 hover:border-green-500 transition-colors"
              >
                <HandThumbUpIcon className="w-8 h-8 mx-auto text-green-400 mb-2" />
                <p className="font-medium text-green-400">For</p>
              </button>
              <button
                onClick={() => handleVote('Against')}
                className="p-4 rounded-xl bg-red-500/20 border-2 border-red-500/50 hover:border-red-500 transition-colors"
              >
                <HandThumbDownIcon className="w-8 h-8 mx-auto text-red-400 mb-2" />
                <p className="font-medium text-red-400">Against</p>
              </button>
              <button
                onClick={() => handleVote('Abstain')}
                className="p-4 rounded-xl dark:bg-dark-700 bg-gray-100 border-2 dark:border-dark-600 border-gray-300 dark:hover:border-dark-500 hover:border-gray-400 transition-colors"
              >
                <MinusIcon className="w-8 h-8 mx-auto dark:text-dark-400 text-gray-500 mb-2" />
                <p className="font-medium dark:text-dark-400 text-gray-500">Abstain</p>
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* Cancel Proposal Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setProposalToCancel(null);
        }}
        title="Cancel Proposal"
      >
        <div className="space-y-4">
          {/* Warning */}
          <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
            <div className="flex items-start gap-3">
              <ExclamationTriangleIcon className="w-6 h-6 text-red-400 flex-shrink-0" />
              <div>
                <p className="font-medium text-red-400">Are you sure you want to cancel this proposal?</p>
                <p className="text-sm dark:text-dark-400 text-gray-600 mt-1">
                  This action cannot be undone. The proposal will be permanently cancelled.
                </p>
              </div>
            </div>
          </div>

          {/* Proposal Details */}
          {proposalToCancel && (
            <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className={`badge ${proposalStates[proposalToCancel.state]?.color || 'bg-gray-500/20 text-gray-400'}`}>
                  {proposalToCancel.state}
                </span>
                <span className="text-sm dark:text-dark-500 text-gray-500">Proposal #{proposalToCancel.proposalId}</span>
              </div>
              <h4 className="font-semibold mb-2 dark:text-white text-gray-900">{proposalToCancel.title}</h4>
              <p className="text-sm dark:text-dark-400 text-gray-600 line-clamp-2">{proposalToCancel.description}</p>

              {/* Vote count info */}
              <div className="mt-3 pt-3 border-t dark:border-dark-700 border-gray-300">
                <p className="text-xs dark:text-dark-500 text-gray-500">Current votes:</p>
                <div className="flex gap-4 mt-1 text-sm">
                  <span className="text-green-400">
                    For: {formatVotes(proposalToCancel.forVotes)}
                  </span>
                  <span className="text-red-400">
                    Against: {formatVotes(proposalToCancel.againstVotes)}
                  </span>
                  <span className="text-dark-400">
                    Abstain: {formatVotes(proposalToCancel.abstainVotes)}
                  </span>
                </div>
                {getTotalVotes(proposalToCancel) === 0n && (
                  <p className="text-xs text-yellow-400 mt-2">
                    ✓ No votes have been cast yet
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Best Practice Info */}
          <div className="dark:bg-dark-800 bg-gray-100 rounded-xl p-4">
            <div className="flex items-start gap-2">
              <InformationCircleIcon className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm dark:text-dark-400 text-gray-600">
                <p className="font-medium dark:text-dark-300 text-gray-700 mb-1">Cancellation Guidelines:</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Only the proposal creator can cancel their own proposals</li>
                  <li>Consider cancelling if you need to revise the proposal</li>
                  <li>Cancellation is common when proposals have errors or need updates</li>
                  <li>After cancelling, you can create a new, improved proposal</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={() => {
                setCancelModalOpen(false);
                setProposalToCancel(null);
              }}
              className="flex-1 btn-secondary"
              disabled={cancelling}
            >
              Keep Proposal
            </button>
            <button
              onClick={handleCancelProposal}
              disabled={cancelling}
              className="flex-1 px-4 py-2 rounded-lg font-medium bg-red-500 hover:bg-red-600 text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {cancelling ? (
                <>
                  <ArrowPathIcon className="w-4 h-4 animate-spin" />
                  Cancelling...
                </>
              ) : (
                <>
                  <NoSymbolIcon className="w-4 h-4" />
                  Cancel Proposal
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
