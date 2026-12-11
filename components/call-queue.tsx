"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const supabase = createClient();
const STATES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" ");
const COUNTS = [25, 50, 100, 200];

type Q = {
  id: string; legal_name: string; owner_name?: string | null; phone?: string | null; email?: string | null;
  city?: string | null; state?: string | null; power_units?: number | null; usdot: string; mc_number?: string | null;
  stage: string; authority_added?: string | null; equipment_likely?: string | null;
};
type Outcome = { key: string; label: string; stage: string; follow?: number; tone?: string };

const OUTCOMES: Outcome[] = [
  { key: "no_answer", label: "No answer", stage: "Contacted", follow: 2 },
  { key: "voicemail", label: "Left voicemail", stage: "Contacted", follow: 2 },
  { key: "wrong_number", label: "Wrong or dead number", stage: "Lost" },
  { key: "reached_callback", label: "Call back later", stage: "Contacted", follow: 1 },
  { key: "reached_interested", label: "Interested", stage: "Opportunity", tone: "good" },
  { key: "onboarded", label: "Signed on board", stage: "Customer", tone: "good" },
  { key: "other_dispatcher", label: "Has a dispatcher", stage: "Lost" },
  { key: "reached_not_interested", label: "Not interested", stage: "Lost" }
];

function copy(text: string) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const el = document.createElement("textarea");
  el.value = text; el.style.position = "fixed"; el.style.opacity = "0";
  document.body.appendChild(el); el.select();
  try { document.execCommand("copy"); } finally { document.body.removeChild(el); }
  return Promise.resolve();
}
const digits = (p?: string | null) => (p || "").replace(/[^0-9+]/g, "");
const prettyPhone = (p?: string | null) => {
  const d = (p || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : (p || "");
};

export default function CallQueue({ me, onEmail }: { me: { id: string; full_name: string }; onEmail: (l: Q) => void }) {
  const [count, setCount] = useState(50);
  const [custom, setCustom] = useState("");
  const [state, setState] = useState("");
  const [order, setOrder] = useState("created_at");
  const [scope, setScope] = useState("fresh");
  const [queue, setQueue] = useState<Q[]>([]);
  const [i, setI] = useState(0);
  const [done, setDone] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");
  const [follow, setFollow] = useState(1);
  const [note, setNote] = useState("");

  const wanted = Math.min(500, Math.max(1, Number(custom) || count));
  const lead = queue[i];

  async function build() {
    setBusy(true); setMsg("");
    try {
      let q: any = supabase.from("lead_list").select("id,legal_name,owner_name,phone,email,city,state,power_units,usdot,mc_number,stage,authority_added,equipment_likely")
        .eq("do_not_contact", false).not("phone", "is", null).neq("phone", "");
      if (scope === "fresh") q = q.eq("stage", "Prospect");
      if (scope === "mine") q = q.eq("assigned_to", me.id).in("stage", ["Prospect", "Contacted"]);
      if (scope === "followups") q = q.eq("assigned_to", me.id).not("follow_up_at", "is", null).lte("follow_up_at", new Date(Date.now() + 86400000).toISOString());
      if (state) q = q.eq("state", state);
      const { data, error } = await q.order(order, { ascending: false, nullsFirst: false }).limit(wanted);
      if (error) throw error;
      const rows = (data || []) as Q[];
      setQueue(rows); setI(0); setDone({});
      if (!rows.length) setMsg("No callable carriers match. Try another state or 'Not yet called'.");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Could not build the queue."); }
    finally { setBusy(false); }
  }

  function next() { setNote(""); setFollow(1); if (i + 1 < queue.length) setI(i + 1); else setMsg("Queue finished. Build another one."); }

  async function log(o: Outcome) {
    if (!lead) return;
    setBusy(true); setMsg("");
    try {
      const f = o.key === "reached_callback" ? follow : o.follow;
      const a = await supabase.from("lead_activity").insert({ lead_id: lead.id, rep_id: me.id, kind: "outcome", detail: o.key });
      if (a.error) throw a.error;
      if (note.trim()) await supabase.from("lead_activity").insert({ lead_id: lead.id, rep_id: me.id, kind: "note", detail: note.trim() });
      const patch: Record<string, unknown> = { stage: o.stage, last_contact_at: new Date().toISOString() };
      patch.follow_up_at = f ? new Date(Date.now() + f * 86400000).toISOString() : null;
      const { error } = await supabase.from("leads").update(patch).eq("id", lead.id);
      if (error) throw error;
      setDone(d => ({ ...d, [lead.id]: o.label }));
      if (o.key !== "onboarded" && o.key !== "reached_interested") next();
      else setMsg(`${o.label}. Use "Email this carrier" to send the welcome email, then press Next lead.`);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Could not save."); }
    finally { setBusy(false); }
  }

  async function dnc() {
    if (!lead || !window.confirm(`Add ${lead.legal_name} to Do Not Contact? They will never be dialed again.`)) return;
    setBusy(true); setMsg("");
    try {
      const { error } = await supabase.rpc("mark_lead_dnc", { p_lead_id: lead.id, p_reason: "asked not to be called" });
      if (error) throw error;
      setDone(d => ({ ...d, [lead.id]: "Do not contact" }));
      next();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Could not add to DNC."); }
    finally { setBusy(false); }
  }

  async function doCopy(text: string, key: string) {
    try { await copy(text); setCopied(key); setTimeout(() => setCopied(""), 1600); } catch { setMsg("Copy failed. Select the text manually."); }
  }

  if (!queue.length) {
    return (
      <section className="panel">
        <div className="panel-heading"><div><h2>Call sequence</h2><p>Pick how many carriers you want, then call them one after another without opening each lead.</p></div></div>
        <div className="seq-setup">
          <div className="form-field"><label>How many carriers</label>
            <div className="chip-row">{COUNTS.map(n => <button key={n} type="button" className={`chip-btn ${!custom && count === n ? "on" : ""}`} onClick={() => { setCount(n); setCustom(""); }}>{n}</button>)}
              <input className="chip-input" inputMode="numeric" placeholder="Other" value={custom} onChange={e => setCustom(e.target.value.replace(/\D/g, "").slice(0, 3))} /></div></div>
          <div className="form-field"><label>Who to call</label>
            <select value={scope} onChange={e => setScope(e.target.value)}>
              <option value="fresh">Not yet called (new leads)</option>
              <option value="mine">My leads still open</option>
              <option value="followups">My follow-ups due</option>
            </select></div>
          <div className="form-field"><label>State</label>
            <select value={state} onChange={e => setState(e.target.value)}><option value="">All states</option>{STATES.map(s => <option key={s}>{s}</option>)}</select></div>
          <div className="form-field"><label>Order</label>
            <select value={order} onChange={e => setOrder(e.target.value)}><option value="created_at">Newest added first</option><option value="power_units">Most trucks first</option><option value="authority_added">Newest authority first</option></select></div>
          <button className="button primary" disabled={busy} onClick={build}>{busy ? "Building…" : `Start sequence (${wanted})`}</button>
        </div>
        {msg && <p className="form-message" style={{ margin: "0 20px 20px" }}>{msg}</p>}
        <p className="muted" style={{ margin: "0 20px 20px" }}>Carriers on the Do Not Contact list and carriers without a phone number are never included.</p>
      </section>
    );
  }

  const finished = i >= queue.length - 1 && !!done[lead?.id];
  return (
    <div className="seq-wrap single">
      <section className="panel seq-card">
        <div className="seq-top">
          <div><span className="tag">Lead {i + 1} of {queue.length}</span> <small className="muted">{Object.keys(done).length} done</small></div>
          <div><button className="button small secondary" onClick={() => { setQueue([]); setMsg(""); }}>End sequence</button></div>
        </div>
        <div className="seq-bar"><i style={{ width: `${(Object.keys(done).length / queue.length) * 100}%` }} /></div>
        <h2 className="seq-name">{lead.legal_name}</h2>
        <p className="muted">{[lead.owner_name && `Owner: ${lead.owner_name}`, [lead.city, lead.state].filter(Boolean).join(", "), lead.power_units != null && `${lead.power_units} trucks`, `USDOT ${lead.usdot}`].filter(Boolean).join(" · ")}</p>
        {done[lead.id] && <p className="form-message">Saved: {done[lead.id]}</p>}

        <div className="seq-phone">
          <b>{prettyPhone(lead.phone)}</b>
          <div>
            <button className="button primary" onClick={() => doCopy(digits(lead.phone), "phone")}>{copied === "phone" ? "Copied ✓" : "Copy number"}</button>
            <a className="button secondary" href={`tel:${digits(lead.phone)}`}>Call</a>
          </div>
        </div>

        <h3 className="seq-h">Result of this call</h3>
        <div className="seq-out">
          {OUTCOMES.map(o => <button key={o.key} disabled={busy} className={`button small ${o.tone === "good" ? "primary" : "secondary"}`} onClick={() => log(o)}>{o.label}</button>)}
          <button disabled={busy} className="button small danger" onClick={dnc}>Do not contact</button>
          <button type="button" className="button small secondary" onClick={() => onEmail(lead)}>Email this carrier</button>
        </div>
        <div className="seq-row">
          <label className="muted">If call back, in
            <select value={follow} onChange={e => setFollow(Number(e.target.value))}>{[1, 2, 3, 5, 7, 14].map(d => <option key={d} value={d}>{d} day{d > 1 ? "s" : ""}</option>)}</select></label>
          <input placeholder="Quick note (saved with the result)" value={note} onChange={e => setNote(e.target.value)} />
        </div>
        {msg && <p className="form-message">{msg}</p>}
        <div className="seq-nav">
          <button className="button small secondary" disabled={i === 0} onClick={() => { setI(i - 1); setNote(""); }}>Previous</button>
          <button className="button small secondary" disabled={i + 1 >= queue.length} onClick={next}>{done[lead.id] ? "Next lead" : "Skip"}</button>
        </div>
        {finished && <p className="muted">That was the last carrier in this sequence.</p>}
      </section>
    </div>
  );
}
