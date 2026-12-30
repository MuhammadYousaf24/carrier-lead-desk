"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const supabase = createClient();

type Row = {
  id: string; legal_name: string; owner_name?: string | null; phone?: string | null; city?: string | null; state?: string | null;
  power_units?: number | null; usdot: string; mc_number?: string | null; authority_added?: string | null; stage: string; follow_up_at?: string | null;
};
type Overview = { total: number; week: number; due: number; missed: number; stages: Record<string, number> } | null;
type Quality = { called: number; live: number; dead: number; no_answer: number } | null;

const STAGE_ORDER = ["Prospect", "Contacted", "Opportunity", "Trial", "Customer"];
const STAGE_LABEL: Record<string, string> = { Prospect: "Not called", Contacted: "Contacted", Opportunity: "Interested", Trial: "Trial run", Customer: "Signed" };

export function authorityAge(date?: string | null) {
  if (!date) return null;
  const d = Math.floor((Date.now() - new Date(date).getTime()) / 86400000);
  return d < 0 ? 0 : d;
}
export function ageTone(d: number | null) {
  if (d === null) return "none";
  return d <= 7 ? "hot" : d <= 30 ? "warm" : "cool";
}
const digits = (p?: string | null) => (p || "").replace(/[^0-9+]/g, "");
const pretty = (p?: string | null) => {
  const d = (p || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : (p || "—");
};
async function copyText(t: string) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
  const el = document.createElement("textarea"); el.value = t; document.body.appendChild(el); el.select();
  try { document.execCommand("copy"); } finally { document.body.removeChild(el); }
}

