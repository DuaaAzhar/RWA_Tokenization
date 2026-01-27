// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./RWAToken.sol";
import "./interfaces/IRWAToken.sol";

/**
 * @title RWAFactory
 * @notice Factory contract for creating and managing RWA tokens
 * @dev Creates new RWA tokens and maintains registry of all assets
 */
contract RWAFactory is AccessControl, ReentrancyGuard {
    bytes32 public constant CREATOR_ROLE = keccak256("CREATOR_ROLE");

    address public kycRegistry;
    address public marketplace;
    address public treasury;

    uint256 public creationFee = 0.01 ether;
    uint256 public totalAssetsCreated;

    struct AssetInfo {
        address tokenAddress;
        address creator;
        IRWAToken.AssetType assetType;
        uint256 createdAt;
        bool isActive;
    }

    mapping(uint256 => AssetInfo) public assets;
    mapping(address => uint256[]) public creatorAssets;
    mapping(address => bool) public isRWAToken;

    address[] public allTokens;

    event AssetCreated(
        uint256 indexed assetId,
        address indexed tokenAddress,
        address indexed creator,
        string name,
        IRWAToken.AssetType assetType
    );
    event CreationFeeUpdated(uint256 oldFee, uint256 newFee);
    event TreasuryUpdated(address oldTreasury, address newTreasury);
    event MarketplaceUpdated(address oldMarketplace, address newMarketplace);
    event KYCRegistryUpdated(address oldRegistry, address newRegistry);

    constructor(address admin, address _kycRegistry, address _treasury) {
        require(admin != address(0), "RWAFactory: admin is zero address");
        require(_treasury != address(0), "RWAFactory: treasury is zero address");

        kycRegistry = _kycRegistry;
        treasury = _treasury;

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(CREATOR_ROLE, admin);
    }

    function createAsset(
        string calldata name,
        string calldata symbol,
        IRWAToken.AssetType assetType,
        uint256 totalValue,
        uint256 initialSupply,
        string calldata documentURI,
        uint256 yieldRate
    ) external payable nonReentrant returns (address) {
        require(hasRole(CREATOR_ROLE, msg.sender) || msg.value >= creationFee, "RWAFactory: insufficient fee");
        require(bytes(name).length > 0, "RWAFactory: empty name");
        require(bytes(symbol).length > 0, "RWAFactory: empty symbol");

        if (msg.value > 0) {
            (bool sent, ) = treasury.call{value: msg.value}("");
            require(sent, "RWAFactory: fee transfer failed");
        }

        RWAToken newToken = new RWAToken(
            name,
            symbol,
            assetType,
            totalValue,
            initialSupply,
            documentURI,
            yieldRate,
            msg.sender,
            kycRegistry
        );

        uint256 assetId = totalAssetsCreated;
        totalAssetsCreated++;

        assets[assetId] = AssetInfo({
            tokenAddress: address(newToken),
            creator: msg.sender,
            assetType: assetType,
            createdAt: block.timestamp,
            isActive: true
        });

        creatorAssets[msg.sender].push(assetId);
        isRWAToken[address(newToken)] = true;
        allTokens.push(address(newToken));

        emit AssetCreated(assetId, address(newToken), msg.sender, name, assetType);

        return address(newToken);
    }

    function setCreationFee(uint256 newFee) external onlyRole(DEFAULT_ADMIN_ROLE) {
        uint256 oldFee = creationFee;
        creationFee = newFee;
        emit CreationFeeUpdated(oldFee, newFee);
    }

    function setTreasury(address newTreasury) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(newTreasury != address(0), "RWAFactory: zero address");
        address oldTreasury = treasury;
        treasury = newTreasury;
        emit TreasuryUpdated(oldTreasury, newTreasury);
    }

    function setMarketplace(address newMarketplace) external onlyRole(DEFAULT_ADMIN_ROLE) {
        address oldMarketplace = marketplace;
        marketplace = newMarketplace;
        emit MarketplaceUpdated(oldMarketplace, newMarketplace);
    }

    function setKYCRegistry(address newRegistry) external onlyRole(DEFAULT_ADMIN_ROLE) {
        address oldRegistry = kycRegistry;
        kycRegistry = newRegistry;
        emit KYCRegistryUpdated(oldRegistry, newRegistry);
    }

    function getAssetsByCreator(address creator) external view returns (uint256[] memory) {
        return creatorAssets[creator];
    }

    function getAllTokens() external view returns (address[] memory) {
        return allTokens;
    }

    function getAssetCount() external view returns (uint256) {
        return totalAssetsCreated;
    }

    function getAssetInfo(uint256 assetId) external view returns (AssetInfo memory) {
        require(assetId < totalAssetsCreated, "RWAFactory: invalid asset ID");
        return assets[assetId];
    }

    function getAssetsByType(IRWAToken.AssetType assetType) external view returns (address[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < totalAssetsCreated; i++) {
            if (assets[i].assetType == assetType && assets[i].isActive) {
                count++;
            }
        }

        address[] memory result = new address[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < totalAssetsCreated; i++) {
            if (assets[i].assetType == assetType && assets[i].isActive) {
                result[index] = assets[i].tokenAddress;
                index++;
            }
        }

        return result;
    }
}
