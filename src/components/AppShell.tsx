"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LogOut } from "lucide-react";
import { useWallet } from "./WalletProvider";
import { MetaMaskFox } from "./SignIn";
import { Ribbon } from "./Ribbon";
import { APP } from "@/app.config";
import { shortAddr } from "@/lib/format";

type Toast = { id: number; text: string; err?: boolean };
const ToastCtx = createContext<(text: string, err?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

const SessionCtx = createContext<string>("");
/** The signed in wallet address (from the server session). */
export const useAddress = () => useContext(SessionCtx);

export function Brand() {
  return (
    <Link href="/" className="brand">
      <span className="brand-mark">{APP.mark}</span>
      <span className="brand-name">{APP.name}</span>
    </Link>
  );
}

export function AppShell({ address, children }: { address: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const w = useWallet();
  const rm = useReducedMotion();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [leaving, setLeaving] = useState(false);

  const toast = useCallback((text: string, err?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, err }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  // No automatic wallet popup here. Pages call w.connect(true) only when a signature is needed.

  async function disconnect() {
    setLeaving(true);
    await w.disconnect();
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  const mismatch = w.address && w.address !== address;

  return (
    <SessionCtx.Provider value={address}>
      <ToastCtx.Provider value={toast}>
        <div className="rails">
          <header className="topbar">
            <div className="topbar-l"><Brand /></div>
            <nav className="nav" aria-label="Main">
              {APP.nav.map((n) => (
                <Link key={n.href} href={n.href} className={pathname === n.href ? "active" : ""} aria-current={pathname === n.href ? "page" : undefined}>
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="topbar-r">
              <span className="wallet-chip" title={address}>
                <MetaMaskFox size={16} />
                {shortAddr(address)}
                <span className={`tick ${w.address ? "on" : ""}`} title={w.address ? "MetaMask connected" : "MetaMask not connected in this tab"} />
              </span>
              <button className="cmd cmd-danger" onClick={disconnect} disabled={leaving}>
                <LogOut className="icn" aria-hidden />
                {leaving ? "Leaving…" : "Disconnect wallet"}
              </button>
            </div>
          </header>
          <Ribbon address={address} />
          {mismatch && (
            <div className="notice notice-warn" style={{ margin: "16px 24px 0" }}>
              MetaMask switched to {shortAddr(w.address!)}. You are signed in as {shortAddr(address)}. Disconnect and sign in again to use the new account.
            </div>
          )}
          <main style={{ flex: 1 }}>{children}</main>
          <footer className="footer">
            <span>{APP.name} · {APP.track} · Long Tail hackathon</span>
            <span className="attr">
              Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>
            </span>
          </footer>
        </div>
        <div className="toast-wrap" role="status" aria-live="polite">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                className={`toast ${t.err ? "err" : ""}`}
                initial={rm ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </ToastCtx.Provider>
    </SessionCtx.Provider>
  );
}