export default function DispatchBoard({ me, isAdmin, overview, quality, onRun, onFind, onOpen }: {
  me: { id: string; full_name: string }; isAdmin: boolean; overview: Overview; quality: Quality;
  onRun: () => void; onFind: () => void; onOpen: (id: string) => void;
}) {
  const [view, setView] = useState<"fresh" | "due">("fresh");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [ages, setAges] = useState<number[] | null>(null);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    let live = true;
    setLoading(true);
    (async () => {
      let q: any = supabase.from("lead_list").select("id,legal_name,owner_name,phone,city,state,power_units,usdot,mc_number,authority_added,stage,follow_up_at")
        .eq("do_not_contact", false).not("phone", "is", null).neq("phone", "");
      if (view === "fresh") q = q.eq("stage", "Prospect").order("authority_added", { ascending: false, nullsFirst: false });
      else q = q.eq("assigned_to", me.id).not("follow_up_at", "is", null).lte("follow_up_at", new Date(Date.now() + 86400000).toISOString()).order("follow_up_at", { ascending: true });
      const { data } = await q.limit(10);
      if (live) { setRows((data || []) as Row[]); setLoading(false); }
    })().catch(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [view, me.id]);

  useEffect(() => {
    supabase.from("lead_list").select("authority_added").not("authority_added", "is", null).limit(5000).then(({ data }) => {
      const b = [0, 0, 0, 0, 0];
      (data || []).forEach((r: any) => {
        const d = authorityAge(r.authority_added); if (d === null) return;
        b[d <= 7 ? 0 : d <= 30 ? 1 : d <= 60 ? 2 : d <= 90 ? 3 : 4]++;
      });
      setAges(b);
    });
  }, []);

  const live = quality && quality.called > 0 ? Math.round(quality.live / quality.called * 100) : null;
  const maxAge = Math.max(1, ...(ages || [1]));
  const ageLabels = ["0–7 days", "8–30 days", "31–60 days", "61–90 days", "90+ days"];
  const ageTones = ["hot", "warm", "cool", "cool", "cool"];

  return (
    <section className="db">
      <div className="db-strip">
        <div><span>Carriers on board</span><b>{overview ? overview.total.toLocaleString() : "…"}</b></div>
        <div><span>Added this week</span><b>{overview ? overview.week : "…"}</b></div>
        <div className={overview && overview.due > 0 ? "alert" : ""}><span>Calls due</span><b>{overview ? overview.due : "…"}</b></div>
        <div className={overview && overview.missed > 0 ? "alert" : ""}><span>Missed calls · 7d</span><b>{overview ? overview.missed : "…"}</b></div>
        <div><span>Live-lead rate</span><b>{live === null ? "—" : `${live}%`}</b></div>
        <div><span>Trucks signed</span><b>{overview ? overview.stages["Customer"] || 0 : "…"}</b></div>
      </div>

      <div className="db-grid">
        <div className="db-panel db-board">
          <div className="db-head">
            <div>
              <h2>Call board</h2>
              <p>{view === "fresh" ? "Newest authorities first. Fresh carriers haven't picked a dispatcher yet." : "Follow-ups assigned to you that are due today or overdue."}</p>
            </div>
            <div className="db-actions">
              <button className="db-btn copper" onClick={onRun}>Start call run</button>
              {isAdmin && <button className="db-btn" onClick={onFind}>Find carriers</button>}
            </div>
          </div>
          <div className="db-tabs">
            <button className={view === "fresh" ? "on" : ""} onClick={() => setView("fresh")}>Fresh authorities</button>
            <button className={view === "due" ? "on" : ""} onClick={() => setView("due")}>Calls due{overview && overview.due ? ` (${overview.due})` : ""}</button>
          </div>
          <div className="db-scroll">
            <table className="db-table">
              <thead><tr><th>Authority</th><th>Carrier</th><th>MC / DOT</th><th>State</th><th>Trucks</th><th>Phone</th><th></th></tr></thead>
              <tbody>
                {rows.map(r => {
                  const d = authorityAge(r.authority_added);
                  return (
                    <tr key={r.id} onClick={() => onOpen(r.id)}>
                      <td><span className={`db-age ${ageTone(d)}`}>{d === null ? "—" : d === 0 ? "TODAY" : `DAY ${d}`}</span></td>
                      <td><b>{r.legal_name}</b>{r.owner_name && <small>{r.owner_name}</small>}</td>
                      <td className="mono">{r.mc_number || "—"}<small className="mono">DOT {r.usdot}</small></td>
                      <td className="mono">{r.state || "—"}</td>
                      <td className="mono">{r.power_units ?? "—"}</td>
                      <td className="mono">{pretty(r.phone)}</td>
                      <td className="db-row-actions">
                        <button className="db-mini" onClick={e => { e.stopPropagation(); copyText(digits(r.phone)); setCopied(r.id); setTimeout(() => setCopied(""), 1400); }}>{copied === r.id ? "Copied" : "Copy"}</button>
                        <a className="db-mini solid" href={`tel:${digits(r.phone)}`} onClick={e => e.stopPropagation()}>Call</a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && <div className="db-empty">{loading ? "Loading the board…" : view === "fresh" ? "No uncalled carriers with a phone number. Find more carriers to fill the board." : "Nothing due. Calls you schedule will show up here."}</div>}
          </div>
        </div>

        <div className="db-side">
          <div className="db-panel">
            <div className="db-head"><div><h2>Pipeline</h2><p>Where your carriers stand</p></div></div>
            <div className="db-lanes">
              {STAGE_ORDER.map((s, i) => {
                const n = overview?.stages[s] || 0;
                return <div key={s} className={`db-lane ${s === "Customer" ? "final" : ""}`}><span className="n">{n}</span><span className="l">{STAGE_LABEL[s]}</span>{i < STAGE_ORDER.length - 1 && <i />}</div>;
              })}
            </div>
          </div>

          <div className="db-panel">
            <div className="db-head"><div><h2>Call results</h2><p>Of carriers you've called, who really picked up</p></div></div>
            {quality && quality.called > 0 ? <div className="db-pad">
              <div className="db-stack">
                <i className="a" style={{ width: `${quality.live / quality.called * 100}%` }} />
                <i className="b" style={{ width: `${quality.no_answer / quality.called * 100}%` }} />
                <i className="c" style={{ width: `${quality.dead / quality.called * 100}%` }} />
              </div>
              <div className="db-legend">
                <span><u className="a" />Reached a person <b>{quality.live}</b></span>
                <span><u className="b" />No answer <b>{quality.no_answer}</b></span>
                <span><u className="c" />Dead or wrong <b>{quality.dead}</b></span>
              </div>
            </div> : <p className="db-pad muted">No results logged yet. After each call, tap what happened and this fills in.</p>}
          </div>

          <div className="db-panel">
            <div className="db-head"><div><h2>List freshness</h2><p>How old your carriers' authorities are</p></div></div>
            <div className="db-pad db-fresh">
              {ageLabels.map((l, i) => <div key={l}><span>{l}</span><div><i className={ageTones[i]} style={{ width: `${((ages?.[i] || 0) / maxAge) * 100}%` }} /></div><b>{ages ? ages[i] : "…"}</b></div>)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
