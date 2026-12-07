import {
  Building2,
  FileCheck2,
  History,
  Home,
  Landmark,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  WalletCards,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { WalletButton } from "./WalletButton";
import { ToastHost, TxModal } from "./UI";
const links = [
  [/^\/$/, "Home", Home, "/"],
  [/^\/explore/, "Explore", Search, "/explore"],
  [/^\/dashboard/, "Dashboard", Landmark, "/dashboard"],
  [/^\/agreements/, "Agreements", FileCheck2, "/agreements"],
  [/^\/payments/, "Payments", WalletCards, "/payments"],
  [/^\/activity/, "Activity", History, "/activity"],
  [/^\/settings/, "Settings", Settings, "/settings"],
] as const;
export function Layout() {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.theme !== "light");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  return (
    <div className="min-h-screen">
      <header className="nav">
        <Link to="/" className="logo">
          <span>
            <Building2 size={19} />
          </span>
          RentChain
        </Link>
        <nav className={open ? "navlinks open" : "navlinks"}>
          {links.map(([, label, Icon, to]) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon size={15} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button
            className="icon-btn"
            aria-label="Toggle theme"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <WalletButton />
          <button className="icon-btn md:hidden" onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="border-t border-white/5 px-5 py-8 text-center text-sm text-slate-500">
        RentChain · Sepolia demonstration · Not legal advice or a legally
        binding contract by default.
      </footer>
      <TxModal />
      <ToastHost />
    </div>
  );
}
export function Page({
  eyebrow,
  title,
  copy,
  actions,
  children,
}: {
  eyebrow: string;
  title: string;
  copy: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="page">
      <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="page-title">{title}</h1>
          <p className="mt-3 max-w-2xl text-slate-400">{copy}</p>
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}
