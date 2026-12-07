export type Property = {
  id: string;
  title: string;
  location: string;
  description: string;
  rentEth: string;
  depositEth: string;
  image: string;
  landlord: string;
  createdAt: number;
};
export type ChainAgreement = {
  id: bigint;
  landlord: string;
  tenant: string;
  propertyRefId: string;
  monthlyRent: bigint;
  securityDeposit: bigint;
  rentalStart: bigint;
  rentalEnd: bigint;
  paymentInterval: bigint;
  rentDueDay: bigint;
  documentHash: string;
  status: bigint;
  depositStatus: bigint;
  totalRentCollected: bigint;
  createdAt: bigint;
};
export type ChainPayment = {
  period: bigint;
  amount: bigint;
  paidAt: bigint;
  transactionRef: string;
};
export type TxState = {
  state:
    | "idle"
    | "awaiting"
    | "submitted"
    | "pending"
    | "confirmed"
    | "rejected"
    | "failed";
  label?: string;
  hash?: string;
  error?: string;
};
