const assert = require("node:assert/strict");
const { ethers } = require("hardhat");

function sortedPair(first, second) {
  return first.toLowerCase() <= second.toLowerCase()
    ? ethers.keccak256(ethers.concat([first, second]))
    : ethers.keccak256(ethers.concat([second, first]));
}

function merkleTree(addresses) {
  const leaves = addresses.map((address) =>
    ethers.keccak256(ethers.solidityPacked(["address"], [address]))
  );
  const levels = [leaves];
  while (levels[levels.length - 1].length > 1) {
    const level = levels[levels.length - 1];
    const next = [];
    for (let index = 0; index < level.length; index += 2) {
      next.push(index + 1 < level.length ? sortedPair(level[index], level[index + 1]) : level[index]);
    }
    levels.push(next);
  }
  return {
    root: levels[levels.length - 1][0],
    proof(index) {
      const proof = [];
      let position = index;
      for (let levelIndex = 0; levelIndex < levels.length - 1; levelIndex += 1) {
        const level = levels[levelIndex];
        const sibling = position % 2 === 0 ? position + 1 : position - 1;
        if (sibling < level.length) proof.push(level[sibling]);
        position = Math.floor(position / 2);
      }
      return proof;
    }
  };
}

async function signHash(signer, hash) {
  return signer.signMessage(ethers.getBytes(hash));
}

function ballotHash(processId, option, contractAddress) {
  return ethers.keccak256(
    ethers.AbiCoder.defaultAbiCoder().encode(
      ["uint256", "uint256", "address"],
      [processId, option, contractAddress]
    )
  );
}

