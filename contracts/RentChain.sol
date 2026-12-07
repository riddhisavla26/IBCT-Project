// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title RentChain rental agreement, rent payment and deposit escrow ledger
/// @notice Stores only public, non-sensitive references and hashes. Legal identity,
/// property ownership, damage assessment and enforceability remain off-chain matters.
contract RentChain is AccessControl, ReentrancyGuard {
    bytes32 public constant RESOLVER_ROLE = keccak256("RESOLVER_ROLE");
    uint64 public constant LANDLORD_SETTLEMENT_TIMEOUT = 30 days;

    enum AgreementStatus { Proposed, Active, Completed, Cancelled, Disputed }
    enum DepositStatus { Unfunded, Held, SettlementProposed, Approved, Distributed, Disputed }

    struct Agreement {
        uint256 id;
        address landlord;
        address tenant;
        bytes32 propertyRefId;
        uint256 monthlyRent;
        uint256 securityDeposit;
        uint64 rentalStart;
        uint64 rentalEnd;
        uint32 paymentInterval;
        uint8 rentDueDay;
        bytes32 documentHash;
        AgreementStatus status;
        DepositStatus depositStatus;
        uint256 totalRentCollected;
        uint64 createdAt;
    }

    struct Payment {
        uint32 period;
        uint256 amount;
        uint64 paidAt;
        bytes32 transactionRef;
    }

    struct Settlement {
        uint256 tenantRefund;
        uint256 landlordDeduction;
        uint64 proposedAt;
    }

    uint256 public nextAgreementId = 1;
    mapping(uint256 => Agreement) private _agreements;
    mapping(uint256 => Payment[]) private _payments;
    mapping(uint256 => mapping(uint32 => bool)) public rentPaidForPeriod;
    mapping(uint256 => Settlement) public settlements;
    mapping(address => uint256[]) private _landlordAgreementIds;
    mapping(address => uint256[]) private _tenantAgreementIds;
    mapping(address => uint256) public withdrawableBalance;

    event AgreementCreated(uint256 indexed agreementId, address indexed landlord, address indexed tenant, bytes32 propertyRefId, bytes32 documentHash);
    event AgreementAccepted(uint256 indexed agreementId, address indexed tenant, uint256 depositAmount);
    event AgreementRejected(uint256 indexed agreementId, address indexed tenant);
    event AgreementCancelled(uint256 indexed agreementId, address indexed actor);
    event RentPaid(uint256 indexed agreementId, uint32 indexed period, address indexed tenant, uint256 amount, bytes32 transactionRef);
    event DepositSettlementProposed(uint256 indexed agreementId, uint256 tenantRefund, uint256 landlordDeduction);
    event DepositSettlementApproved(uint256 indexed agreementId, address indexed tenant);
    event DepositSettlementFinalized(uint256 indexed agreementId, uint256 tenantRefund, uint256 landlordDeduction);
    event DisputeRaised(uint256 indexed agreementId, address indexed actor);
    event DisputeResolved(uint256 indexed agreementId, address indexed resolver, uint256 tenantRefund, uint256 landlordDeduction);
    event Withdrawal(address indexed recipient, uint256 amount);

    error AgreementNotFound();
    error Unauthorized();
    error InvalidAddress();
    error InvalidTerms();
    error InvalidState();
    error IncorrectValue();
    error InvalidPeriod();
    error AlreadyPaid();
    error TooEarly();
    error NothingToWithdraw();
    error TransferFailed();

    constructor(address resolver) {
        if (resolver == address(0)) revert InvalidAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(RESOLVER_ROLE, resolver);
    }

    modifier existing(uint256 agreementId) {
        if (_agreements[agreementId].id == 0) revert AgreementNotFound();
        _;
    }

    /// @notice Proposes immutable rental terms to one designated tenant.
    /// @param propertyRefId Hash/reference for off-chain property metadata, not a private address.
    /// @param documentHash Keccak-256 hash of the exact canonical agreement document.
    function createAgreement(
        address tenant,
        bytes32 propertyRefId,
        uint256 monthlyRent,
        uint256 securityDeposit,
        uint64 rentalStart,
        uint64 rentalEnd,
        uint32 paymentInterval,
        uint8 rentDueDay,
        bytes32 documentHash
    ) external returns (uint256 agreementId) {
        if (tenant == address(0) || tenant == msg.sender) revert InvalidAddress();
        if (
            propertyRefId == bytes32(0) || documentHash == bytes32(0) ||
            monthlyRent == 0 || securityDeposit == 0 ||
            rentalStart < block.timestamp || rentalEnd <= rentalStart ||
            paymentInterval == 0 || rentDueDay == 0 || rentDueDay > 28
        ) revert InvalidTerms();

        agreementId = nextAgreementId++;
        _agreements[agreementId] = Agreement({
            id: agreementId,
            landlord: msg.sender,
            tenant: tenant,
            propertyRefId: propertyRefId,
            monthlyRent: monthlyRent,
            securityDeposit: securityDeposit,
            rentalStart: rentalStart,
            rentalEnd: rentalEnd,
            paymentInterval: paymentInterval,
            rentDueDay: rentDueDay,
            documentHash: documentHash,
            status: AgreementStatus.Proposed,
            depositStatus: DepositStatus.Unfunded,
            totalRentCollected: 0,
            createdAt: uint64(block.timestamp)
        });
        _landlordAgreementIds[msg.sender].push(agreementId);
        _tenantAgreementIds[tenant].push(agreementId);
        emit AgreementCreated(agreementId, msg.sender, tenant, propertyRefId, documentHash);
    }

    /// @notice Accepts the terms and atomically funds the exact security deposit.
    function acceptAgreement(uint256 agreementId) external payable existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (msg.sender != agreement.tenant) revert Unauthorized();
        if (agreement.status != AgreementStatus.Proposed) revert InvalidState();
        if (block.timestamp >= agreement.rentalEnd) revert TooEarly();
        if (msg.value != agreement.securityDeposit) revert IncorrectValue();
        agreement.status = AgreementStatus.Active;
        agreement.depositStatus = DepositStatus.Held;
        emit AgreementAccepted(agreementId, msg.sender, msg.value);
    }

    /// @notice Rejects a proposed agreement. No funds are held at this stage.
    function rejectAgreement(uint256 agreementId) external existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (msg.sender != agreement.tenant) revert Unauthorized();
        if (agreement.status != AgreementStatus.Proposed) revert InvalidState();
        agreement.status = AgreementStatus.Cancelled;
        emit AgreementRejected(agreementId, msg.sender);
    }

    /// @notice Pays exactly one due rent period and credits the landlord for withdrawal.
    /// @param period Zero-based period identifier; a future or duplicate period is rejected.
    function payRent(uint256 agreementId, uint32 period) external payable existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (msg.sender != agreement.tenant) revert Unauthorized();
        if (agreement.status != AgreementStatus.Active) revert InvalidState();
        if (block.timestamp < agreement.rentalStart || block.timestamp > agreement.rentalEnd) revert TooEarly();
        uint256 periodStart = uint256(agreement.rentalStart) + uint256(period) * agreement.paymentInterval;
        if (periodStart > block.timestamp || periodStart >= agreement.rentalEnd) revert InvalidPeriod();
        if (rentPaidForPeriod[agreementId][period]) revert AlreadyPaid();
        if (msg.value != agreement.monthlyRent) revert IncorrectValue();

        rentPaidForPeriod[agreementId][period] = true;
        agreement.totalRentCollected += msg.value;
        withdrawableBalance[agreement.landlord] += msg.value;
        bytes32 transactionRef = keccak256(abi.encodePacked(agreementId, period, msg.sender, block.number));
        _payments[agreementId].push(Payment(period, msg.value, uint64(block.timestamp), transactionRef));
        emit RentPaid(agreementId, period, msg.sender, msg.value, transactionRef);
    }

    /// @notice Proposes a complete split of the held deposit after the rental end.
    function proposeDepositSettlement(uint256 agreementId, uint256 tenantRefund, uint256 landlordDeduction) external existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (msg.sender != agreement.landlord) revert Unauthorized();
        if (agreement.status != AgreementStatus.Active || agreement.depositStatus != DepositStatus.Held) revert InvalidState();
        if (block.timestamp < agreement.rentalEnd) revert TooEarly();
        if (tenantRefund + landlordDeduction != agreement.securityDeposit) revert InvalidTerms();
        settlements[agreementId] = Settlement(tenantRefund, landlordDeduction, uint64(block.timestamp));
        agreement.depositStatus = DepositStatus.SettlementProposed;
        emit DepositSettlementProposed(agreementId, tenantRefund, landlordDeduction);
    }

    /// @notice Records tenant approval; allocation occurs in a separate finalization call.
    function approveDepositSettlement(uint256 agreementId) external existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (msg.sender != agreement.tenant) revert Unauthorized();
        if (agreement.status != AgreementStatus.Active || agreement.depositStatus != DepositStatus.SettlementProposed) revert InvalidState();
        agreement.depositStatus = DepositStatus.Approved;
        emit DepositSettlementApproved(agreementId, msg.sender);
    }

    /// @notice Finalizes an approved split into pull-payment balances; callable by anyone.
    function finalizeDepositSettlement(uint256 agreementId) external existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (agreement.status != AgreementStatus.Active || agreement.depositStatus != DepositStatus.Approved) revert InvalidState();
        Settlement memory settlement = settlements[agreementId];
        _allocateSettlement(agreement, settlement.tenantRefund, settlement.landlordDeduction);
        emit DepositSettlementFinalized(agreementId, settlement.tenantRefund, settlement.landlordDeduction);
    }

    /// @notice Raises a dispute after the tenancy ends, freezing ordinary settlement actions.
    function raiseDispute(uint256 agreementId) external existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (msg.sender != agreement.landlord && msg.sender != agreement.tenant) revert Unauthorized();
        if (agreement.status != AgreementStatus.Active) revert InvalidState();
        if (block.timestamp < agreement.rentalEnd) revert TooEarly();
        if (agreement.depositStatus != DepositStatus.Held && agreement.depositStatus != DepositStatus.SettlementProposed) revert InvalidState();
        agreement.status = AgreementStatus.Disputed;
        agreement.depositStatus = DepositStatus.Disputed;
        emit DisputeRaised(agreementId, msg.sender);
    }

    /// @notice Resolver allocates only the recorded escrow; it cannot charge extra or assess real-world facts on-chain.
    function resolveDispute(uint256 agreementId, uint256 tenantRefund, uint256 landlordDeduction) external onlyRole(RESOLVER_ROLE) existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (agreement.status != AgreementStatus.Disputed || agreement.depositStatus != DepositStatus.Disputed) revert InvalidState();
        if (tenantRefund + landlordDeduction != agreement.securityDeposit) revert InvalidTerms();
        settlements[agreementId] = Settlement(tenantRefund, landlordDeduction, uint64(block.timestamp));
        _allocateSettlement(agreement, tenantRefund, landlordDeduction);
        emit DisputeResolved(agreementId, msg.sender, tenantRefund, landlordDeduction);
    }

    /// @notice Cancels a proposal by its landlord, or an accepted agreement before it starts by either party.
    function cancelAgreement(uint256 agreementId) external existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (agreement.status == AgreementStatus.Proposed) {
            if (msg.sender != agreement.landlord) revert Unauthorized();
            agreement.status = AgreementStatus.Cancelled;
        } else if (agreement.status == AgreementStatus.Active && block.timestamp < agreement.rentalStart) {
            if (msg.sender != agreement.landlord && msg.sender != agreement.tenant) revert Unauthorized();
            agreement.status = AgreementStatus.Cancelled;
            agreement.depositStatus = DepositStatus.Distributed;
            withdrawableBalance[agreement.tenant] += agreement.securityDeposit;
        } else {
            revert InvalidState();
        }
        emit AgreementCancelled(agreementId, msg.sender);
    }

    /// @notice Lets the tenant recover all escrow if the landlord takes no settlement action for 30 days after end.
    function claimDepositAfterLandlordTimeout(uint256 agreementId) external existing(agreementId) {
        Agreement storage agreement = _agreements[agreementId];
        if (msg.sender != agreement.tenant) revert Unauthorized();
        if (agreement.status != AgreementStatus.Active || agreement.depositStatus != DepositStatus.Held) revert InvalidState();
        if (block.timestamp < uint256(agreement.rentalEnd) + LANDLORD_SETTLEMENT_TIMEOUT) revert TooEarly();
        _allocateSettlement(agreement, agreement.securityDeposit, 0);
        emit DepositSettlementFinalized(agreementId, agreement.securityDeposit, 0);
    }

    /// @notice Withdraws the caller's credited rent, refund or deduction using CEI and reentrancy protection.
    function withdraw() external nonReentrant {
        uint256 amount = withdrawableBalance[msg.sender];
        if (amount == 0) revert NothingToWithdraw();
        withdrawableBalance[msg.sender] = 0;
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        if (!success) revert TransferFailed();
        emit Withdrawal(msg.sender, amount);
    }

    /// @notice Returns one agreement's public on-chain metadata.
    function getAgreement(uint256 agreementId) external view existing(agreementId) returns (Agreement memory) {
        return _agreements[agreementId];
    }

    /// @notice Returns the lifecycle status without returning the complete struct.
    function getAgreementStatus(uint256 agreementId) external view existing(agreementId) returns (AgreementStatus) {
        return _agreements[agreementId].status;
    }

    /// @notice Returns the bounded payment history for a single agreement.
    function getPaymentHistory(uint256 agreementId) external view existing(agreementId) returns (Payment[] memory) {
        return _payments[agreementId];
    }

    /// @notice Returns agreement IDs created by a landlord.
    function getLandlordAgreementIds(address landlord) external view returns (uint256[] memory) {
        return _landlordAgreementIds[landlord];
    }

    /// @notice Returns agreement IDs addressed to a tenant.
    function getTenantAgreementIds(address tenant) external view returns (uint256[] memory) {
        return _tenantAgreementIds[tenant];
    }

    /// @notice Returns the zero-based current payment period, capped by rental duration.
    function currentPaymentPeriod(uint256 agreementId) external view existing(agreementId) returns (uint32) {
        Agreement storage agreement = _agreements[agreementId];
        if (block.timestamp < agreement.rentalStart) return 0;
        uint256 period = (block.timestamp - agreement.rentalStart) / agreement.paymentInterval;
        uint256 maxPeriod = (agreement.rentalEnd - agreement.rentalStart - 1) / agreement.paymentInterval;
        if (period > maxPeriod) period = maxPeriod;
        return uint32(period);
    }

    function _allocateSettlement(Agreement storage agreement, uint256 tenantRefund, uint256 landlordDeduction) private {
        agreement.status = AgreementStatus.Completed;
        agreement.depositStatus = DepositStatus.Distributed;
        withdrawableBalance[agreement.tenant] += tenantRefund;
        withdrawableBalance[agreement.landlord] += landlordDeduction;
    }

    receive() external payable { revert IncorrectValue(); }
}
