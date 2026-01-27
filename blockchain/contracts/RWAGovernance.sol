// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title RWAGovernance
 * @notice DAO Governance for RWA platform decisions
 * @dev Supports proposal creation, voting, and execution
 */
contract RWAGovernance is AccessControl, ReentrancyGuard {
    bytes32 public constant EXECUTOR_ROLE = keccak256("EXECUTOR_ROLE");

    enum ProposalState { Pending, Active, Cancelled, Defeated, Succeeded, Queued, Executed, Expired }
    enum VoteType { Against, For, Abstain }

    struct Proposal {
        uint256 id;
        address proposer;
        string title;
        string description;
        address[] targets;
        uint256[] values;
        bytes[] calldatas;
        uint256 startBlock;
        uint256 endBlock;
        uint256 forVotes;
        uint256 againstVotes;
        uint256 abstainVotes;
        bool cancelled;
        bool executed;
        uint256 eta; // Execution time
    }

    struct Receipt {
        bool hasVoted;
        VoteType voteType;
        uint256 votes;
    }

    IERC20 public governanceToken;

    uint256 public proposalCount;
    uint256 public votingDelay = 1; // 1 block
    uint256 public votingPeriod = 45818; // ~1 week at 13.2s/block
    uint256 public proposalThreshold; // Min tokens to create proposal
    uint256 public quorumVotes; // Min votes for proposal to pass
    uint256 public timelockDelay = 2 days;

    mapping(uint256 => Proposal) public proposals;
    mapping(uint256 => mapping(address => Receipt)) public receipts;
    mapping(address => uint256) public latestProposalIds;

    event ProposalCreated(
        uint256 indexed proposalId,
        address indexed proposer,
        string title,
        uint256 startBlock,
        uint256 endBlock
    );
    event VoteCast(address indexed voter, uint256 indexed proposalId, VoteType voteType, uint256 votes);
    event ProposalCancelled(uint256 indexed proposalId);
    event ProposalQueued(uint256 indexed proposalId, uint256 eta);
    event ProposalExecuted(uint256 indexed proposalId);
    event GovernanceParametersUpdated(uint256 votingDelay, uint256 votingPeriod, uint256 proposalThreshold);

    constructor(
        address _governanceToken,
        uint256 _proposalThreshold,
        uint256 _quorumVotes,
        address admin
    ) {
        require(_governanceToken != address(0), "Governance: invalid token");
        require(admin != address(0), "Governance: invalid admin");

        governanceToken = IERC20(_governanceToken);
        proposalThreshold = _proposalThreshold;
        quorumVotes = _quorumVotes;

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(EXECUTOR_ROLE, admin);
    }

    function propose(
        string calldata title,
        string calldata description,
        address[] calldata targets,
        uint256[] calldata values,
        bytes[] calldata calldatas
    ) external returns (uint256) {
        require(
            governanceToken.balanceOf(msg.sender) >= proposalThreshold,
            "Governance: below proposal threshold"
        );
        require(targets.length == values.length && targets.length == calldatas.length, "Governance: length mismatch");
        require(targets.length > 0, "Governance: empty proposal");

        uint256 latestProposalId = latestProposalIds[msg.sender];
        if (latestProposalId != 0) {
            ProposalState state = getProposalState(latestProposalId);
            require(
                state != ProposalState.Active && state != ProposalState.Pending,
                "Governance: active proposal exists"
            );
        }

        uint256 proposalId = ++proposalCount;
        uint256 startBlock = block.number + votingDelay;
        uint256 endBlock = startBlock + votingPeriod;

        proposals[proposalId] = Proposal({
            id: proposalId,
            proposer: msg.sender,
            title: title,
            description: description,
            targets: targets,
            values: values,
            calldatas: calldatas,
            startBlock: startBlock,
            endBlock: endBlock,
            forVotes: 0,
            againstVotes: 0,
            abstainVotes: 0,
            cancelled: false,
            executed: false,
            eta: 0
        });

        latestProposalIds[msg.sender] = proposalId;

        emit ProposalCreated(proposalId, msg.sender, title, startBlock, endBlock);

        return proposalId;
    }

    function castVote(uint256 proposalId, VoteType voteType) external nonReentrant {
        require(getProposalState(proposalId) == ProposalState.Active, "Governance: voting closed");

        Receipt storage receipt = receipts[proposalId][msg.sender];
        require(!receipt.hasVoted, "Governance: already voted");

        uint256 votes = governanceToken.balanceOf(msg.sender);
        require(votes > 0, "Governance: no voting power");

        Proposal storage proposal = proposals[proposalId];

        if (voteType == VoteType.For) {
            proposal.forVotes += votes;
        } else if (voteType == VoteType.Against) {
            proposal.againstVotes += votes;
        } else {
            proposal.abstainVotes += votes;
        }

        receipt.hasVoted = true;
        receipt.voteType = voteType;
        receipt.votes = votes;

        emit VoteCast(msg.sender, proposalId, voteType, votes);
    }

    function queue(uint256 proposalId) external {
        require(getProposalState(proposalId) == ProposalState.Succeeded, "Governance: not succeeded");

        Proposal storage proposal = proposals[proposalId];
        uint256 eta = block.timestamp + timelockDelay;
        proposal.eta = eta;

        emit ProposalQueued(proposalId, eta);
    }

    function execute(uint256 proposalId) external payable onlyRole(EXECUTOR_ROLE) nonReentrant {
        require(getProposalState(proposalId) == ProposalState.Queued, "Governance: not queued");

        Proposal storage proposal = proposals[proposalId];
        require(block.timestamp >= proposal.eta, "Governance: timelock not passed");

        proposal.executed = true;

        for (uint256 i = 0; i < proposal.targets.length; i++) {
            (bool success, ) = proposal.targets[i].call{value: proposal.values[i]}(proposal.calldatas[i]);
            require(success, "Governance: execution failed");
        }

        emit ProposalExecuted(proposalId);
    }

    function cancel(uint256 proposalId) external {
        Proposal storage proposal = proposals[proposalId];
        require(
            msg.sender == proposal.proposer || hasRole(DEFAULT_ADMIN_ROLE, msg.sender),
            "Governance: not authorized"
        );

        ProposalState state = getProposalState(proposalId);
        require(
            state != ProposalState.Executed && state != ProposalState.Cancelled,
            "Governance: cannot cancel"
        );

        proposal.cancelled = true;

        emit ProposalCancelled(proposalId);
    }

    function getProposalState(uint256 proposalId) public view returns (ProposalState) {
        require(proposalId > 0 && proposalId <= proposalCount, "Governance: invalid proposal");

        Proposal storage proposal = proposals[proposalId];

        if (proposal.cancelled) {
            return ProposalState.Cancelled;
        }

        if (proposal.executed) {
            return ProposalState.Executed;
        }

        if (block.number < proposal.startBlock) {
            return ProposalState.Pending;
        }

        if (block.number <= proposal.endBlock) {
            return ProposalState.Active;
        }

        if (proposal.forVotes <= proposal.againstVotes || proposal.forVotes < quorumVotes) {
            return ProposalState.Defeated;
        }

        if (proposal.eta == 0) {
            return ProposalState.Succeeded;
        }

        if (block.timestamp >= proposal.eta + 14 days) {
            return ProposalState.Expired;
        }

        return ProposalState.Queued;
    }

    function setGovernanceParameters(
        uint256 _votingDelay,
        uint256 _votingPeriod,
        uint256 _proposalThreshold
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        votingDelay = _votingDelay;
        votingPeriod = _votingPeriod;
        proposalThreshold = _proposalThreshold;
        emit GovernanceParametersUpdated(_votingDelay, _votingPeriod, _proposalThreshold);
    }

    function setQuorumVotes(uint256 _quorumVotes) external onlyRole(DEFAULT_ADMIN_ROLE) {
        quorumVotes = _quorumVotes;
    }

    function setTimelockDelay(uint256 _timelockDelay) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(_timelockDelay >= 1 days, "Governance: delay too short");
        timelockDelay = _timelockDelay;
    }

    function getProposal(uint256 proposalId) external view returns (Proposal memory) {
        return proposals[proposalId];
    }

    function getReceipt(uint256 proposalId, address voter) external view returns (Receipt memory) {
        return receipts[proposalId][voter];
    }

    function getProposalCount() external view returns (uint256) {
        return proposalCount;
    }
}
