const fs = require("node:fs");
const path = require("node:path");
const { ethers } = require("hardhat");

async function deploy(name, args = []) {
  const contract = await ethers.deployContract(name, args);
  await contract.waitForDeployment();
  return contract;
}

function hashPair(first, second) {
  const [left, right] = first.toLowerCase() <= second.toLowerCase()
    ? [first, second]
    : [second, first];
  return ethers.keccak256(ethers.concat([left, right]));
}

function censusRoot(voters) {
  let level = voters.map((address) => ethers.keccak256(
    ethers.solidityPacked(["address"], [address])
  ));
  while (level.length > 1) {
    const next = [];
    for (let index = 0; index < level.length; index += 2) {
      next.push(index + 1 < level.length ? hashPair(level[index], level[index + 1]) : level[index]);
    }
    level = next;
  }
  return level[0];
}

async function main() {
  const accounts = await ethers.getSigners();
  if (accounts.length < 20) {
    throw new Error("Hardhat local network must expose at least twenty accounts.");
  }

  const addresses = await Promise.all(accounts.map((account) => account.getAddress()));
  const voters = addresses.slice(1, 5);
  const root = censusRoot(voters);
  const coldChain = await deploy("ColdChain", [addresses[1], addresses[2]]);
  const honeyLot = await deploy("HoneyLot", [addresses[1], addresses[2]]);
  const voting = await deploy("CommunityVote", [root, 1, ["Candidato 1", "Candidato 2", "Candidato 3"]]);
  const agroPay = await deploy("AgroPay", [addresses[1], addresses[3]]);
  const govTrust = await deploy("GovTrust", [addresses[1], addresses[2]]);
  const network = await ethers.provider.getNetwork();
  const deployment = {
    chainId: Number(network.chainId),
    roles: {
      cold: {
        laboratory: addresses[0],
        transporter: addresses[1],
        hospital: addresses[2],
        shadow: addresses[19]
      },
      honey: {
        cooperative: addresses[0],
        laboratory: addresses[1],
        buyer: addresses[2],
        shadow: addresses[19]
      },
      vote: {
        organizer: addresses[0],
        voters,
        shadow: addresses[19],
        censusRoot: root,
        processId: 1
      },
      agro: {
        buyer: addresses[0],
        oracle: addresses[1],
        producer: addresses[2],
        auditor: addresses[3],
        shadow: addresses[19]
      },
      gov: {
        entity: addresses[0],
        contractor: addresses[1],
        supervisor: addresses[2],
        shadow: addresses[19]
      }
    },
    contracts: {
      ColdChain: await coldChain.getAddress(),
      HoneyLot: await honeyLot.getAddress(),
      CommunityVote: await voting.getAddress(),
      AgroPay: await agroPay.getAddress(),
      GovTrust: await govTrust.getAddress()
    }
  };

  fs.writeFileSync(
    path.join(__dirname, "..", "deployed-contracts.json"),
    `${JSON.stringify(deployment, null, 2)}\n`
  );
  console.log("Contratos desplegados en la red local:");
  console.log(JSON.stringify(deployment, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
