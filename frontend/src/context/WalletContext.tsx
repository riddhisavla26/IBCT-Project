import {
  BrowserProvider,
  Contract,
  type ContractTransactionResponse,
  type Eip1193Provider,
} from "ethers";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { rentChainAbi } from "../contracts/rentChainAbi";
import type { TxState } from "../types";

const SEPOLIA_CHAIN_ID = Number(
  import.meta.env.VITE_SUPPORTED_CHAIN_ID || 11155111,
);
const SEPOLIA_HEX = "0xaa36a7";
const contractAddress = import.meta.env.VITE_RENTCHAIN_ADDRESS as
  | string
  | undefined;

type WalletValue = {
  installed: boolean;
  account: string;
  balance: bigint;
  chainId: number;
  networkName: string;
  connecting: boolean;
  contractAddress?: string;
  provider?: BrowserProvider;
  contract?: Contract;
  tx: TxState;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchToSepolia: () => Promise<void>;
  runTransaction: (
    label: string,
    action: (contract: Contract) => Promise<ContractTransactionResponse>,
  ) => Promise<ContractTransactionResponse | undefined>;
  clearTransaction: () => void;
};
const WalletContext = createContext<WalletValue | null>(null);

const reason = (error: any) =>
  error?.shortMessage ||
  error?.reason ||
  error?.message ||
  "Transaction failed";

export function WalletProvider({ children }: { children: ReactNode }) {
  const installed = typeof window !== "undefined" && !!window.ethereum;
  const [account, setAccount] = useState("");
  const [balance, setBalance] = useState(0n);
  const [chainId, setChainId] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [tx, setTx] = useState<TxState>({ state: "idle" });
  const provider = useMemo(
    () =>
      installed
        ? new BrowserProvider(window.ethereum as Eip1193Provider)
        : undefined,
    [installed],
  );

  const sync = useCallback(async (requestAccess = false) => {
    if (!window.ethereum) return;
    const method = requestAccess ? "eth_requestAccounts" : "eth_accounts";
    const accounts = (await window.ethereum.request({ method })) as string[];
    const chain = (await window.ethereum.request({
      method: "eth_chainId",
    })) as string;
    setChainId(Number(BigInt(chain)));
    setAccount(accounts[0] || "");
    if (accounts[0]) {
      const p = new BrowserProvider(window.ethereum);
      setBalance(await p.getBalance(accounts[0]));
    } else setBalance(0n);
  }, []);

  useEffect(() => {
    sync(false).catch(() => undefined);
    if (!window.ethereum?.on) return;
    const a = () => sync(false);
    const c = () => sync(false);
    window.ethereum.on("accountsChanged", a);
    window.ethereum.on("chainChanged", c);
    return () => {
      window.ethereum?.removeListener?.("accountsChanged", a);
      window.ethereum?.removeListener?.("chainChanged", c);
    };
  }, [sync]);
  const connect = async () => {
    setConnecting(true);
    try {
      await sync(true);
    } finally {
      setConnecting(false);
    }
  };
  const disconnect = () => {
    setAccount("");
    setBalance(0n);
    setTx({ state: "idle" });
  };
  const switchToSepolia = async () => {
    if (!window.ethereum) throw new Error("MetaMask is unavailable");
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: SEPOLIA_HEX }],
    });
    await sync(false);
  };
  const contract = useMemo(() => {
    if (
      !provider ||
      !account ||
      !contractAddress ||
      !/^0x[a-fA-F0-9]{40}$/.test(contractAddress)
    )
      return undefined;
    return provider
      .getSigner()
      .then((s) => new Contract(contractAddress, rentChainAbi, s));
  }, [provider, account]);
  const runTransaction = async (
    label: string,
    action: (c: Contract) => Promise<ContractTransactionResponse>,
  ) => {
    if (chainId !== SEPOLIA_CHAIN_ID) {
      setTx({
        state: "failed",
        label,
        error: "Wrong network. Switch to Sepolia.",
      });
      return;
    }
    try {
      setTx({ state: "awaiting", label });
      const c = await contract;
      if (!c) throw new Error("Contract address or wallet is not configured");
      const response = await action(c);
      setTx({ state: "submitted", label, hash: response.hash });
      setTx({ state: "pending", label, hash: response.hash });
      const receipt = await response.wait();
      if (!receipt || receipt.status !== 1)
        throw new Error("Transaction reverted");
      setTx({ state: "confirmed", label, hash: response.hash });
      window.dispatchEvent(
        new CustomEvent("rentchain:toast", {
          detail: `${label} confirmed on-chain`,
        }),
      );
      await sync(false);
      return response;
    } catch (error: any) {
      const rejected =
        error?.code === 4001 || error?.code === "ACTION_REJECTED";
      setTx({
        state: rejected ? "rejected" : "failed",
        label,
        error: reason(error),
      });
      return undefined;
    }
  };
  const value: WalletValue = {
    installed,
    account,
    balance,
    chainId,
    networkName:
      chainId === SEPOLIA_CHAIN_ID
        ? "Sepolia"
        : chainId
          ? `Chain ${chainId}`
          : "Not connected",
    connecting,
    contractAddress,
    provider,
    contract: undefined,
    tx,
    connect,
    disconnect,
    switchToSepolia,
    runTransaction,
    clearTransaction: () => setTx({ state: "idle" }),
  };
  return (
    <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
  );
}
export function useWallet() {
  const c = useContext(WalletContext);
  if (!c) throw new Error("WalletProvider missing");
  return c;
}
