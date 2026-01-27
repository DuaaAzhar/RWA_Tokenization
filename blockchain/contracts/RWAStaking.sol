// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title RWAStaking
 * @notice Staking contract for RWA tokens with reward distribution
 * @dev Supports multiple staking pools with different reward rates
 */
contract RWAStaking is AccessControl, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    bytes32 public constant POOL_MANAGER_ROLE = keccak256("POOL_MANAGER_ROLE");

    struct StakingPool {
        address stakingToken;
        address rewardToken;
        uint256 rewardRate; // Rewards per second
        uint256 totalStaked;
        uint256 accRewardPerShare;
        uint256 lastRewardTime;
        uint256 startTime;
        uint256 endTime;
        uint256 minStakeAmount;
        uint256 lockDuration;
        bool isActive;
    }

    struct UserStake {
        uint256 amount;
        uint256 rewardDebt;
        uint256 pendingRewards;
        uint256 stakedAt;
        uint256 unlockTime;
    }

    uint256 public poolCount;
    uint256 private constant PRECISION = 1e18;

    mapping(uint256 => StakingPool) public pools;
    mapping(uint256 => mapping(address => UserStake)) public userStakes;
    mapping(address => uint256[]) public userPoolIds;

    event PoolCreated(uint256 indexed poolId, address stakingToken, address rewardToken);
    event Staked(uint256 indexed poolId, address indexed user, uint256 amount);
    event Unstaked(uint256 indexed poolId, address indexed user, uint256 amount);
    event RewardsClaimed(uint256 indexed poolId, address indexed user, uint256 amount);
    event PoolUpdated(uint256 indexed poolId, uint256 rewardRate, bool isActive);
    event RewardsAdded(uint256 indexed poolId, uint256 amount);

    constructor(address admin) {
        require(admin != address(0), "RWAStaking: admin is zero address");
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(POOL_MANAGER_ROLE, admin);
    }

    function createPool(
        address stakingToken,
        address rewardToken,
        uint256 rewardRate,
        uint256 startTime,
        uint256 endTime,
        uint256 minStakeAmount,
        uint256 lockDuration
    ) external onlyRole(POOL_MANAGER_ROLE) returns (uint256) {
        require(stakingToken != address(0), "RWAStaking: invalid staking token");
        require(rewardToken != address(0), "RWAStaking: invalid reward token");
        require(endTime > startTime, "RWAStaking: invalid time range");
        require(startTime >= block.timestamp, "RWAStaking: start time in past");

        uint256 poolId = poolCount++;

        pools[poolId] = StakingPool({
            stakingToken: stakingToken,
            rewardToken: rewardToken,
            rewardRate: rewardRate,
            totalStaked: 0,
            accRewardPerShare: 0,
            lastRewardTime: startTime,
            startTime: startTime,
            endTime: endTime,
            minStakeAmount: minStakeAmount,
            lockDuration: lockDuration,
            isActive: true
        });

        emit PoolCreated(poolId, stakingToken, rewardToken);
        return poolId;
    }

    function stake(uint256 poolId, uint256 amount) external nonReentrant whenNotPaused {
        StakingPool storage pool = pools[poolId];
        require(pool.isActive, "RWAStaking: pool not active");
        require(block.timestamp >= pool.startTime, "RWAStaking: pool not started");
        require(block.timestamp < pool.endTime, "RWAStaking: pool ended");
        require(amount >= pool.minStakeAmount, "RWAStaking: below min stake");

        _updatePool(poolId);

        UserStake storage userStake = userStakes[poolId][msg.sender];

        if (userStake.amount > 0) {
            uint256 pending = (userStake.amount * pool.accRewardPerShare) / PRECISION - userStake.rewardDebt;
            userStake.pendingRewards += pending;
        } else {
            userPoolIds[msg.sender].push(poolId);
        }

        IERC20(pool.stakingToken).safeTransferFrom(msg.sender, address(this), amount);

        userStake.amount += amount;
        userStake.stakedAt = block.timestamp;
        userStake.unlockTime = block.timestamp + pool.lockDuration;
        userStake.rewardDebt = (userStake.amount * pool.accRewardPerShare) / PRECISION;
        pool.totalStaked += amount;

        emit Staked(poolId, msg.sender, amount);
    }

    function unstake(uint256 poolId, uint256 amount) external nonReentrant {
        StakingPool storage pool = pools[poolId];
        UserStake storage userStake = userStakes[poolId][msg.sender];

        require(userStake.amount >= amount, "RWAStaking: insufficient balance");
        require(block.timestamp >= userStake.unlockTime, "RWAStaking: still locked");

        _updatePool(poolId);

        uint256 pending = (userStake.amount * pool.accRewardPerShare) / PRECISION - userStake.rewardDebt;
        userStake.pendingRewards += pending;

        userStake.amount -= amount;
        userStake.rewardDebt = (userStake.amount * pool.accRewardPerShare) / PRECISION;
        pool.totalStaked -= amount;

        IERC20(pool.stakingToken).safeTransfer(msg.sender, amount);

        emit Unstaked(poolId, msg.sender, amount);
    }

    function claimRewards(uint256 poolId) external nonReentrant {
        _updatePool(poolId);

        StakingPool storage pool = pools[poolId];
        UserStake storage userStake = userStakes[poolId][msg.sender];

        uint256 pending = (userStake.amount * pool.accRewardPerShare) / PRECISION - userStake.rewardDebt;
        uint256 totalRewards = userStake.pendingRewards + pending;

        require(totalRewards > 0, "RWAStaking: no rewards");

        userStake.pendingRewards = 0;
        userStake.rewardDebt = (userStake.amount * pool.accRewardPerShare) / PRECISION;

        IERC20(pool.rewardToken).safeTransfer(msg.sender, totalRewards);

        emit RewardsClaimed(poolId, msg.sender, totalRewards);
    }

    function _updatePool(uint256 poolId) internal {
        StakingPool storage pool = pools[poolId];

        if (block.timestamp <= pool.lastRewardTime) {
            return;
        }

        if (pool.totalStaked == 0) {
            pool.lastRewardTime = block.timestamp;
            return;
        }

        uint256 endTime = block.timestamp > pool.endTime ? pool.endTime : block.timestamp;
        uint256 duration = endTime - pool.lastRewardTime;
        uint256 reward = duration * pool.rewardRate;

        pool.accRewardPerShare += (reward * PRECISION) / pool.totalStaked;
        pool.lastRewardTime = block.timestamp;
    }

    function addRewards(uint256 poolId, uint256 amount) external onlyRole(POOL_MANAGER_ROLE) {
        StakingPool storage pool = pools[poolId];
        IERC20(pool.rewardToken).safeTransferFrom(msg.sender, address(this), amount);
        emit RewardsAdded(poolId, amount);
    }

    function updatePool(uint256 poolId, uint256 newRewardRate, bool isActive) external onlyRole(POOL_MANAGER_ROLE) {
        _updatePool(poolId);
        pools[poolId].rewardRate = newRewardRate;
        pools[poolId].isActive = isActive;
        emit PoolUpdated(poolId, newRewardRate, isActive);
    }

    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }

    function getPendingRewards(uint256 poolId, address user) external view returns (uint256) {
        StakingPool storage pool = pools[poolId];
        UserStake storage userStake = userStakes[poolId][user];

        uint256 accRewardPerShare = pool.accRewardPerShare;
        if (block.timestamp > pool.lastRewardTime && pool.totalStaked > 0) {
            uint256 endTime = block.timestamp > pool.endTime ? pool.endTime : block.timestamp;
            uint256 duration = endTime - pool.lastRewardTime;
            uint256 reward = duration * pool.rewardRate;
            accRewardPerShare += (reward * PRECISION) / pool.totalStaked;
        }

        return userStake.pendingRewards + (userStake.amount * accRewardPerShare) / PRECISION - userStake.rewardDebt;
    }

    function getUserStake(uint256 poolId, address user) external view returns (UserStake memory) {
        return userStakes[poolId][user];
    }

    function getPool(uint256 poolId) external view returns (StakingPool memory) {
        return pools[poolId];
    }

    function getUserPools(address user) external view returns (uint256[] memory) {
        return userPoolIds[user];
    }

    function getPoolCount() external view returns (uint256) {
        return poolCount;
    }
}
