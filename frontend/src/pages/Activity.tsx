import { Contract } from "ethers";
import { ExternalLink, Radio } from "lucide-react";
import { useEffect, useState } from "react";
import { Page } from "../components/Layout";
import { Badge, Card, Empty, Skeleton } from "../components/UI";
import { rentChainAbi } from "../contracts/rentChainAbi";
import { useWallet } from "../context/WalletContext";
import { explorer, short } from "../utils/format";
type EventRow = { name: string; hash: string; block: number };
export function Activity() {
  const { provider, contractAddress } = useWallet();
  const [rows, setRows] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!provider || !contractAddress) return;
    setLoading(true);
    const c = new Contract(contractAddress, rentChainAbi, provider);
    provider
      .getBlockNumber()
      .then(async (latest) => {
        const events = await c.queryFilter(
          "*",
          Math.max(0, latest - 4999),
          latest,
        );
        setRows(
          events
            .reverse()
            .slice(0, 50)
            .map((e: any) => ({
              name: e.fragment?.name || "Contract event",
              hash: e.transactionHash,
              block: e.blockNumber,
            })),
        );
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [provider, contractAddress]);
  return (
    <Page
      eyebrow="Contract event log"
      title="Transaction activity"
      copy="Recent RentChain events from the last 5,000 Sepolia blocks. Explorer links remain the authoritative transaction view."
    >
      {loading ? (
        <Skeleton />
      ) : rows.length === 0 ? (
        <Empty
          title="No recent activity"
          copy="No contract events were found in the queried block window."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="activity-list">
            {rows.map((r, i) => (
              <a
                key={`${r.hash}-${i}`}
                href={explorer(r.hash)}
                target="_blank"
                rel="noreferrer"
              >
                <span className="activity-icon">
                  <Radio />
                </span>
                <div>
                  <b>{r.name}</b>
                  <small>
                    Block {r.block} · {short(r.hash)}
                  </small>
                </div>
                <Badge>Confirmed</Badge>
                <ExternalLink size={15} />
              </a>
            ))}
          </div>
        </Card>
      )}
    </Page>
  );
}
