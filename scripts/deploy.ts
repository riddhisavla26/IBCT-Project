import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  const resolver = process.env.DISPUTE_RESOLVER_ADDRESS || deployer.address;
  const RentChain = await ethers.getContractFactory("RentChain");
  const contract = await RentChain.deploy(resolver);
  await contract.waitForDeployment();
  console.log(JSON.stringify({
    network: (await ethers.provider.getNetwork()).name,
    deployer: deployer.address,
    resolver,
    contractAddress: await contract.getAddress(),
  }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
