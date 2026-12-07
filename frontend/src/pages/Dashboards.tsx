import {
  ArrowRight,
  Building2,
  FileClock,
  HandCoins,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Page } from "../components/Layout";
import { Badge, Card, Empty, Skeleton, Stat } from "../components/UI";
import { useData } from "../context/DataContext";
import { useWallet } from "../context/WalletContext";
import { eth, statusNames } from "../utils/format";
export function Dashboard() {
  const { account } = useWallet();
  const { agreements, loading } = useData();
  const land = agreements.filter(
    (a) => a.landlord.toLowerCase() === account.toLowerCase(),
  ).length;
  const tenant = agreements.filter(
    (a) => a.tenant.toLowerCase() === account.toLowerCase(),
  ).length;
  return (
    <Page
      eyebrow="Role-aware workspace"
      title="Your rental command center"
      copy="Roles come from actual agreement relationships. The same wallet can be a landlord in one agreement and a tenant in another."
    >
      {!account ? (
        <Empty
          title="Connect MetaMask"
          copy="Your dashboards load from Sepolia after an authorized wallet connection."
        />
      ) : loading ? (
        <Skeleton />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          <RoleCard
            icon={<Building2 />}
            title="Landlord workspace"
            count={land}
            href="/dashboard/landlord"
            copy="Listings, proposals, rent credits and settlement actions."
          />
          <RoleCard
            icon={<WalletCards />}
            title="Tenant workspace"
            count={tenant}
            href="/dashboard/tenant"
            copy="Invitations, rent periods, escrow and receipts."
          />
        </div>
      )}
    </Page>
  );
}
function RoleCard({
  icon,
  title,
  count,
  href,
  copy,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  href: string;
  copy: string;
}) {
  return (
    <Card className="p-7">
      <div className="feature-icon">{icon}</div>
      <h2 className="mt-7 text-2xl font-semibold">{title}</h2>
      <p className="mt-2 text-slate-400">{copy}</p>
      <div className="my-8 text-5xl font-bold">
        {count}
        <span className="ml-2 text-sm font-normal text-slate-500">
          agreements
        </span>
      </div>
      <Link to={href} className="text-link">
        Open workspace <ArrowRight size={15} />
      </Link>
    </Card>
  );
}
export function LandlordDashboard() {
  const { account } = useWallet();
  const { properties, agreements, loading } = useData();
  const rows = agreements.filter(
    (a) => a.landlord.toLowerCase() === account.toLowerCase(),
  );
  const active = rows.filter((a) => a.status === 1n);
  const pending = rows.filter((a) => a.status === 0n);
  const rent = rows.reduce((s, a) => s + a.totalRentCollected, 0n);
  const escrow = active.reduce((s, a) => s + a.securityDeposit, 0n);
  return (
    <Page
      eyebrow="Landlord dashboard"
      title="Portfolio, payments and approvals"
      copy="Statistics below are derived from contract reads for this wallet; listings remain explicitly off-chain."
    >
      {loading ? (
        <Skeleton />
      ) : (
        <>
          <div className="stat-grid">
            <Stat
              label="Your local listings"
              value={String(
                properties.filter(
                  (p) => p.landlord.toLowerCase() === account.toLowerCase(),
                ).length,
              )}
            />
            <Stat
              label="Active agreements"
              value={String(active.length)}
              accent="text-emerald-300"
            />
            <Stat
              label="Pending approval"
              value={String(pending.length)}
              accent="text-amber-300"
            />
            <Stat label="Total rent recorded" value={eth(rent)} />
            <Stat
              label="Deposit escrow"
              value={eth(escrow)}
              accent="text-violet-300"
            />
          </div>
          <AgreementTable rows={rows} />
        </>
      )}
    </Page>
  );
}
export function TenantDashboard() {
  const { account } = useWallet();
  const { agreements, loading } = useData();
  const rows = agreements.filter(
    (a) => a.tenant.toLowerCase() === account.toLowerCase(),
  );
  const active = rows.filter((a) => a.status === 1n);
  const paid = rows.reduce((s, a) => s + a.totalRentCollected, 0n);
  const escrow = active.reduce((s, a) => s + a.securityDeposit, 0n);
  return (
    <Page
      eyebrow="Tenant dashboard"
      title="Your lease, escrow and rent timeline"
      copy="Every amount shown here is read from the configured RentChain contract."
    >
      {loading ? (
        <Skeleton />
      ) : (
        <>
          <div className="stat-grid">
            <Stat
              label="Active agreements"
              value={String(active.length)}
              accent="text-emerald-300"
            />
            <Stat
              label="Pending invitations"
              value={String(rows.filter((a) => a.status === 0n).length)}
              accent="text-amber-300"
            />
            <Stat label="Total rent paid" value={eth(paid)} />
            <Stat
              label="Deposit held"
              value={eth(escrow)}
              accent="text-violet-300"
            />
          </div>
          <AgreementTable rows={rows} />
        </>
      )}
    </Page>
  );
}
function AgreementTable({
  rows,
}: {
  rows: ReturnType<typeof useData>["agreements"];
}) {
  return (
    <Card className="mt-6 overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/10 p-5">
        <h2 className="font-semibold">Agreement status</h2>
        <Link to="/agreements" className="text-link">
          View all <ArrowRight size={14} />
        </Link>
      </div>
      {rows.length === 0 ? (
        <div className="p-8 text-center text-slate-500">
          No on-chain agreements for this role.
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Monthly rent</th>
                <th>Status</th>
                <th>Total collected</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id.toString()}>
                  <td>#{a.id.toString()}</td>
                  <td>{eth(a.monthlyRent)}</td>
                  <td>
                    <Badge
                      tone={
                        a.status === 1n
                          ? "green"
                          : a.status === 4n
                            ? "red"
                            : "amber"
                      }
                    >
                      {statusNames[Number(a.status)]}
                    </Badge>
                  </td>
                  <td>{eth(a.totalRentCollected)}</td>
                  <td>
                    <Link className="text-link" to={`/agreements/${a.id}`}>
                      Inspect
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
export const DashboardIcons = { FileClock, HandCoins, ShieldCheck };
