// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract ColdChain {
    enum Status {
        None,
        InTransit,
        Quarantined,
        Delivered
    }

    struct Lot {
        address laboratory;
        Status status;
        int256 temperatureCelsius;
        uint256 readingCount;
    }

    error InvalidAddress();
    error LotNotFound(uint256 lotId);
    error LotAlreadyExists(uint256 lotId);
    error OnlyLaboratory(address caller);
    error OnlyHospital(address caller);
    error InvalidSignature();
    error NonceAlreadyUsed(uint256 nonce);
    error InvalidLotState(uint8 currentState);
    error LotIsQuarantined(uint256 lotId);

    address public immutable laboratory;
    address public immutable transporter;
    address public immutable hospital;

    mapping(uint256 => Lot) public lots;
    mapping(uint256 => mapping(uint256 => bool)) public nonceUsed;

    event LotCreated(uint256 indexed lotId, address transporter, address hospital);
    event TemperatureRecorded(uint256 indexed lotId, int256 temperatureCelsius, uint256 nonce, address signer);
    event TemperatureAlert(uint256 indexed lotId, int256 temperatureCelsius, uint256 nonce);
    event LotDelivered(uint256 indexed lotId, address hospital);

    constructor(address transporter_, address hospital_) {
        if (transporter_ == address(0) || hospital_ == address(0)) revert InvalidAddress();
        laboratory = msg.sender;
        transporter = transporter_;
        hospital = hospital_;
    }

    function createLot(uint256 lotId) external {
        if (msg.sender != laboratory) revert OnlyLaboratory(msg.sender);
        if (lots[lotId].laboratory != address(0)) revert LotAlreadyExists(lotId);
        lots[lotId] = Lot(laboratory, Status.InTransit, 0, 0);
        emit LotCreated(lotId, transporter, hospital);
    }

    function recordReading(
        uint256 lotId,
        int256 temperatureCelsius,
        uint256 nonce,
        bytes calldata signature
    ) external {
        Lot storage lot = lots[lotId];
        if (lot.laboratory == address(0)) revert LotNotFound(lotId);
        if (lot.status == Status.Delivered) revert InvalidLotState(uint8(lot.status));
        if (nonceUsed[lotId][nonce]) revert NonceAlreadyUsed(nonce);

        bytes32 payload = keccak256(abi.encode(lotId, temperatureCelsius, nonce, address(this)));
        address signedBy = _recoverSigner(payload, signature);
        if (signedBy != laboratory) revert OnlyLaboratory(signedBy);

        nonceUsed[lotId][nonce] = true;
        lot.temperatureCelsius = temperatureCelsius;
        lot.readingCount += 1;
        if (temperatureCelsius < 2 || temperatureCelsius > 8) {
            lot.status = Status.Quarantined;
            emit TemperatureAlert(lotId, temperatureCelsius, nonce);
        }
        emit TemperatureRecorded(lotId, temperatureCelsius, nonce, signedBy);
    }

    function deliver(uint256 lotId) external {
        Lot storage lot = lots[lotId];
        if (lot.laboratory == address(0)) revert LotNotFound(lotId);
        if (msg.sender != hospital) revert OnlyHospital(msg.sender);
        if (lot.status == Status.Quarantined) revert LotIsQuarantined(lotId);
        if (lot.status != Status.InTransit) revert InvalidLotState(uint8(lot.status));
        lot.status = Status.Delivered;
        emit LotDelivered(lotId, hospital);
    }

    function lotStatus(uint256 lotId) external view returns (Status status, int256 temperature, uint256 readings) {
        Lot storage lot = lots[lotId];
        if (lot.laboratory == address(0)) revert LotNotFound(lotId);
        return (lot.status, lot.temperatureCelsius, lot.readingCount);
    }

    function _recoverSigner(bytes32 hash, bytes calldata signature) private pure returns (address signer) {
        if (signature.length != 65) revert InvalidSignature();
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 0x20))
            v := byte(0, calldataload(add(signature.offset, 0x40)))
        }
        if (v < 27) v += 27;
        if (v != 27 && v != 28) revert InvalidSignature();
        if (uint256(s) > 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0) {
            revert InvalidSignature();
        }
        bytes32 digest = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", hash));
        signer = ecrecover(digest, v, r, s);
        if (signer == address(0)) revert InvalidSignature();
    }
}

