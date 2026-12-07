import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  FileSignature,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  WalletCards,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useWallet } from "../context/WalletContext";
import { Button, Card } from "../components/UI";
import { short } from "../utils/format";
const steps = [
  {
    n: "01",
    title: "Propose exact terms",
    copy: "A landlord creates an immutable proposal bound to a deterministic document hash.",
  },
  {
    n: "02",
    title: "Accept and fund escrow",
    copy: "The designated tenant accepts in MetaMask and deposits the exact testnet escrow.",
  },
  {
    n: "03",
    title: "Pay with receipts",
    copy: "Each payment period is recorded once and every confirmed transaction remains inspectable.",
  },
  {
    n: "04",
    title: "Settle by consent",
    copy: "Deposit deductions require tenant approval or a limited trusted resolver after dispute.",
  },
];
export function Landing() {
  const w = useWallet();
  return (
    <>
      <section className="hero">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
        <div className="chain-grid" />
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 mx-auto max-w-5xl text-center"
        >
          <div className="hero-chip">
            <Sparkles size={14} /> Rental trust, anchored on Sepolia
          </div>
          <h1>
            Rent smarter. Sign securely.
            <br />
            <span>Pay transparently.</span>
          </h1>
          <p>
            Rental agreements, recurring rent receipts and security-deposit
            escrow in one precise, wallet-native workspace.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {w.account ? (
              <Link className="btn btn-primary" to="/dashboard">
                Open dashboard <ArrowRight size={17} />
              </Link>
            ) : (
              <Button onClick={w.connect}>
                Connect MetaMask <ArrowRight size={17} />
              </Button>
            )}
            <Link className="btn btn-secondary" to="/explore">
              Explore properties
            </Link>
          </div>
          {w.account && (
            <div className="network-strip">
              <span
                className={w.chainId === 11155111 ? "dot green" : "dot amber"}
              />
              <b>{w.networkName}</b>
              <span>{short(w.account)}</span>
              <span>
                Contract{" "}
                {w.contractAddress
                  ? short(w.contractAddress)
                  : "not configured"}
              </span>
            </div>
          )}
        </motion.div>
      </section>
      <section className="section">
        <div className="section-head">
          <p className="eyebrow">One auditable flow</p>
          <h2>How RentChain works</h2>
          <p>
            The chain stores public financial state and cryptographic
            references. Private documents and real-world facts remain off-chain.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <Card key={s.n} className="p-6">
              <span className="stepnum">{s.n}</span>
              <h3 className="mt-8 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">{s.copy}</p>
            </Card>
          ))}
        </div>
      </section>
      <section className="section grid gap-5 lg:grid-cols-2">
        <Card className="feature-card">
          <div className="feature-icon">
            <FileSignature />
          </div>
          <p className="eyebrow">For landlords</p>
          <h2>One command center for every tenancy.</h2>
          <div className="checklist">
            {[
              "Create hash-bound agreement proposals",
              "Track confirmed rent and withdrawable credits",
              "Propose transparent deposit deductions",
              "Review wallet and agreement activity",
            ].map((x) => (
              <span key={x}>
                <Check /> {x}
              </span>
            ))}
          </div>
          <Link to="/dashboard/landlord" className="text-link">
            Landlord dashboard <ArrowRight size={15} />
          </Link>
        </Card>
        <Card className="feature-card violet">
          <div className="feature-icon">
            <KeyRound />
          </div>
          <p className="eyebrow">For tenants</p>
          <h2>Know exactly what you sign and pay.</h2>
          <div className="checklist">
            {[
              "Review the exact recorded document hash",
              "Fund escrow only during acceptance",
              "Prevent duplicate rent-period payments",
              "Approve or dispute deposit settlement",
            ].map((x) => (
              <span key={x}>
                <Check /> {x}
              </span>
            ))}
          </div>
          <Link to="/dashboard/tenant" className="text-link">
            Tenant dashboard <ArrowRight size={15} />
          </Link>
        </Card>
      </section>
      <section className="section">
        <Card className="escrow-explain">
          <div>
            <p className="eyebrow">Escrow without ambiguity</p>
            <h2>Funds move only through explicit states.</h2>
            <p>
              Deposit ETH remains in the contract until an approved split,
              resolver decision, valid pre-start cancellation, or
              landlord-abandonment timeout credits it for withdrawal.
            </p>
          </div>
          <div className="escrow-flow">
            <span>
              <WalletCards />
              Funded
            </span>
            <i />
            <span>
              <LockKeyhole />
              Held
            </span>
            <i />
            <span>
              <ShieldCheck />
              Allocated
            </span>
          </div>
        </Card>
      </section>
      <section className="section">
        <div className="section-head">
          <p className="eyebrow">Clear answers</p>
          <h2>Frequently asked</h2>
        </div>
        <div className="faq">
          {[
            [
              "Is this a legally binding lease?",
              "Not automatically. Legal enforceability, identity, property ownership and local rental-law compliance are off-chain matters.",
            ],
            [
              "Can RentChain judge property damage?",
              "No. A deduction requires tenant consent or a decision by the explicitly configured resolver.",
            ],
            [
              "Are documents public?",
              "Only a cryptographic hash and non-sensitive reference are recorded. Keep documents and personal addresses off-chain.",
            ],
            [
              "Does this use real money?",
              "The supplied configuration targets Sepolia test ETH. Never use a mainnet key or real funds for the demonstration.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
