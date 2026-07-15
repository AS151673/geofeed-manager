"use client";

import { FormEvent, useState } from "react";
import {
  ArrowRight,
  Check,
  CircleDot,
  Database,
  Eye,
  EyeOff,
  Globe2,
  LoaderCircle,
  Network,
} from "lucide-react";
import { apiRequest } from "@/components/api";

interface AuthScreenProps {
  onAuthenticated: () => Promise<void>;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps): React.ReactElement {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      await apiRequest(`/api/auth/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await onAuthenticated();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  function useDemo(email: string, password: string): void {
    const emailInput = document.querySelector<HTMLInputElement>('input[name="email"]');
    const passwordInput = document.querySelector<HTMLInputElement>('input[name="password"]');
    if (emailInput && passwordInput) {
      emailInput.value = email;
      passwordInput.value = password;
      emailInput.dispatchEvent(new Event("input", { bubbles: true }));
      passwordInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-context" aria-label="AtlasFeed service status">
        <div className="auth-brand">
          <div className="brand-mark" aria-hidden="true">
            <span>AF</span>
          </div>
          <span>AtlasFeed</span>
        </div>

        <div className="auth-context-body">
          <p className="eyebrow">Network data operations</p>
          <h1>Publish accurate geofeeds from one control plane.</h1>
          <p className="auth-lead">
            Manage delegated prefixes, location records, feed membership, and custom publication
            domains across every account.
          </p>

          <div className="auth-signal-panel">
            <div className="signal-header">
              <span>Publication network</span>
              <span className="status-inline status-online">
                <CircleDot size={12} /> Operational
              </span>
            </div>
            <div className="signal-route" aria-hidden="true">
              <div className="signal-node"><Network size={18} /></div>
              <span />
              <div className="signal-node"><Database size={18} /></div>
              <span />
              <div className="signal-node signal-node-live"><Globe2 size={18} /></div>
            </div>
            <div className="signal-labels">
              <span>Authorized prefix</span>
              <span>Location records</span>
              <span>Published CSV</span>
            </div>
          </div>

          <div className="auth-checks">
            <span><Check size={15} /> RFC 8805 output</span>
            <span><Check size={15} /> IPv4 and IPv6</span>
            <span><Check size={15} /> Custom domains</span>
          </div>
        </div>

        <p className="auth-footnote">AtlasFeed control plane · Hong Kong region</p>
      </section>

      <section className="auth-form-area">
        <div className="auth-form-wrap">
          <div className="mobile-auth-brand">
            <div className="brand-mark"><span>AF</span></div>
            <span>AtlasFeed</span>
          </div>
          <div className="auth-heading">
            <p className="eyebrow">{mode === "login" ? "Welcome back" : "Create account"}</p>
            <h2>{mode === "login" ? "Sign in to your workspace" : "Start your first geofeed"}</h2>
            <p>
              {mode === "login"
                ? "Use your AtlasFeed account credentials."
                : "Every new account includes one active geofeed."}
            </p>
          </div>

          <div className="segmented auth-segmented" aria-label="Authentication mode">
            <button
              type="button"
              className={mode === "login" ? "active" : ""}
              onClick={() => { setMode("login"); setError(""); }}
            >
              Sign in
            </button>
            <button
              type="button"
              className={mode === "register" ? "active" : ""}
              onClick={() => { setMode("register"); setError(""); }}
            >
              Create account
            </button>
          </div>

          <form className="auth-form" onSubmit={submit}>
            {mode === "register" ? (
              <label className="field">
                <span>Full name</span>
                <input name="name" autoComplete="name" placeholder="Alex Morgan" required />
              </label>
            ) : null}
            <label className="field">
              <span>Email address</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@network.example"
                required
              />
            </label>
            <label className="field">
              <span>Password</span>
              <div className="input-with-action">
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowPassword((visible) => !visible)}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>

            {error ? <div className="form-error" role="alert">{error}</div> : null}
            <button className="button button-primary button-block" disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={17} /> : null}
              {mode === "login" ? "Sign in" : "Create account"}
              {!busy ? <ArrowRight size={17} /> : null}
            </button>
          </form>

          {mode === "login" ? (
            <div className="demo-access">
              <div className="divider"><span>Demo access</span></div>
              <div className="demo-buttons">
                <button type="button" onClick={() => useDemo("alex@atlasnet.example", "demo1234")}>
                  <span>User workspace</span>
                  <small>alex@atlasnet.example</small>
                </button>
                <button type="button" onClick={() => useDemo("admin@atlasfeed.local", "admin1234")}>
                  <span>Admin workspace</span>
                  <small>admin@atlasfeed.local</small>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