contract HoneyLot {
    struct TestResult {
        uint256 humidity;
        uint256 hmf;
        int256 deltaCarbon;
        bool approved;
        bytes32 reportId;
        bool exists;
    }

    error InvalidAddress();
    error OnlyLaboratory(address caller);
    error ResultAlreadyExists(uint256 lotId);
    error NonceAlreadyUsed(uint256 nonce);
    error InvalidSignature();
    error LotNotFound(uint256 lotId);

    uint256 public constant MAX_HUMIDITY = 2000;
    uint256 public constant MAX_HMF = 4000;
    int256 public constant MAX_DELTA_CARBON = -245;

    address public immutable cooperative;
    address public immutable laboratory;
    address public immutable buyer;

    mapping(uint256 => TestResult) public results;
    mapping(uint256 => mapping(uint256 => bool)) public nonceUsed;

    event TestResultIssued(uint256 indexed lotId, bool approved, address laboratory);
    event CertificateIssued(uint256 indexed lotId, bool approved, bytes32 reportId);

    constructor(address laboratory_, address buyer_) {
        if (laboratory_ == address(0) || buyer_ == address(0) || laboratory_ == buyer_) revert InvalidAddress();
        cooperative = msg.sender;
        laboratory = laboratory_;
        buyer = buyer_;
    }

    function issueResult(
        uint256 lotId,
        uint256 humidity,
        uint256 hmf,
        int256 deltaCarbon,
        bytes32 reportId,
        uint256 nonce,
        bytes calldata signature
    ) external {
        if (msg.sender != laboratory) revert OnlyLaboratory(msg.sender);
        if (results[lotId].exists) revert ResultAlreadyExists(lotId);
        if (nonceUsed[lotId][nonce]) revert NonceAlreadyUsed(nonce);

        bytes32 payload = keccak256(
            abi.encode(lotId, humidity, hmf, deltaCarbon, reportId, nonce, address(this))
        );
        if (_recoverSigner(payload, signature) != laboratory) revert InvalidSignature();

        nonceUsed[lotId][nonce] = true;
        bool approved = humidity <= MAX_HUMIDITY && hmf <= MAX_HMF && deltaCarbon <= MAX_DELTA_CARBON;
        results[lotId] = TestResult(humidity, hmf, deltaCarbon, approved, reportId, true);
        emit TestResultIssued(lotId, approved, laboratory);
        if (approved) emit CertificateIssued(lotId, true, reportId);
    }

    function certificate(uint256 lotId) external view returns (bool approved, bytes32 reportId) {
        TestResult storage result = results[lotId];
        if (!result.exists) revert LotNotFound(lotId);
        return (result.approved, result.reportId);
    }

    function viewResult(uint256 lotId)
        external
        view
        returns (uint256 humidity, uint256 hmf, int256 deltaCarbon, bool approved, bytes32 reportId, bool exists)
    {
        TestResult storage result = results[lotId];
        return (
            result.humidity,
            result.hmf,
            result.deltaCarbon,
            result.approved,
            result.reportId,
            result.exists
        );
    }

    function _recoverSigner(bytes32 hash, bytes calldata signature) private pure returns (address signer) {
        if (signature.length != 65) revert InvalidSignature();
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 0x20))
            v := byte(0, calldataload(add(signature.offset, 0x40)))
        }
        if (v < 27) v += 27;
        if (v != 27 && v != 28) revert InvalidSignature();
        if (uint256(s) > 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0) {
            revert InvalidSignature();
        }
        bytes32 digest = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", hash));
        signer = ecrecover(digest, v, r, s);
        if (signer == address(0)) revert InvalidSignature();
    }
}

