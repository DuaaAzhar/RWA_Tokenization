// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./interfaces/IRWAToken.sol";

/**
 * @title RWAToken
 * @notice ERC20 token representing a tokenized Real World Asset
 * @dev Implements fractional ownership, yield distribution, and compliance features
 */
contract RWAToken is ERC20, ERC20Burnable, ERC20Pausable, AccessControl, ReentrancyGuard, IRWAToken {
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant COMPLIANCE_ROLE = keccak256("COMPLIANCE_ROLE");
    bytes32 public constant YIELD_MANAGER_ROLE = keccak256("YIELD_MANAGER_ROLE");

    AssetDetails private _assetDetails;
    address public kycRegistry;

    mapping(address => uint256) public yieldClaimed;
    mapping(address => uint256) public lastClaimTimestamp;
    uint256 public totalYieldDistributed;
    uint256 public accumulatedYieldPerToken;
    mapping(address => uint256) public userYieldDebt;

    uint256 private constant PRECISION = 1e18;

    event YieldClaimed(address indexed user, uint256 amount);
    event KYCRegistryUpdated(address oldRegistry, address newRegistry);

    modifier onlyKYCVerified(address account) {
        if (kycRegistry != address(0)) {
            require(IKYCRegistry(kycRegistry).isVerified(account), "RWAToken: KYC not verified");
        }
        _;
    }

    constructor(
        string memory name_,
        string memory symbol_,
        AssetType assetType_,
        uint256 totalValue_,
        uint256 initialSupply_,
        string memory documentURI_,
        uint256 yieldRate_,
        address admin_,
        address kycRegistry_
    ) ERC20(name_, symbol_) {
        require(admin_ != address(0), "RWAToken: admin is zero address");
        require(totalValue_ > 0, "RWAToken: value must be > 0");
        require(initialSupply_ > 0, "RWAToken: supply must be > 0");

        _assetDetails = AssetDetails({
            name: name_,
            symbol: symbol_,
            assetType: assetType_,
            status: AssetStatus.Pending,
            totalValue: totalValue_,
            totalSupply: initialSupply_,
            documentURI: documentURI_,
            creator: admin_,
            createdAt: block.timestamp,
            yieldRate: yieldRate_,
            lastYieldDistribution: block.timestamp
        });

        kycRegistry = kycRegistry_;

        _grantRole(DEFAULT_ADMIN_ROLE, admin_);
        _grantRole(ADMIN_ROLE, admin_);
        _grantRole(COMPLIANCE_ROLE, admin_);
        _grantRole(YIELD_MANAGER_ROLE, admin_);

        _mint(admin_, initialSupply_);
    }

    function getAssetDetails() external view override returns (AssetDetails memory) {
        return _assetDetails;
    }

    function updateAssetStatus(AssetStatus newStatus) external override onlyRole(ADMIN_ROLE) {
        AssetStatus oldStatus = _assetDetails.status;
        _assetDetails.status = newStatus;

        if (newStatus == AssetStatus.Paused) {
            _pause();
        } else if (oldStatus == AssetStatus.Paused && newStatus == AssetStatus.Active) {
            _unpause();
        }

        emit AssetStatusChanged(oldStatus, newStatus);
    }

    function updateDocumentURI(string memory newURI) external override onlyRole(ADMIN_ROLE) {
        string memory oldURI = _assetDetails.documentURI;
        _assetDetails.documentURI = newURI;
        emit DocumentUpdated(oldURI, newURI);
    }

    function setKYCRegistry(address newRegistry) external onlyRole(COMPLIANCE_ROLE) {
        address oldRegistry = kycRegistry;
        kycRegistry = newRegistry;
        emit KYCRegistryUpdated(oldRegistry, newRegistry);
    }

    function distributeYield() external payable override onlyRole(YIELD_MANAGER_ROLE) nonReentrant {
        require(msg.value > 0, "RWAToken: no yield to distribute");
        require(totalSupply() > 0, "RWAToken: no tokens exist");

        accumulatedYieldPerToken += (msg.value * PRECISION) / totalSupply();
        totalYieldDistributed += msg.value;
        _assetDetails.lastYieldDistribution = block.timestamp;

        emit YieldDistributed(msg.value, block.timestamp);
    }

    function pendingYield(address account) public view returns (uint256) {
        uint256 accumulated = (balanceOf(account) * accumulatedYieldPerToken) / PRECISION;
        return accumulated - userYieldDebt[account];
    }

    function claimYield() external nonReentrant onlyKYCVerified(msg.sender) {
        uint256 pending = pendingYield(msg.sender);
        require(pending > 0, "RWAToken: no yield to claim");

        userYieldDebt[msg.sender] = (balanceOf(msg.sender) * accumulatedYieldPerToken) / PRECISION;
        yieldClaimed[msg.sender] += pending;
        lastClaimTimestamp[msg.sender] = block.timestamp;

        (bool success, ) = payable(msg.sender).call{value: pending}("");
        require(success, "RWAToken: yield transfer failed");

        emit YieldClaimed(msg.sender, pending);
    }

    function getTokenPrice() external view returns (uint256) {
        if (totalSupply() == 0) return 0;
        return (_assetDetails.totalValue * PRECISION) / totalSupply();
    }

    function pause() external onlyRole(ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(ADMIN_ROLE) {
        _unpause();
    }

    function mint(address to, uint256 amount) external onlyRole(ADMIN_ROLE) onlyKYCVerified(to) {
        _mint(to, amount);
        _assetDetails.totalSupply = totalSupply();
    }

    function _update(address from, address to, uint256 value) internal override(ERC20, ERC20Pausable) {
        // Update yield debt for sender
        if (from != address(0)) {
            userYieldDebt[from] = (balanceOf(from) * accumulatedYieldPerToken) / PRECISION;
        }

        super._update(from, to, value);

        // Update yield debt for receiver
        if (to != address(0)) {
            userYieldDebt[to] = (balanceOf(to) * accumulatedYieldPerToken) / PRECISION;
        }
    }

    function decimals() public pure override returns (uint8) {
        return 18;
    }
}

interface IKYCRegistry {
    function isVerified(address account) external view returns (bool);
}
