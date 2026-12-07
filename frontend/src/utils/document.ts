export type AgreementDocument = {
  propertyTitle: string;
  propertyLocation: string;
  propertyDescription: string;
  landlord: string;
  tenant: string;
  monthlyRentEth: string;
  securityDepositEth: string;
  rentalStartUtc: string;
  rentalEndUtc: string;
  rentDueDay: number;
  additionalConditions: string;
  documentReference: string;
  version: 1;
};
export function renderAgreementDocument(d: AgreementDocument) {
  return [
    `RENTCHAIN RENTAL AGREEMENT — VERSION ${d.version}`,
    `Property: ${d.propertyTitle}`,
    `Location: ${d.propertyLocation}`,
    `Description: ${d.propertyDescription}`,
    `Landlord wallet: ${d.landlord}`,
    `Tenant wallet: ${d.tenant}`,
    `Monthly rent: ${d.monthlyRentEth} ETH`,
    `Security deposit: ${d.securityDepositEth} ETH`,
    `Rental start (UTC): ${d.rentalStartUtc}`,
    `Rental end (UTC): ${d.rentalEndUtc}`,
    `Rent due day: ${d.rentDueDay}`,
    `Additional conditions: ${d.additionalConditions || "None"}`,
    `Document reference: ${d.documentReference || "None"}`,
    "Notice: This cryptographic record does not itself verify legal identity, property ownership, damage, eviction rights, or legal enforceability.",
  ].join("\n");
}
export function downloadText(name: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
