import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("RentChain", function () {
  const rent = ethers.parseEther("0.01");
  const deposit = ethers.parseEther("0.02");
  const interval = 30 * 24 * 60 * 60;
  const propertyRef = ethers.id("property-001");
  const documentHash = ethers.id("canonical-agreement-v1");

  async function fixture() {
    const [landlord, tenant, resolver, outsider] = await ethers.getSigners();
    const factory = await ethers.getContractFactory("RentChain");
    const contract = await factory.deploy(resolver.address);
    const now = await time.latest();
    const start = now + 100;
    const end = start + interval * 3;
    return { contract, landlord, tenant, resolver, outsider, start, end };
  }

  async function create(f: Awaited<ReturnType<typeof fixture>>) {
    await f.contract.connect(f.landlord).createAgreement(
      f.tenant.address, propertyRef, rent, deposit, f.start, f.end, interval, 5, documentHash
    );
  }

  it("creates an agreement and emits the canonical hash", async () => {
    const f = await fixture();
    await expect(f.contract.connect(f.landlord).createAgreement(
      f.tenant.address, propertyRef, rent, deposit, f.start, f.end, interval, 5, documentHash
    )).to.emit(f.contract, "AgreementCreated").withArgs(1, f.landlord.address, f.tenant.address, propertyRef, documentHash);
    const agreement = await f.contract.getAgreement(1);
    expect(agreement.status).to.equal(0);
  });

  it("rejects zero, self and otherwise invalid tenant/terms", async () => {
    const f = await fixture();
    await expect(f.contract.createAgreement(ethers.ZeroAddress, propertyRef, rent, deposit, f.start, f.end, interval, 5, documentHash)).to.be.revertedWithCustomError(f.contract, "InvalidAddress");
    await expect(f.contract.createAgreement(f.landlord.address, propertyRef, rent, deposit, f.start, f.end, interval, 5, documentHash)).to.be.revertedWithCustomError(f.contract, "InvalidAddress");
    await expect(f.contract.createAgreement(f.tenant.address, propertyRef, rent, 0, f.start, f.end, interval, 5, documentHash)).to.be.revertedWithCustomError(f.contract, "InvalidTerms");
  });

  it("prevents unauthorized acceptance and requires exact escrow", async () => {
    const f = await fixture(); await create(f);
    await expect(f.contract.connect(f.outsider).acceptAgreement(1, { value: deposit })).to.be.revertedWithCustomError(f.contract, "Unauthorized");
    await expect(f.contract.connect(f.tenant).acceptAgreement(1, { value: deposit - 1n })).to.be.revertedWithCustomError(f.contract, "IncorrectValue");
    await expect(f.contract.connect(f.tenant).acceptAgreement(1, { value: deposit })).to.emit(f.contract, "AgreementAccepted");
  });

  it("records one payment per valid due period and credits landlord", async () => {
    const f = await fixture(); await create(f);
    await f.contract.connect(f.tenant).acceptAgreement(1, { value: deposit });
    await time.increaseTo(f.start);
    await expect(f.contract.connect(f.tenant).payRent(1, 0, { value: rent })).to.emit(f.contract, "RentPaid");
    await expect(f.contract.connect(f.tenant).payRent(1, 0, { value: rent })).to.be.revertedWithCustomError(f.contract, "AlreadyPaid");
    await expect(f.contract.connect(f.tenant).payRent(1, 2, { value: rent })).to.be.revertedWithCustomError(f.contract, "InvalidPeriod");
    expect(await f.contract.withdrawableBalance(f.landlord.address)).to.equal(rent);
    expect((await f.contract.getPaymentHistory(1)).length).to.equal(1);
  });

  it("prevents early or unauthorized settlement and completes an approved split", async () => {
    const f = await fixture(); await create(f);
    await f.contract.connect(f.tenant).acceptAgreement(1, { value: deposit });
    await expect(f.contract.connect(f.landlord).proposeDepositSettlement(1, deposit, 0)).to.be.revertedWithCustomError(f.contract, "TooEarly");
    await time.increaseTo(f.end);
    await expect(f.contract.connect(f.outsider).proposeDepositSettlement(1, deposit, 0)).to.be.revertedWithCustomError(f.contract, "Unauthorized");
    await f.contract.connect(f.landlord).proposeDepositSettlement(1, deposit * 3n / 4n, deposit / 4n);
    await expect(f.contract.connect(f.tenant).approveDepositSettlement(1)).to.emit(f.contract, "DepositSettlementApproved");
    await expect(f.contract.connect(f.outsider).finalizeDepositSettlement(1)).to.emit(f.contract, "DepositSettlementFinalized");
    expect(await f.contract.withdrawableBalance(f.tenant.address)).to.equal(deposit * 3n / 4n);
    expect((await f.contract.getAgreement(1)).status).to.equal(2);
  });

  it("freezes disputed settlement and only resolver can allocate escrow", async () => {
    const f = await fixture(); await create(f);
    await f.contract.connect(f.tenant).acceptAgreement(1, { value: deposit });
    await time.increaseTo(f.end);
    await expect(f.contract.connect(f.tenant).raiseDispute(1)).to.emit(f.contract, "DisputeRaised");
    await expect(f.contract.connect(f.outsider).resolveDispute(1, deposit, 0)).to.be.reverted;
    await expect(f.contract.connect(f.resolver).resolveDispute(1, deposit / 2n, deposit / 2n)).to.emit(f.contract, "DisputeResolved");
  });

  it("supports proposal cancellation, rejection and pre-start escrow refund", async () => {
    const f = await fixture(); await create(f);
    await expect(f.contract.connect(f.landlord).cancelAgreement(1)).to.emit(f.contract, "AgreementCancelled");
    await f.contract.connect(f.landlord).createAgreement(f.tenant.address, propertyRef, rent, deposit, f.start, f.end, interval, 5, documentHash);
    await expect(f.contract.connect(f.tenant).rejectAgreement(2)).to.emit(f.contract, "AgreementRejected");
    await f.contract.connect(f.landlord).createAgreement(f.tenant.address, propertyRef, rent, deposit, f.start, f.end, interval, 5, documentHash);
    await f.contract.connect(f.tenant).acceptAgreement(3, { value: deposit });
    await f.contract.connect(f.tenant).cancelAgreement(3);
    expect(await f.contract.withdrawableBalance(f.tenant.address)).to.equal(deposit);
  });

  it("allows timeout recovery when landlord abandons settlement", async () => {
    const f = await fixture(); await create(f);
    await f.contract.connect(f.tenant).acceptAgreement(1, { value: deposit });
    await time.increaseTo(f.end + 30 * 24 * 60 * 60);
    await f.contract.connect(f.tenant).claimDepositAfterLandlordTimeout(1);
    expect(await f.contract.withdrawableBalance(f.tenant.address)).to.equal(deposit);
  });

  it("withdraws credited rent and clears balance", async () => {
    const f = await fixture(); await create(f);
    await f.contract.connect(f.tenant).acceptAgreement(1, { value: deposit });
    await time.increaseTo(f.start);
    await f.contract.connect(f.tenant).payRent(1, 0, { value: rent });
    await expect(() => f.contract.connect(f.landlord).withdraw()).to.changeEtherBalance(f.landlord, rent);
    expect(await f.contract.withdrawableBalance(f.landlord.address)).to.equal(0);
  });

  it("rolls back balance when an external receiver rejects ETH", async () => {
    const f = await fixture();
    const rejecting = await (await ethers.getContractFactory("RejectingReceiver")).deploy(await f.contract.getAddress());
    const now = await time.latest();
    await f.contract.connect(f.landlord).createAgreement(await rejecting.getAddress(), propertyRef, rent, deposit, now + 100, now + 200, 50, 5, documentHash);
    await ethers.provider.send("hardhat_setBalance", [await rejecting.getAddress(), "0xDE0B6B3A7640000"]);
    await ethers.provider.send("hardhat_impersonateAccount", [await rejecting.getAddress()]);
    const signer = await ethers.getSigner(await rejecting.getAddress());
    await f.contract.connect(signer).acceptAgreement(1, { value: deposit });
    await f.contract.connect(signer).cancelAgreement(1);
    await ethers.provider.send("hardhat_stopImpersonatingAccount", [await rejecting.getAddress()]);
    await expect(rejecting.triggerWithdraw()).to.be.revertedWithCustomError(f.contract, "TransferFailed");
    expect(await f.contract.withdrawableBalance(await rejecting.getAddress())).to.equal(deposit);
  });

  it("blocks a reentrant second withdrawal", async () => {
    const f = await fixture();
    const attacker = await (await ethers.getContractFactory("ReentrancyAttacker")).deploy(await f.contract.getAddress());
    const attackerAddress = await attacker.getAddress();
    const now = await time.latest();
    await f.contract.connect(f.landlord).createAgreement(attackerAddress, propertyRef, rent, deposit, now + 100, now + 200, 50, 5, documentHash);
    await ethers.provider.send("hardhat_setBalance", [attackerAddress, "0xDE0B6B3A7640000"]);
    await ethers.provider.send("hardhat_impersonateAccount", [attackerAddress]);
    const signer = await ethers.getSigner(attackerAddress);
    await f.contract.connect(signer).acceptAgreement(1, { value: deposit });
    await f.contract.connect(signer).cancelAgreement(1);
    await ethers.provider.send("hardhat_stopImpersonatingAccount", [attackerAddress]);
    await expect(attacker.attack()).to.changeEtherBalance(attacker, deposit);
    expect(await attacker.attempted()).to.equal(true);
    expect(await f.contract.withdrawableBalance(attackerAddress)).to.equal(0);
  });
});
