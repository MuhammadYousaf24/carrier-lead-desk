"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const POINTS = [
  ["Fresh authorities, verified", "New-authority carriers pulled from FMCSA and screened for active authority and insurance."],
  ["Built for the call", "Copy the number, log the result, move to the next carrier in one tap."],
  ["Nothing falls through", "Follow-ups, Do Not Contact and call history stay on every carrier automatically."]
];

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setMessage(""); setOk(false);
    try {
      const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign-in failed.");
    } finally { setBusy(false); }
  }

  async function sendMagicLink() {
    if (!email.trim()) { setOk(false); setMessage("Enter your email address first."); return; }
    setBusy(true); setMessage("");
    try {
      const { error } = await createClient().auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard` }
      });
      if (error) throw error;
      setOk(true); setMessage("Sign-in link sent. Check your email.");
    } catch (error) {
      setOk(false); setMessage(error instanceof Error ? error.message : "Could not send the sign-in link.");
    } finally { setBusy(false); }
  }

  return (
    <main className="auth-page">
      <section className="auth-side">
        <div className="auth-orb a" /><div className="auth-orb b" />
        <div className="auth-brand"><div className="brand-mark">CL</div><b>Carrier Lead Desk</b></div>
        <div className="auth-copy">
          <p className="auth-kicker">FOR TRUCK DISPATCHERS</p>
          <h2>Find new carriers. Call them. Sign them.</h2>
          <ul>{POINTS.map(([t, d]) => <li key={t}><i /><div><b>{t}</b><span>{d}</span></div></li>)}</ul>
        </div>
        <small className="auth-foot">Private workspace. Access is by invitation only.</small>
      </section>

      <section className="auth-main">
        <div className="auth-box">
          <div className="auth-brand mobile"><div className="brand-mark">CL</div><b>Carrier Lead Desk</b></div>
          <h1>Welcome back</h1>
          <p className="muted">Sign in to your workspace.</p>
          <form onSubmit={signIn} className="auth-form">
            <label>Email address
              <input type="email" autoComplete="username" placeholder="you@company.com" value={email} onChange={e => setEmail(e.target.value)} required />
            </label>
            <label>Password
              <span className="pw-wrap">
                <input type={show ? "text" : "password"} autoComplete="current-password" placeholder="Your password" value={password} onChange={e => setPassword(e.target.value)} required />
                <button type="button" className="pw-toggle" onClick={() => setShow(v => !v)}>{show ? "Hide" : "Show"}</button>
              </span>
            </label>
            {message && <p className={`form-message ${ok ? "ok" : ""}`}>{message}</p>}
            <button className="button primary full auth-btn" disabled={busy}>{busy ? "Please wait…" : "Sign in"}</button>
          </form>
          <div className="auth-or"><span>or</span></div>
          <button className="button secondary full" onClick={sendMagicLink} disabled={busy}>Email me a sign-in link</button>
          <p className="auth-help">No account yet? Ask your administrator for an invitation.</p>
        </div>
      </section>
    </main>
  );
};
