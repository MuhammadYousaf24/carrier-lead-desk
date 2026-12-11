"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const supabase = createClient();

export type EmailLead = { id: string; legal_name: string; owner_name?: string | null; email?: string | null; phone?: string | null; state?: string | null };

const TEMPLATES: { key: string; label: string; text: string }[] = [
  { key: "welcome", label: "Welcome (signed on board)", text: `Subject: Welcome aboard, {carrier}

Hi {owner},

Thanks for speaking with me today. I'm glad to have {carrier} on board.

Here is what happens next:
1. Send me your MC authority letter, W-9 and certificate of insurance.
2. Tell me the lanes and rates you prefer and the days you want to run.
3. I will start sending loads that fit your truck.

You can reach me directly at any time.

Best regards,
{rep}
{company}
{address}` },
  { key: "followup", label: "After call (interested)", text: `Subject: Nice speaking with you, {carrier}

Hi {owner},

Thanks for taking my call. As discussed, I help owner-operators find well-paying loads and handle the paperwork so you can focus on driving.

If you'd like to try it, reply to this email or call me back and we can get started the same day.

Best regards,
{rep}
{company}
{address}` }
];

const firstName = (n?: string | null) => {
  const w = (n || "").trim().split(/\s+/)[0] || "";
  return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : "";
};

function copy(text: string) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const el = document.createElement("textarea");
  el.value = text; el.style.position = "fixed"; el.style.opacity = "0";
  document.body.appendChild(el); el.select();
  try { document.execCommand("copy"); } finally { document.body.removeChild(el); }
  return Promise.resolve();
}

export default function EmailPage({ me, company, address, initial }: { me: { full_name: string }; company: string; address: string; initial: EmailLead | null }) {
  const [key, setKey] = useState("welcome");
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [lead, setLead] = useState<EmailLead | null>(initial);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<EmailLead[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved: Record<string, string> = {};
      TEMPLATES.forEach(t => { const v = localStorage.getItem("cld_tpl_" + t.key); if (v) saved[t.key] = v; });
      setTexts(saved);
    } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => { if (initial) setLead(initial); }, [initial]);

  useEffect(() => {
    const term = q.replace(/[^a-zA-Z0-9 ]/g, " ").trim();
    if (term.length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.from("lead_list").select("id,legal_name,owner_name,email,phone,state")
        .or(`legal_name.ilike.%${term}%,owner_name.ilike.%${term}%,mc_number.ilike.%${term}%,phone.ilike.%${term}%`).limit(8);
      setResults((data || []) as EmailLead[]);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const tpl = TEMPLATES.find(t => t.key === key)!;
  const text = texts[key] ?? tpl.text;
  function setText(v: string) {
    setTexts(s => ({ ...s, [key]: v }));
    try { localStorage.setItem("cld_tpl_" + key, v); } catch { /* ignore */ }
  }
  function reset() {
    setTexts(s => { const n = { ...s }; delete n[key]; return n; });
    try { localStorage.removeItem("cld_tpl_" + key); } catch { /* ignore */ }
  }

  const mail = useMemo(() => {
    const l = lead;
    const filled = text
      .replaceAll("{owner}", firstName(l?.owner_name) || "there")
      .replaceAll("{carrier}", l?.legal_name || "your company")
      .replaceAll("{rep}", me.full_name)
      .replaceAll("{company}", company || "")
      .replaceAll("{address}", address || "")
      .replaceAll("{state}", l?.state || "").trim();
    const m = filled.match(/^Subject:\s*(.*)\n+/i);
    return { subject: m ? m[1] : "", body: m ? filled.slice(m[0].length) : filled };
  }, [text, lead, me.full_name, company, address]);

  const to = lead?.email || "";
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`;
  const mailto = `mailto:${to}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`;

  return (
    <div className="seq-wrap">
      <section className="panel seq-card">
        <div className="seq-top"><h3 style={{ margin: 0 }}>Email templates</h3></div>
        <p className="muted">Write it once. Pick a carrier on the right and it fills in their details. Nothing is sent until you press send in your own mail.</p>
        <div className="chip-row">{TEMPLATES.map(t => <button key={t.key} type="button" className={`chip-btn ${key === t.key ? "on" : ""}`} onClick={() => setKey(t.key)}>{t.label}</button>)}</div>
        <textarea className="seq-tpl" value={text} onChange={e => setText(e.target.value)} rows={16} />
        <small className="muted">Placeholders: {"{owner} {carrier} {rep} {company} {address} {state}"}. The first line starting with Subject: becomes the subject. Saved on this device. <button className="text-button" onClick={reset}>Reset this template</button></small>
        {(!company || !address) && <p className="muted">Tip: ask your administrator to add the company name and address in Settings so they appear in the signature.</p>}
      </section>

      <section className="panel seq-card">
        <div className="seq-top"><h3 style={{ margin: 0 }}>Send to a carrier</h3></div>
        <div className="form-field"><label>Find carrier (name, owner, MC or phone)</label><input value={q} onChange={e => setQ(e.target.value)} placeholder="Start typing…" /></div>
        {results.length > 0 && <div className="seq-results">{results.map(r => <button key={r.id} type="button" onClick={() => { setLead(r); setQ(""); setResults([]); }}><b>{r.legal_name}</b><small>{[r.owner_name, r.state, r.email || "no email"].filter(Boolean).join(" · ")}</small></button>)}</div>}
        <div className="seq-mail">
          <small className="muted">{lead ? <>To: <b>{lead.email || "no email on file"}</b> ({lead.legal_name})</> : "No carrier selected. Preview uses sample wording."}</small>
          <b>{mail.subject}</b>
          <pre>{mail.body}</pre>
        </div>
        <div className="seq-out">
          <a className="button primary" target="_blank" rel="noreferrer" href={gmail}>Open in Gmail</a>
          <a className="button secondary" href={mailto}>Open in mail app</a>
          <button className="button secondary" onClick={async () => { try { await copy(`${mail.subject}\n\n${mail.body}`); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* ignore */ } }}>{copied ? "Copied ✓" : "Copy email"}</button>
        </div>
        {lead && !lead.email && <p className="muted">No email on file. Ask for it on the call and add it on the lead page.</p>}
      </section>
    </div>
  );
}
