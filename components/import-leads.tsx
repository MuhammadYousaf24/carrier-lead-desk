"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const supabase = createClient();
const FIELDS = [
  { key: "legal_name", label: "Company name", hints: ["company", "legal name", "business", "carrier", "name"] },
  { key: "contact_person", label: "Contact person", hints: ["contact", "owner", "person", "first name"] },
  { key: "phone", label: "Phone", hints: ["phone", "mobile", "cell", "tel"] },
  { key: "email", label: "Email", hints: ["email", "e-mail"] },
  { key: "usdot", label: "USDOT", hints: ["usdot", "dot"] },
  { key: "mc_number", label: "MC number", hints: ["mc"] },
  { key: "city", label: "City", hints: ["city"] },
  { key: "state", label: "State", hints: ["state", "st"] },
  { key: "power_units", label: "Trucks", hints: ["trucks", "power units", "units", "fleet"] },
  { key: "stage", label: "Stage", hints: ["stage", "status"] },
  { key: "notes", label: "Notes", hints: ["notes", "note", "comment"] }
] as const;

// Small RFC-4180 style CSV parser (handles quotes, commas and newlines inside quotes).
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  const t = text.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some(x => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some(x => x.trim())) rows.push(row);
  return rows;
}

function guess(header: string, used: Set<string>): string {
  const h = header.toLowerCase().replace(/[_\-]/g, " ").trim();
  for (const f of FIELDS) {
    if (used.has(f.key)) continue;
    if (f.hints.some(k => h === k || (k.length > 3 && h.includes(k)))) return f.key;
  }
  return "";
}

export default function ImportLeads({ onDone }: { onDone: () => void }) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [map, setMap] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function onFile(file: File | undefined) {
    setMsg("");
    if (!file) return;
    if (file.size > 5_000_000) { setMsg("File is too big (max 5 MB). Split it into smaller files."); return; }
    const parsed = parseCsv(await file.text());
    if (parsed.length < 2) { setMsg("Could not read any rows. Save the file as CSV and try again."); return; }
    const used = new Set<string>();
    const m: Record<number, string> = {};
    parsed[0].forEach((h, i) => { const g = guess(h, used); if (g) { m[i] = g; used.add(g); } });
    setHeaders(parsed[0]); setRows(parsed.slice(1)); setMap(m);
  }

  async function run() {
    const chosen = Object.values(map).filter(Boolean);
    if (!chosen.includes("legal_name") && !chosen.includes("phone")) { setMsg("Pick at least a Company name or Phone column."); return; }
    if (new Set(chosen).size !== chosen.length) { setMsg("Each field can be used by one column only."); return; }
    setBusy(true); setMsg("");
    const totals = { inserted: 0, duplicates: 0, do_not_contact: 0, invalid: 0 };
    try {
      const payload = rows.map(r => {
        const o: Record<string, string> = {};
        Object.entries(map).forEach(([i, k]) => { if (k) o[k] = (r[Number(i)] ?? "").trim(); });
        return o;
      });
      for (let i = 0; i < payload.length; i += 500) {
        const { data, error } = await supabase.rpc("import_leads", { p_rows: payload.slice(i, i + 500) });
        if (error) throw error;
        (Object.keys(totals) as (keyof typeof totals)[]).forEach(k => { totals[k] += Number(data?.[k] ?? 0); });
        setMsg(`Imported ${Math.min(i + 500, payload.length)} of ${payload.length} rows...`);
      }
      setMsg(`Done. Added ${totals.inserted}. Skipped ${totals.duplicates} duplicates, ${totals.do_not_contact} on your Do Not Contact list, ${totals.invalid} with no usable data.`);
      setRows([]); setHeaders([]); onDone();
    } catch (e: any) {
      setMsg("Import stopped: " + (e?.message || "unknown error") + ". Rows already imported stay; re-running is safe (duplicates are skipped).");
    } finally { setBusy(false); }
  }

  return (
    <section className="panel search-panel">
      <div className="panel-heading"><div><h2>Import your leads</h2><p>Upload a CSV (export from Excel or Google Sheets). Duplicates and Do Not Contact numbers are skipped automatically.</p></div></div>
      <input type="file" accept=".csv,text/csv" onChange={e => onFile(e.target.files?.[0])} disabled={busy} />
      {headers.length > 0 && <>
        <p className="muted" style={{ marginTop: 16 }}>{rows.length} rows found. Check that each column is matched to the right field:</p>
        <div style={{ display: "grid", gap: 8, maxWidth: 520, margin: "12px 0" }}>
          {headers.map((h, i) => (
            <label key={i} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
              <span><b>{h || `Column ${i + 1}`}</b> <span className="muted">e.g. {rows[0]?.[i]?.slice(0, 28)}</span></span>
              <select value={map[i] || ""} onChange={e => setMap({ ...map, [i]: e.target.value })}>
                <option value="">Ignore</option>
                {FIELDS.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
            </label>
          ))}
        </div>
        <button className="button primary" onClick={run} disabled={busy}>{busy ? "Importing..." : `Import ${rows.length} rows`}</button>
      </>}
      {msg && <p style={{ marginTop: 14 }} role="status">{msg}</p>}
    </section>
  );
}
