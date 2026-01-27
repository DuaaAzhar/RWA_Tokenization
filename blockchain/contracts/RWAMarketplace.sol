// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title RWAMarketplace
 * @notice Marketplace for trading RWA tokens
 * @dev Supports limit orders, market orders, and auction-based sales
 */
contract RWAMarketplace is AccessControl, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");

    enum OrderType { Sell, Buy }
    enum OrderStatus { Active, Filled, Cancelled, Expired }

    struct Order {
        uint256 orderId;
        address seller;
        address token;
        uint256 amount;
        uint256 pricePerToken;
        uint256 filledAmount;
        OrderType orderType;
        OrderStatus status;
        uint256 createdAt;
        uint256 expiresAt;
    }

    uint256 public orderCount;
    uint256 public platformFee = 250; // 2.5% in basis points
    uint256 public constant MAX_FEE = 1000; // 10% max
    address public feeRecipient;
    address public rwaFactory;

    mapping(uint256 => Order) public orders;
    mapping(address => uint256[]) public userOrders;
    mapping(address => mapping(address => uint256[])) public tokenUserOrders;
    mapping(address => bool) public allowedTokens;

    event OrderCreated(
        uint256 indexed orderId,
        address indexed seller,
        address indexed token,
        uint256 amount,
        uint256 pricePerToken,
        OrderType orderType
    );
    event OrderFilled(
        uint256 indexed orderId,
        address indexed buyer,
        uint256 amount,
        uint256 totalPrice
    );
    event OrderCancelled(uint256 indexed orderId);
    event OrderExpired(uint256 indexed orderId);
    event PlatformFeeUpdated(uint256 oldFee, uint256 newFee);
    event FeeRecipientUpdated(address oldRecipient, address newRecipient);
    event TokenAllowanceUpdated(address token, bool allowed);

    constructor(address admin, address _feeRecipient, address _rwaFactory) {
        require(admin != address(0), "Marketplace: admin is zero address");
        require(_feeRecipient != address(0), "Marketplace: fee recipient is zero address");

        feeRecipient = _feeRecipient;
        rwaFactory = _rwaFactory;

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(OPERATOR_ROLE, admin);
    }

    function createSellOrder(
        address token,
        uint256 amount,
        uint256 pricePerToken,
        uint256 duration
    ) external nonReentrant whenNotPaused returns (uint256) {
        require(amount > 0, "Marketplace: amount must be > 0");
        require(pricePerToken > 0, "Marketplace: price must be > 0");
        require(duration > 0 && duration <= 30 days, "Marketplace: invalid duration");

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        uint256 orderId = orderCount++;
        uint256 expiresAt = block.timestamp + duration;

        orders[orderId] = Order({
            orderId: orderId,
            seller: msg.sender,
            token: token,
            amount: amount,
            pricePerToken: pricePerToken,
            filledAmount: 0,
            orderType: OrderType.Sell,
            status: OrderStatus.Active,
            createdAt: block.timestamp,
            expiresAt: expiresAt
        });

        userOrders[msg.sender].push(orderId);
        tokenUserOrders[token][msg.sender].push(orderId);

        emit OrderCreated(orderId, msg.sender, token, amount, pricePerToken, OrderType.Sell);

        return orderId;
    }

    function createBuyOrder(
        address token,
        uint256 amount,
        uint256 pricePerToken,
        uint256 duration
    ) external payable nonReentrant whenNotPaused returns (uint256) {
        require(amount > 0, "Marketplace: amount must be > 0");
        require(pricePerToken > 0, "Marketplace: price must be > 0");
        require(duration > 0 && duration <= 30 days, "Marketplace: invalid duration");

        uint256 totalPrice = amount * pricePerToken / 1e18;
        require(msg.value >= totalPrice, "Marketplace: insufficient ETH");

        uint256 orderId = orderCount++;
        uint256 expiresAt = block.timestamp + duration;

        orders[orderId] = Order({
            orderId: orderId,
            seller: msg.sender, // buyer in this case
            token: token,
            amount: amount,
            pricePerToken: pricePerToken,
            filledAmount: 0,
            orderType: OrderType.Buy,
            status: OrderStatus.Active,
            createdAt: block.timestamp,
            expiresAt: expiresAt
        });

        userOrders[msg.sender].push(orderId);
        tokenUserOrders[token][msg.sender].push(orderId);

        // Refund excess ETH
        if (msg.value > totalPrice) {
            (bool refundSent, ) = msg.sender.call{value: msg.value - totalPrice}("");
            require(refundSent, "Marketplace: refund failed");
        }

        emit OrderCreated(orderId, msg.sender, token, amount, pricePerToken, OrderType.Buy);

        return orderId;
    }

    function fillSellOrder(uint256 orderId, uint256 amount) external payable nonReentrant whenNotPaused {
        Order storage order = orders[orderId];
        require(order.status == OrderStatus.Active, "Marketplace: order not active");
        require(order.orderType == OrderType.Sell, "Marketplace: not a sell order");
        require(block.timestamp < order.expiresAt, "Marketplace: order expired");

        uint256 availableAmount = order.amount - order.filledAmount;
        require(amount > 0 && amount <= availableAmount, "Marketplace: invalid amount");

        uint256 totalPrice = (amount * order.pricePerToken) / 1e18;
        require(msg.value >= totalPrice, "Marketplace: insufficient ETH");

        uint256 fee = (totalPrice * platformFee) / 10000;
        uint256 sellerProceeds = totalPrice - fee;

        order.filledAmount += amount;
        if (order.filledAmount == order.amount) {
            order.status = OrderStatus.Filled;
        }

        // Transfer tokens to buyer
        IERC20(order.token).safeTransfer(msg.sender, amount);

        // Transfer ETH to seller
        (bool sellerSent, ) = order.seller.call{value: sellerProceeds}("");
        require(sellerSent, "Marketplace: seller transfer failed");

        // Transfer fee
        if (fee > 0) {
            (bool feeSent, ) = feeRecipient.call{value: fee}("");
            require(feeSent, "Marketplace: fee transfer failed");
        }

        // Refund excess ETH
        if (msg.value > totalPrice) {
            (bool refundSent, ) = msg.sender.call{value: msg.value - totalPrice}("");
            require(refundSent, "Marketplace: refund failed");
        }

        emit OrderFilled(orderId, msg.sender, amount, totalPrice);
    }

    function fillBuyOrder(uint256 orderId, uint256 amount) external nonReentrant whenNotPaused {
        Order storage order = orders[orderId];
        require(order.status == OrderStatus.Active, "Marketplace: order not active");
        require(order.orderType == OrderType.Buy, "Marketplace: not a buy order");
        require(block.timestamp < order.expiresAt, "Marketplace: order expired");

        uint256 availableAmount = order.amount - order.filledAmount;
        require(amount > 0 && amount <= availableAmount, "Marketplace: invalid amount");

        uint256 totalPrice = (amount * order.pricePerToken) / 1e18;
        uint256 fee = (totalPrice * platformFee) / 10000;
        uint256 sellerProceeds = totalPrice - fee;

        // Transfer tokens from seller to buyer
        IERC20(order.token).safeTransferFrom(msg.sender, order.seller, amount);

        order.filledAmount += amount;
        if (order.filledAmount == order.amount) {
            order.status = OrderStatus.Filled;
        }

        // Transfer ETH to seller
        (bool sellerSent, ) = msg.sender.call{value: sellerProceeds}("");
        require(sellerSent, "Marketplace: seller transfer failed");

        // Transfer fee
        if (fee > 0) {
            (bool feeSent, ) = feeRecipient.call{value: fee}("");
            require(feeSent, "Marketplace: fee transfer failed");
        }

        emit OrderFilled(orderId, order.seller, amount, totalPrice);
    }

    function cancelOrder(uint256 orderId) external nonReentrant {
        Order storage order = orders[orderId];
        require(order.seller == msg.sender || hasRole(OPERATOR_ROLE, msg.sender), "Marketplace: not authorized");
        require(order.status == OrderStatus.Active, "Marketplace: order not active");

        order.status = OrderStatus.Cancelled;

        uint256 remainingAmount = order.amount - order.filledAmount;

        if (order.orderType == OrderType.Sell && remainingAmount > 0) {
            IERC20(order.token).safeTransfer(order.seller, remainingAmount);
        } else if (order.orderType == OrderType.Buy && remainingAmount > 0) {
            uint256 refundAmount = (remainingAmount * order.pricePerToken) / 1e18;
            (bool sent, ) = order.seller.call{value: refundAmount}("");
            require(sent, "Marketplace: refund failed");
        }

        emit OrderCancelled(orderId);
    }

    function setPlatformFee(uint256 newFee) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(newFee <= MAX_FEE, "Marketplace: fee too high");
        uint256 oldFee = platformFee;
        platformFee = newFee;
        emit PlatformFeeUpdated(oldFee, newFee);
    }

    function setFeeRecipient(address newRecipient) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(newRecipient != address(0), "Marketplace: zero address");
        address oldRecipient = feeRecipient;
        feeRecipient = newRecipient;
        emit FeeRecipientUpdated(oldRecipient, newRecipient);
    }

    function pause() external onlyRole(OPERATOR_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(OPERATOR_ROLE) {
        _unpause();
    }

    function getOrder(uint256 orderId) external view returns (Order memory) {
        return orders[orderId];
    }

    function getUserOrders(address user) external view returns (uint256[] memory) {
        return userOrders[user];
    }

    function getActiveOrders(address token, uint256 limit, uint256 offset) external view returns (Order[] memory) {
        uint256 count = 0;
        for (uint256 i = offset; i < orderCount && count < limit; i++) {
            if (orders[i].token == token && orders[i].status == OrderStatus.Active && block.timestamp < orders[i].expiresAt) {
                count++;
            }
        }

        Order[] memory result = new Order[](count);
        uint256 index = 0;
        for (uint256 i = offset; i < orderCount && index < count; i++) {
            if (orders[i].token == token && orders[i].status == OrderStatus.Active && block.timestamp < orders[i].expiresAt) {
                result[index] = orders[i];
                index++;
            }
        }

        return result;
    }
}
