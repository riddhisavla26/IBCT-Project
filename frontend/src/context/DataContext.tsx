import { Contract } from "ethers";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { rentChainAbi } from "../contracts/rentChainAbi";
import { loadProperties, saveProperties } from "../data/properties";
import type { ChainAgreement, Property } from "../types";
import { useWallet } from "./WalletContext";
type DataValue = {
  properties: Property[];
  agreements: ChainAgreement[];
  loading: boolean;
  addProperty: (p: Property) => void;
  refresh: () => Promise<void>;
};
const DataContext = createContext<DataValue | null>(null);
export function DataProvider({ children }: { children: ReactNode }) {
  const { provider, account, contractAddress } = useWallet();
  const [properties, setProperties] = useState(loadProperties);
  const [agreements, setAgreements] = useState<ChainAgreement[]>([]);
  const [loading, setLoading] = useState(false);
  const addProperty = (p: Property) =>
    setProperties((old) => {
      const next = [p, ...old];
      saveProperties(next);
      return next;
    });
  const refresh = useCallback(async () => {
    if (!provider || !account || !contractAddress) return setAgreements([]);
    setLoading(true);
    try {
      const c = new Contract(contractAddress, rentChainAbi, provider);
      const [l, t] = await Promise.all([
        c.getLandlordAgreementIds(account),
        c.getTenantAgreementIds(account),
      ]);
      const ids = [...new Set([...l, ...t].map((x: bigint) => x.toString()))];
      const rows = await Promise.all(ids.map((id) => c.getAgreement(id)));
      setAgreements(rows as ChainAgreement[]);
    } catch {
      setAgreements([]);
    } finally {
      setLoading(false);
    }
  }, [provider, account, contractAddress]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return (
    <DataContext.Provider
      value={{ properties, agreements, loading, addProperty, refresh }}
    >
      {children}
    </DataContext.Provider>
  );
}
export function useData() {
  const c = useContext(DataContext);
  if (!c) throw new Error("DataProvider missing");
  return c;
}