contract CommunityVote {
    error OnlyOrganizer(address caller);
    error WrongProcess(uint256 expected, uint256 received);
    error ProcessIsClosed(uint256 processId);
    error VoteAlreadyCast(bytes32 nullifier);
    error OutsideCensus();
    error InvalidSignature();
    error InvalidOption(uint256 option);
    error InvalidCandidates();

    address public immutable organizer;
    bytes32 public immutable censusRoot;
    uint256 public immutable processId;
    bool public closed;
    uint256 public totalVotes;

    string[] private candidates;
    mapping(bytes32 => bool) public usedNullifier;
    mapping(uint256 => uint256) private counts;

    event CandidatesRegistered(string[] candidates);
    event VoteCounted(uint256 indexed processId, uint256 option);
    event ProcessClosed(uint256 indexed processId);

    constructor(bytes32 censusRoot_, uint256 processId_, string[] memory candidates_) {
        if (censusRoot_ == bytes32(0) || candidates_.length == 0 || candidates_.length > 8) {
            revert InvalidCandidates();
        }
        for (uint256 i = 0; i < candidates_.length; i++) {
            if (bytes(candidates_[i]).length == 0) revert InvalidCandidates();
        }
        organizer = msg.sender;
        censusRoot = censusRoot_;
        processId = processId_;
        candidates = candidates_;
        emit CandidatesRegistered(candidates_);
    }

    function close() external {
        if (msg.sender != organizer) revert OnlyOrganizer(msg.sender);
        if (closed) revert ProcessIsClosed(processId);
        closed = true;
        emit ProcessClosed(processId);
    }

    function castVote(uint256 processId_, bytes32[] calldata proof, uint256 option, bytes calldata signature) external {
        if (processId_ != processId) revert WrongProcess(processId, processId_);
        if (closed) revert ProcessIsClosed(processId);
        if (option >= candidates.length) revert InvalidOption(option);

        bytes32 ballot = keccak256(abi.encode(processId_, option, address(this)));
        address voter = _recoverSigner(ballot, signature);
        bytes32 nullifier = nullifierFor(voter);
        if (usedNullifier[nullifier]) revert VoteAlreadyCast(nullifier);

        bytes32 leaf = keccak256(abi.encodePacked(voter));
        if (!_verifyProof(proof, leaf, censusRoot)) revert OutsideCensus();

        usedNullifier[nullifier] = true;
        counts[option] += 1;
        totalVotes += 1;
        emit VoteCounted(processId_, option);
    }

    function nullifierFor(address voter) public view returns (bytes32) {
        return keccak256(abi.encode(processId, voter));
    }

    function candidatesAt(uint256 index) external view returns (string memory) {
        return candidates[index];
    }

    function candidateCount() external view returns (uint256) {
        return candidates.length;
    }

    function getCandidates() external view returns (string[] memory) {
        return candidates;
    }

    function results() external view returns (uint256[] memory votes) {
        votes = new uint256[](candidates.length);
        for (uint256 i = 0; i < candidates.length; i++) votes[i] = counts[i];
    }

    function _verifyProof(bytes32[] calldata proof, bytes32 leaf, bytes32 root) private pure returns (bool) {
        bytes32 current = leaf;
        for (uint256 i = 0; i < proof.length; i++) {
            bytes32 sibling = proof[i];
            current = current <= sibling
                ? keccak256(abi.encodePacked(current, sibling))
                : keccak256(abi.encodePacked(sibling, current));
        }
        return current == root;
    }

    function _recoverSigner(bytes32 hash, bytes calldata signature) private pure returns (address signer) {
        if (signature.length != 65) revert InvalidSignature();
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 0x20))
            v := byte(0, calldataload(add(signature.offset, 0x40)))
        }
        if (v < 27) v += 27;
        if (v != 27 && v != 28) revert InvalidSignature();
        if (uint256(s) > 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0) {
            revert InvalidSignature();
        }
        bytes32 digest = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", hash));
        signer = ecrecover(digest, v, r, s);
        if (signer == address(0)) revert InvalidSignature();
    }
}

