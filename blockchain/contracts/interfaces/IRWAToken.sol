// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

/**
 * @title IRWAToken Interface
 * @notice Interface for Real World Asset tokens
 */
interface IRWAToken {
    enum AssetType { RealEstate, Commodity, Bond, PrivateCredit, Equity, Other }
    enum AssetStatus { Pending, Active, Paused, Redeemed }

    struct AssetDetails {
        string name;
        string symbol;
        AssetType assetType;
        AssetStatus status;
        uint256 totalValue;
        uint256 totalSupply;
        string documentURI;
        address creator;
        uint256 createdAt;
        uint256 yieldRate; // Basis points (100 = 1%)
        uint256 lastYieldDistribution;
    }

    event AssetStatusChanged(AssetStatus oldStatus, AssetStatus newStatus);
    event YieldDistributed(uint256 amount, uint256 timestamp);
    event DocumentUpdated(string oldURI, string newURI);

    function getAssetDetails() external view returns (AssetDetails memory);
    function updateAssetStatus(AssetStatus newStatus) external;
    function updateDocumentURI(string memory newURI) external;
    function distributeYield() external payable;
}