describe("Contratos de los casos de uso", function () {
  describe("ColdChain", function () {
    it("verifica lecturas firmadas, evita reutilizar nonces y bloquea la entrega en cuarentena", async function () {
      const [laboratory, transporter, hospital, stranger] = await ethers.getSigners();
      const cold = await ethers.deployContract("ColdChain", [transporter.address, hospital.address]);
      await cold.createLot(1);

      const payload = (temperature, nonce) => ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ["uint256", "int256", "uint256", "address"],
          [1, temperature, nonce, cold.target]
        )
      );
      const signatureOutsideRange = await signHash(laboratory, payload(9, 1));
      await cold.connect(transporter).recordReading(1, 9, 1, signatureOutsideRange);
      assert.equal((await cold.lotStatus(1)).status, 2n);
      assert.equal((await cold.lotStatus(1)).readings, 1n);

      await assert.rejects(
        cold.connect(transporter).recordReading(1, 9, 1, signatureOutsideRange),
        /NonceAlreadyUsed/
      );
      const signatureInRange = await signHash(laboratory, payload(5, 2));
      await cold.connect(transporter).recordReading(1, 5, 2, signatureInRange);
      assert.equal((await cold.lotStatus(1)).status, 2n);
      await assert.rejects(cold.connect(hospital).deliver(1), /LotIsQuarantined/);
      await assert.rejects(cold.connect(stranger).createLot(2), /OnlyLaboratory/);

      await cold.createLot(2);
      const safePayload = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ["uint256", "int256", "uint256", "address"],
          [2, 5, 1, cold.target]
        )
      );
      await cold.connect(transporter).recordReading(2, 5, 1, await signHash(laboratory, safePayload));
      await cold.connect(hospital).deliver(2);
      assert.equal((await cold.lotStatus(2)).status, 3n);
    });

    it("rechaza firmas que no pertenecen al laboratorio", async function () {
      const [laboratory, transporter, hospital, stranger] = await ethers.getSigners();
      const cold = await ethers.deployContract("ColdChain", [transporter.address, hospital.address]);
      await cold.createLot(1);
      const payload = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ["uint256", "int256", "uint256", "address"],
          [1, 5, 1, cold.target]
        )
      );
      await assert.rejects(
        cold.recordReading(1, 5, 1, await signHash(stranger, payload)),
        /OnlyLaboratory/
      );
      assert.equal(await cold.nonceUsed(1, 1), false);
      assert.notEqual(laboratory.address, stranger.address);
    });
  });

  describe("HoneyLot", function () {
    it("emite un certificado firmado y aplica los tres umbrales escalados", async function () {
      const [cooperative, laboratory, buyer, stranger] = await ethers.getSigners();
      const honey = await ethers.deployContract("HoneyLot", [laboratory.address, buyer.address]);
      const reportId = ethers.id("informe lote 1");
      const values = [1, 1900, 3500, -250, reportId, 1];
      const payload = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ["uint256", "uint256", "uint256", "int256", "bytes32", "uint256", "address"],
          [...values, honey.target]
        )
      );
      const signature = await signHash(laboratory, payload);

      await assert.rejects(
        honey.connect(stranger).issueResult(...values, signature),
        /OnlyLaboratory/
      );
      await assert.rejects(
        honey.connect(laboratory).issueResult(...values, await signHash(stranger, payload)),
        /InvalidSignature/
      );
      await honey.connect(laboratory).issueResult(...values, signature);
      const certificate = await honey.certificate(1);
      assert.equal(certificate.approved, true);
      assert.equal(certificate.reportId, reportId);
      const result = await honey.viewResult(1);
      assert.deepEqual(Array.from(result), [1900n, 3500n, -250n, true, reportId, true]);
      await assert.rejects(
        honey.connect(laboratory).issueResult(...values, signature),
        /ResultAlreadyExists/
      );
      assert.equal(await honey.cooperative(), cooperative.address);

      const rejectedValues = [2, 2001, 4000, -245, ethers.id("informe lote 2"), 1];
      const rejectedPayload = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ["uint256", "uint256", "uint256", "int256", "bytes32", "uint256", "address"],
          [...rejectedValues, honey.target]
        )
      );
      await honey.connect(laboratory).issueResult(
        ...rejectedValues,
        await signHash(laboratory, rejectedPayload)
      );
      assert.equal((await honey.certificate(2)).approved, false);
    });
  });

  describe("CommunityVote", function () {
    it("verifica el censo Merkle y el nullifier impide votar dos veces", async function () {
      const [organizer, ana, beto, caro, dani, intruder] = await ethers.getSigners();
      const voters = [ana, beto, caro, dani];
      const tree = merkleTree(voters.map((voter) => voter.address));
      const vote = await ethers.deployContract(
        "CommunityVote",
        [tree.root, 1, ["Candidato 1", "Candidato 2", "Candidato 3"]]
      );
      const firstHash = ballotHash(1, 0, vote.target);
      const firstSignature = await signHash(ana, firstHash);
      await vote.connect(ana).castVote(1, tree.proof(0), 0, firstSignature);

      assert.deepEqual(Array.from(await vote.getCandidates()), ["Candidato 1", "Candidato 2", "Candidato 3"]);
      assert.deepEqual(Array.from(await vote.results()), [1n, 0n, 0n]);
      assert.equal(await vote.totalVotes(), 1n);
      const nullifier = await vote.nullifierFor(ana.address);
      await assert.rejects(
        vote.connect(ana).castVote(1, tree.proof(0), 2, await signHash(ana, ballotHash(1, 2, vote.target))),
        /VoteAlreadyCast/
      );
      await assert.rejects(
        vote.connect(intruder).castVote(1, tree.proof(1), 0, await signHash(intruder, firstHash)),
        /OutsideCensus/
      );
      await assert.rejects(
        vote.connect(beto).castVote(2, tree.proof(1), 0, await signHash(beto, ballotHash(2, 0, vote.target))),
        /WrongProcess/
      );
      await vote.close();
      await assert.rejects(
        vote.connect(caro).castVote(1, tree.proof(2), 0, await signHash(caro, firstHash)),
        /ProcessIsClosed/
      );
      await assert.rejects(vote.connect(beto).close(), /OnlyOrganizer/);
      assert.equal(await vote.usedNullifier(nullifier), true);
      assert.equal(await vote.organizer(), organizer.address);
    });
  });

  describe("AgroPay", function () {
    it("protege la garantía, limita la autorización al oráculo y permite el retiro una sola vez", async function () {
      const [buyer, oracle, producer, auditor, stranger] = await ethers.getSigners();
      const agro = await ethers.deployContract("AgroPay", [oracle.address, auditor.address]);
      const amount = ethers.parseEther("1");

      await agro.depositGuarantee({ value: ethers.parseEther("2") });
      await assert.rejects(
        agro.connect(stranger).depositGuarantee({ value: amount }),
        /OnlyBuyer/
      );
      await assert.rejects(
        agro.connect(stranger).authorizePayment(1, producer.address, amount),
        /OnlyOracle/
      );
      await assert.rejects(
        agro.connect(oracle).authorizePayment(1, producer.address, ethers.parseEther("3")),
        /InsufficientFunds/
      );

      await agro.connect(oracle).authorizePayment(1, producer.address, amount);
      assert.equal(await agro.availableGuarantee(), amount);
      assert.equal(await agro.pendingBalance(producer.address), amount);
      await assert.rejects(
        agro.connect(oracle).authorizePayment(1, producer.address, amount),
        /LotAlreadyAuthorized/
      );
      await agro.connect(oracle).recordRejection(2, ethers.id("fuera de regla"));
      await agro.connect(auditor).auditReport(1);

      await agro.connect(producer).withdraw();
      assert.equal(await agro.pendingBalance(producer.address), 0n);
      await assert.rejects(agro.connect(producer).withdraw(), /NoPendingBalance/);
      assert.equal(await agro.buyer(), buyer.address);
    });
  });

  describe("GovTrust", function () {
    it("reserva garantía, paga hitos aprobados y reembolsa los no aprobados al vencer", async function () {
      const [entity, contractor, supervisor, stranger] = await ethers.getSigners();
      const gov = await ethers.deployContract("GovTrust", [contractor.address, supervisor.address]);
      const amount = ethers.parseEther("1");
      await gov.depositGuarantee({ value: ethers.parseEther("2") });

      const currentBlock = await ethers.provider.getBlock("latest");
      const deadline = BigInt(currentBlock.timestamp) + 3600n;
      await gov.createMilestone(1, amount, deadline);
      await assert.rejects(
        gov.connect(stranger).approveMilestone(1),
        /OnlySupervisor/
      );
      await assert.rejects(gov.connect(contractor).payMilestone(1), /MilestoneNotApproved/);
      await gov.connect(supervisor).approveMilestone(1);
      await assert.rejects(gov.refundMilestone(1), /MilestoneAlreadyApproved/);
      await gov.connect(contractor).payMilestone(1);
      const paid = await gov.viewMilestone(1);
      assert.equal(paid.approved, true);
      assert.equal(paid.paid, true);

      const afterPayment = await ethers.provider.getBlock("latest");
      const refundDeadline = BigInt(afterPayment.timestamp) + 3600n;
      await gov.createMilestone(2, amount, refundDeadline);
      await assert.rejects(gov.refundMilestone(2), /DeadlineNotReached/);
      await ethers.provider.send("evm_increaseTime", [3601]);
      await ethers.provider.send("evm_mine", []);
      await gov.refundMilestone(2);
      const refunded = await gov.viewMilestone(2);
      assert.equal(refunded.refunded, true);
      assert.equal(await gov.availableGuarantee(), 0n);
      assert.equal(await gov.entity(), entity.address);
    });
  });
});