contract AgroPay {
    error InvalidAddress();
    error InvalidAmount();
    error OnlyBuyer(address caller);
    error OnlyOracle(address caller);
    error LotAlreadyAuthorized(uint256 lotId);
    error InsufficientFunds(uint256 available, uint256 requested);
    error NoPendingBalance();
    error TransferFailed();
    error ReentrantCall();

    address public immutable buyer;
    address public immutable oracle;
    address public immutable auditor;

    uint256 public availableGuarantee;
    mapping(uint256 => bool) public lotAuthorized;
    mapping(address => uint256) public pendingBalance;
    uint256 private locked = 1;

    event GuaranteeDeposited(address indexed depositor, uint256 amount);
    event PaymentAuthorized(uint256 indexed lotId, address indexed producer, uint256 amount);
    event ReportRejected(uint256 indexed lotId, bytes32 reason);
    event PaymentWithdrawn(address indexed producer, uint256 amount);

    constructor(address oracle_, address auditor_) {
        if (oracle_ == address(0) || auditor_ == address(0) || oracle_ == auditor_) revert InvalidAddress();
        buyer = msg.sender;
        oracle = oracle_;
        auditor = auditor_;
    }

    function depositGuarantee() external payable {
        if (msg.sender != buyer) revert OnlyBuyer(msg.sender);
        if (msg.value == 0) revert InvalidAmount();
        availableGuarantee += msg.value;
        emit GuaranteeDeposited(msg.sender, msg.value);
    }

    function authorizePayment(uint256 lotId, address producer, uint256 amount) external {
        if (msg.sender != oracle) revert OnlyOracle(msg.sender);
        if (producer == address(0)) revert InvalidAddress();
        if (amount == 0) revert InvalidAmount();
        if (lotAuthorized[lotId]) revert LotAlreadyAuthorized(lotId);
        if (amount > availableGuarantee) revert InsufficientFunds(availableGuarantee, amount);

        lotAuthorized[lotId] = true;
        availableGuarantee -= amount;
        pendingBalance[producer] += amount;
        emit PaymentAuthorized(lotId, producer, amount);
    }

    function recordRejection(uint256 lotId, bytes32 reason) external {
        if (msg.sender != oracle) revert OnlyOracle(msg.sender);
        emit ReportRejected(lotId, reason);
    }

    function withdraw() external {
        uint256 amount = pendingBalance[msg.sender];
        if (amount == 0) revert NoPendingBalance();

        pendingBalance[msg.sender] = 0;
        uint256 previousLock = locked;
        if (previousLock != 1) revert ReentrantCall();
        locked = 2;
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        locked = 1;
        if (!success) revert TransferFailed();
        emit PaymentWithdrawn(msg.sender, amount);
    }

    function auditReport(uint256 lotId) external view returns (bool paid, uint256 guarantee) {
        return (lotAuthorized[lotId], availableGuarantee);
    }
}

