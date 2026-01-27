// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title KYCRegistry
 * @notice Registry for KYC/AML compliance verification
 * @dev Stores verification status for addresses participating in RWA ecosystem
 */
contract KYCRegistry is AccessControl {
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");

    enum KYCLevel { None, Basic, Enhanced, Institutional }

    struct KYCData {
        bool isVerified;
        KYCLevel level;
        uint256 verifiedAt;
        uint256 expiresAt;
        string countryCode;
        bytes32 documentHash;
    }

    mapping(address => KYCData) private _kycData;
    mapping(string => bool) public restrictedCountries;

    uint256 public defaultKYCDuration = 365 days;

    event KYCVerified(address indexed account, KYCLevel level, uint256 expiresAt);
    event KYCRevoked(address indexed account, string reason);
    event KYCUpdated(address indexed account, KYCLevel newLevel);
    event CountryRestricted(string countryCode, bool restricted);
    event KYCDurationUpdated(uint256 oldDuration, uint256 newDuration);

    constructor(address admin) {
        require(admin != address(0), "KYCRegistry: admin is zero address");
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(VERIFIER_ROLE, admin);
    }

    function verifyKYC(
        address account,
        KYCLevel level,
        string calldata countryCode,
        bytes32 documentHash,
        uint256 customDuration
    ) external onlyRole(VERIFIER_ROLE) {
        require(account != address(0), "KYCRegistry: account is zero address");
        require(!restrictedCountries[countryCode], "KYCRegistry: country restricted");
        require(level != KYCLevel.None, "KYCRegistry: invalid level");

        uint256 duration = customDuration > 0 ? customDuration : defaultKYCDuration;
        uint256 expiresAt = block.timestamp + duration;

        _kycData[account] = KYCData({
            isVerified: true,
            level: level,
            verifiedAt: block.timestamp,
            expiresAt: expiresAt,
            countryCode: countryCode,
            documentHash: documentHash
        });

        emit KYCVerified(account, level, expiresAt);
    }

    function revokeKYC(address account, string calldata reason) external onlyRole(VERIFIER_ROLE) {
        require(_kycData[account].isVerified, "KYCRegistry: not verified");

        delete _kycData[account];
        emit KYCRevoked(account, reason);
    }

    function updateKYCLevel(address account, KYCLevel newLevel) external onlyRole(VERIFIER_ROLE) {
        require(_kycData[account].isVerified, "KYCRegistry: not verified");
        require(newLevel != KYCLevel.None, "KYCRegistry: invalid level");

        _kycData[account].level = newLevel;
        emit KYCUpdated(account, newLevel);
    }

    function setCountryRestriction(string calldata countryCode, bool restricted) external onlyRole(DEFAULT_ADMIN_ROLE) {
        restrictedCountries[countryCode] = restricted;
        emit CountryRestricted(countryCode, restricted);
    }

    function setDefaultKYCDuration(uint256 newDuration) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(newDuration >= 30 days, "KYCRegistry: duration too short");
        uint256 oldDuration = defaultKYCDuration;
        defaultKYCDuration = newDuration;
        emit KYCDurationUpdated(oldDuration, newDuration);
    }

    function isVerified(address account) external view returns (bool) {
        KYCData storage data = _kycData[account];
        return data.isVerified && block.timestamp < data.expiresAt;
    }

    function getKYCData(address account) external view returns (KYCData memory) {
        return _kycData[account];
    }

    function getKYCLevel(address account) external view returns (KYCLevel) {
        if (!_kycData[account].isVerified || block.timestamp >= _kycData[account].expiresAt) {
            return KYCLevel.None;
        }
        return _kycData[account].level;
    }

    function batchVerifyKYC(
        address[] calldata accounts,
        KYCLevel level,
        string calldata countryCode,
        bytes32[] calldata documentHashes
    ) external onlyRole(VERIFIER_ROLE) {
        require(accounts.length == documentHashes.length, "KYCRegistry: length mismatch");
        require(!restrictedCountries[countryCode], "KYCRegistry: country restricted");

        uint256 expiresAt = block.timestamp + defaultKYCDuration;

        for (uint256 i = 0; i < accounts.length; i++) {
            if (accounts[i] != address(0)) {
                _kycData[accounts[i]] = KYCData({
                    isVerified: true,
                    level: level,
                    verifiedAt: block.timestamp,
                    expiresAt: expiresAt,
                    countryCode: countryCode,
                    documentHash: documentHashes[i]
                });
                emit KYCVerified(accounts[i], level, expiresAt);
            }
        }
    }
}