contract GovTrust {
    struct Milestone {
        uint256 amount;
        uint256 deadline;
        bool approved;
        bool paid;
        bool refunded;
        bool exists;
    }

    error InvalidAddress();
    error InvalidAmount();
    error InvalidDeadline();
    error OnlyEntity(address caller);
    error OnlySupervisor(address caller);
    error OnlyContractor(address caller);
    error MilestoneNotFound(uint256 milestoneId);
    error MilestoneAlreadyExists(uint256 milestoneId);
    error MilestoneAlreadyApproved(uint256 milestoneId);
    error MilestoneNotApproved(uint256 milestoneId);
    error MilestoneClosed(uint256 milestoneId);
    error DeadlineNotReached(uint256 milestoneId);
    error InsufficientFunds(uint256 available, uint256 requested);
    error TransferFailed();
    error ReentrantCall();

    address public immutable entity;
    address public immutable contractor;
    address public immutable supervisor;

    uint256 public availableGuarantee;
    mapping(uint256 => Milestone) public milestones;
    uint256 private locked = 1;

    event GuaranteeDeposited(address indexed depositor, uint256 amount);
    event MilestoneCreated(uint256 indexed milestoneId, uint256 amount, uint256 deadline);
    event MilestoneApproved(uint256 indexed milestoneId, address supervisor);
    event MilestonePaid(uint256 indexed milestoneId, address contractor, uint256 amount);
    event MilestoneRefunded(uint256 indexed milestoneId, address entity, uint256 amount);

    constructor(address contractor_, address supervisor_) {
        if (
            contractor_ == address(0) ||
            supervisor_ == address(0) ||
            contractor_ == supervisor_
        ) revert InvalidAddress();
        entity = msg.sender;
        contractor = contractor_;
        supervisor = supervisor_;
    }

    function depositGuarantee() external payable {
        if (msg.sender != entity) revert OnlyEntity(msg.sender);
        if (msg.value == 0) revert InvalidAmount();
        availableGuarantee += msg.value;
        emit GuaranteeDeposited(msg.sender, msg.value);
    }

    function createMilestone(uint256 milestoneId, uint256 amount, uint256 deadline) external {
        if (msg.sender != entity) revert OnlyEntity(msg.sender);
        if (milestones[milestoneId].exists) revert MilestoneAlreadyExists(milestoneId);
        if (amount == 0) revert InvalidAmount();
        if (deadline <= block.timestamp) revert InvalidDeadline();
        if (amount > availableGuarantee) revert InsufficientFunds(availableGuarantee, amount);

        availableGuarantee -= amount;
        milestones[milestoneId] = Milestone(amount, deadline, false, false, false, true);
        emit MilestoneCreated(milestoneId, amount, deadline);
    }

    function approveMilestone(uint256 milestoneId) external {
        Milestone storage milestone = milestones[milestoneId];
        if (!milestone.exists) revert MilestoneNotFound(milestoneId);
        if (msg.sender != supervisor) revert OnlySupervisor(msg.sender);
        if (milestone.paid || milestone.refunded) revert MilestoneClosed(milestoneId);
        if (milestone.approved) revert MilestoneAlreadyApproved(milestoneId);

        milestone.approved = true;
        emit MilestoneApproved(milestoneId, supervisor);
    }

    function payMilestone(uint256 milestoneId) external {
        Milestone storage milestone = milestones[milestoneId];
        if (!milestone.exists) revert MilestoneNotFound(milestoneId);
        if (msg.sender != contractor) revert OnlyContractor(msg.sender);
        if (milestone.paid || milestone.refunded) revert MilestoneClosed(milestoneId);
        if (!milestone.approved) revert MilestoneNotApproved(milestoneId);

        milestone.paid = true;
        _transfer(payable(contractor), milestone.amount);
        emit MilestonePaid(milestoneId, contractor, milestone.amount);
    }

    function refundMilestone(uint256 milestoneId) external {
        Milestone storage milestone = milestones[milestoneId];
        if (!milestone.exists) revert MilestoneNotFound(milestoneId);
        if (msg.sender != entity) revert OnlyEntity(msg.sender);
        if (milestone.paid || milestone.refunded) revert MilestoneClosed(milestoneId);
        if (milestone.approved) revert MilestoneAlreadyApproved(milestoneId);
        if (block.timestamp <= milestone.deadline) revert DeadlineNotReached(milestoneId);

        milestone.refunded = true;
        _transfer(payable(entity), milestone.amount);
        emit MilestoneRefunded(milestoneId, entity, milestone.amount);
    }

    function viewMilestone(uint256 milestoneId)
        external
        view
        returns (uint256 amount, uint256 deadline, bool approved, bool paid, bool refunded)
    {
        Milestone storage milestone = milestones[milestoneId];
        if (!milestone.exists) revert MilestoneNotFound(milestoneId);
        return (milestone.amount, milestone.deadline, milestone.approved, milestone.paid, milestone.refunded);
    }

    function _transfer(address payable recipient, uint256 amount) private {
        uint256 previousLock = locked;
        if (previousLock != 1) revert ReentrantCall();
        locked = 2;
        (bool success, ) = recipient.call{value: amount}("");
        locked = 1;
        if (!success) revert TransferFailed();
    }
}
