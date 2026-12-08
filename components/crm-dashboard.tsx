"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import ImportLeads from "./import-leads";
import CallQueue from "./call-queue";

type Rep = { id: string; full_name: string; email: string; role: "admin" | "rep"; active: boolean };
type Lead = {
  id: string; usdot: string; mc_number: string | null; legal_name: string; dba_name?: string | null;
  phone?: string | null; email?: string | null; city?: string | null; state?: string | null;
  power_units?: number | null; drivers?: number | null; trailers?: number | null;
  authority_added?: string | null; authority_status?: string | null; insurance_on_file?: boolean | null;
  revoked?: boolean | null; verification: string; verified_at?: string | null; stage: string;
  assigned_to?: string | null; assigned_name?: string | null; follow_up_at?: string | null;
  equipment_likely?: string | null; equipment_confirmed?: string | null; hauling_capacity?: string | null;
  last_call_status?: string | null; do_not_contact?: boolean; source?: string | null; notes?: string | null;
  cargo_types?: string | null; owner_name?: string | null; owner_name_2?: string | null; field_sources?: any;
};
type SearchRequest = {
  id: string; status: string; requested_count: number; matched_count: number;
  inserted_count: number; duplicate_count: number; rejected_count: number; error_summary?: string | null;
  requested_at?: string;
};

const STAGES = ["Prospect", "Contacted", "Opportunity", "Trial", "Customer", "Lost"];
const EQUIPMENT = ["Dry Van", "Reefer", "Flatbed", "Step Deck", "Box Truck", "Hot Shot", "Power Only"];
const STATES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" ");
const PAGE_SIZE = 50;
const supabase = createClient();
const ICONS: Record<string, string> = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10",
  leads: "M4 6h16M4 12h16M4 18h10",
  follow: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  calls: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z",
  dnc: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM5.6 5.6l12.8 12.8",
  find: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM21 21l-5-5",
  team: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 3.5 6",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3 1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8 1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z",
  queue: "M4 6h12M4 12h9M4 18h6M17 14l4 4-4 4",
  out: "M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"
};
function Icon({ name }: { name: string }) {
  return <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name] || ICONS.leads} /></svg>;
}

function cleanTerm(value: string) {
  return value.replace(/[^a-zA-Z0-9 ]/g, " ").trim().replace(/\s+/g, " ").slice(0, 80);
}
function dateLabel(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}
function dateInput(value?: string | null) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}
function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export default function CrmDashboard({ me }: { me: Rep }) {
  const isAdmin = me.role === "admin";
  const [tab, setTab] = useState("home");
  const [cfg, setCfg] = useState({ company_name: "", postal_address: "" });
  const [charts, setCharts] = useState<{ states: [string, number][]; fleet: [string, number][]; daily: number[]; insured: number; total: number } | null>(null);
  const [overview, setOverview] = useState<{ total: number; week: number; due: number; missed: number; stages: Record<string, number> } | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selected, setSelected] = useState<Lead | null>(null);
  const [reps, setReps] = useState<Rep[]>([]);
  const [calls, setCalls] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [dncRows, setDncRows] = useState<any[]>([]);
  const [team, setTeam] = useState<Rep[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState({ q: "", state: "", equipment: "", stage: "", assigned: "", email: "", sort: "added" });
  const [missedOnly, setMissedOnly] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [searchRequest, setSearchRequest] = useState<SearchRequest | null>(null);
  const [searchForm, setSearchForm] = useState({ states: ["TX"], quantity: 100, mcMin: "", mcMax: "", ageMin: "", ageMax: "90", fleet: "25" });
  const [note, setNote] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [quality, setQuality] = useState<{ called: number; live: number; dead: number; no_answer: number } | null>(null);
  const [quo, setQuo] = useState({ key: "", connectedAt: "", replace: false });
  const [teamForm, setTeamForm] = useState({ email: "", name: "", role: "rep" });

  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters(current => ({ ...current, [key]: value }));
    setPage(0);
  };

  const buildLeadQuery = useCallback(() => {
    let query = supabase.from("lead_list").select("*", { count: "exact" });
    if (filters.state) query = query.eq("state", filters.state);
    if (filters.stage) query = query.eq("stage", filters.stage);
    if (filters.equipment) {
      const item = filters.equipment;
      query = query.or(`equipment_confirmed.eq.${item},equipment_likely.ilike.%${item}%`);
    }
    if (filters.assigned === "me") query = query.eq("assigned_to", me.id);
    if (filters.assigned === "none") query = query.is("assigned_to", null);
    if (filters.email === "yes") query = query.not("email", "is", null).neq("email", "");
    if (filters.email === "no") query = query.or("email.is.null,email.eq.");
    if (filters.q.trim()) {
      const term = cleanTerm(filters.q);
      if (term) {
        const clauses = [
          `legal_name.ilike.%${term}%`,
          `dba_name.ilike.%${term}%`,
          `city.ilike.%${term}%`,
          `mc_number.ilike.%${term}%`
        ];
        if (/^\d+$/.test(term)) clauses.push(`usdot.eq.${term}`);
        query = query.or(clauses.join(","));
      }
    }
    if (tab === "follow") {
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      query = query.not("follow_up_at", "is", null).lte("follow_up_at", end.toISOString()).eq("assigned_to", me.id);
    }

    return query;
  }, [filters, tab, me.id]);

  const exportCsv = useCallback(async () => {
    setBusy(true);
    try {
      const sortMap2: Record<string, [string, boolean]> = { name: ["legal_name", true], trucks: ["power_units", false], newest: ["verified_at", false], added: ["created_at", false], follow: ["follow_up_at", true] };
      const [col, asc] = sortMap2[filters.sort] || sortMap2.name;
      const rows: Lead[] = [];
      for (let from = 0; from < 10000; from += 1000) {
        const { data, error } = await buildLeadQuery().order(col, { ascending: asc, nullsFirst: false }).range(from, from + 999);
        if (error) throw error;
        rows.push(...((data || []) as Lead[]));
        if (!data || data.length < 1000) break;
      }
      const cols: [string, (l: Lead) => unknown][] = [
        ["Company", l => l.legal_name], ["Owner", l => l.owner_name], ["Owner 2", l => l.owner_name_2],
        ["USDOT", l => l.usdot], ["MC", l => l.mc_number], ["Phone", l => l.phone], ["Email", l => l.email],
        ["City", l => l.city], ["State", l => l.state], ["Power units", l => l.power_units], ["Drivers", l => l.drivers],
        ["Truck type", l => l.equipment_confirmed || l.equipment_likely],
        ["Truck type source", l => l.equipment_confirmed ? "Rep confirmed" : l.equipment_likely ? "Inferred" : ""],
        ["Hauling capacity", l => l.hauling_capacity], ["Stage", l => l.stage], ["Assigned", l => l.assigned_name]
      ];
      const esc = (v: unknown) => { let t = v == null ? "" : String(v); if (/^[=+\-@]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
      const csv = [cols.map(c => esc(c[0])).join(","), ...rows.map(r => cols.map(c => esc(c[1](r))).join(","))].join("\r\n");
      const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a"); a.href = url; a.download = `carriers-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
      setNotice(`Exported ${rows.length} carriers.`);
    } catch (error) { setNotice(errorText(error)); } finally { setBusy(false); }
  }, [buildLeadQuery, filters.sort]);

  const loadLeads = useCallback(async () => {
    const query = buildLeadQuery();
    const sortMap: Record<string, [string, boolean]> = {
      name: ["legal_name", true], trucks: ["power_units", false], newest: ["verified_at", false], added: ["created_at", false], follow: ["follow_up_at", true]
    };
    const [column, ascending] = sortMap[filters.sort] || sortMap.name;
    const from = page * PAGE_SIZE;
    const { data, count: total, error } = await query
      .order(column, { ascending, nullsFirst: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    setLeads((data || []) as Lead[]);
    setCount(total || 0);
  }, [filters, me.id, page, tab]);

  const loadCalls = useCallback(async () => {
    let query = supabase.from("calls").select("*, leads(legal_name, usdot)")
      .order("started_at", { ascending: false, nullsFirst: false }).limit(100);
    if (missedOnly) query = query.in("status", ["missed", "voicemail"]);
    const { data, error } = await query;
    if (error) throw error;
    setCalls(data || []);
  }, [missedOnly]);

  const loadDnc = useCallback(async () => {
    const { data, error } = await supabase.from("dnc_list").select("*").order("created_at", { ascending: false }).limit(200);
    if (error) throw error;
    setDncRows(data || []);
  }, []);

  const loadTeam = useCallback(async () => {
    const { data, error } = await supabase.from("reps").select("*").order("full_name");
    if (error) throw error;
    setTeam(data || []);
    setReps(data || []);
  }, []);

  const refresh = useCallback(async () => {
    setBusy(true);
    setNotice("");
    try {
      if (tab === "leads" || tab === "follow") await loadLeads();
      if (tab === "calls") await loadCalls();
      if (tab === "dnc") await loadDnc();
      if (tab === "team" || selected) await loadTeam();
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }, [tab, loadLeads, loadCalls, loadDnc, loadTeam, selected]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (tab !== "home") return;
    supabase.from("lead_list").select("state,power_units,created_at,insurance_on_file,authority_status").limit(5000).then(({ data }) => {
      const rows = (data || []) as any[];
      const st: Record<string, number> = {};
      rows.forEach(r => { if (r.state) st[r.state] = (st[r.state] || 0) + 1; });
      const states = Object.entries(st).sort((a, b) => b[1] - a[1]).slice(0, 7) as [string, number][];
      const buckets: [string, (n: number) => boolean][] = [["1 truck", n => n === 1], ["2–5", n => n >= 2 && n <= 5], ["6–10", n => n >= 6 && n <= 10], ["11–25", n => n >= 11 && n <= 25], ["26–100", n => n >= 26 && n <= 100], ["100+", n => n > 100]];
      const fleet = buckets.map(([label, test]) => [label, rows.filter(r => r.power_units != null && test(Number(r.power_units))).length] as [string, number]);
      const daily = Array.from({ length: 14 }, (_, i) => {
        const day = new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10);
        return rows.filter(r => (r.created_at || "").slice(0, 10) === day).length;
      });
      setCharts({ states, fleet, daily, insured: rows.filter(r => r.insurance_on_file && r.authority_status === "ACTIVE").length, total: rows.length });
    });
  }, [tab]);

  useEffect(() => {
    if (tab !== "home") return;
    (async () => {
      const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
      const end = new Date(); end.setHours(23, 59, 59, 999);
      const [total, week, due, missed, stageRows] = await Promise.all([
        supabase.from("lead_list").select("id", { count: "exact", head: true }),
        supabase.from("lead_list").select("id", { count: "exact", head: true }).gte("verified_at", weekAgo),
        supabase.from("lead_list").select("id", { count: "exact", head: true }).eq("assigned_to", me.id).not("follow_up_at", "is", null).lte("follow_up_at", end.toISOString()),
        supabase.from("calls").select("id", { count: "exact", head: true }).in("status", ["missed", "voicemail"]).gte("started_at", weekAgo),
        Promise.all(STAGES.map(st => supabase.from("lead_list").select("id", { count: "exact", head: true }).eq("stage", st)))
      ]);
      const stages: Record<string, number> = {};
      STAGES.forEach((st, i) => { stages[st] = stageRows[i].count || 0; });
      setOverview({ total: total.count || 0, week: week.count || 0, due: due.count || 0, missed: missed.count || 0, stages });
      const q = await supabase.rpc("lead_quality_stats");
      if (!q.error && q.data) setQuality(q.data as any);
    })().catch(() => setOverview(null));
  }, [tab, me.id]);

  useEffect(() => {
    if (!searchRequest || !["queued", "processing"].includes(searchRequest.status)) return;
    const timer = window.setInterval(async () => {
      const { data, error } = await supabase.from("lead_search_requests")
        .select("id,status,requested_count,matched_count,inserted_count,duplicate_count,rejected_count,error_summary,requested_at")
        .eq("id", searchRequest.id).single();
      if (error) return;
      setSearchRequest(data as SearchRequest);
      if (["completed", "partial", "failed", "cancelled"].includes(data.status)) {
        window.clearInterval(timer);
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [searchRequest?.id, searchRequest?.status]);

  async function openLead(lead: Lead) {
    setSelected(lead);
    setNotice("");
    try {
      const [callResult, activityResult, repsResult] = await Promise.all([
        supabase.from("calls").select("*").eq("lead_id", lead.id).order("started_at", { ascending: false }).limit(50),
        supabase.from("lead_activity").select("*, reps(full_name)").eq("lead_id", lead.id).order("created_at", { ascending: false }).limit(50),
        supabase.from("reps").select("*").order("full_name")
      ]);
      if (callResult.error) throw callResult.error;
      if (activityResult.error) throw activityResult.error;
      if (repsResult.error) throw repsResult.error;
      setCalls(callResult.data || []);
      setActivity(activityResult.data || []);
      setReps(repsResult.data || []);
    } catch (error) {
      setNotice(errorText(error));
    }
  }

  async function saveLead() {
    if (!selected) return;
    setBusy(true);
    setNotice("");
    const stage = (document.getElementById("lead-stage") as HTMLSelectElement).value;
    const assigned = (document.getElementById("lead-assigned") as HTMLSelectElement).value || null;
    const follow = (document.getElementById("lead-follow") as HTMLInputElement).value;
    const equipment = (document.getElementById("lead-equipment") as HTMLSelectElement).value || null;
    const capacity = (document.getElementById("lead-capacity") as HTMLInputElement).value.trim() || null;

    try {
      const patch = {
        stage, assigned_to: assigned,
        follow_up_at: follow ? new Date(`${follow}T09:00:00`).toISOString() : null,
        equipment_confirmed: equipment, hauling_capacity: capacity
      };
      const { error } = await supabase.from("leads").update(patch).eq("id", selected.id);
      if (error) throw error;
      if (stage !== selected.stage) await addActivity(selected.id, "stage_change", `${selected.stage} → ${stage}`);
      if ((assigned || null) !== (selected.assigned_to || null)) await addActivity(selected.id, "assigned", "Assignment changed");
      if ((equipment || null) !== (selected.equipment_confirmed || null)) await addActivity(selected.id, "field_edit", `Truck type confirmed: ${equipment || "cleared"}`);
      setNotice("Changes saved.");
      setSelected({ ...selected, ...patch, assigned_name: reps.find(r => r.id === assigned)?.full_name || null });
      await loadLeads();
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function addActivity(leadId: string, kind: string, detail: string) {
    const { error } = await supabase.from("lead_activity").insert({ lead_id: leadId, rep_id: me.id, kind, detail });
    if (error) throw error;
  }

  async function addNote() {
    if (!selected || !note.trim()) return;
    setBusy(true);
    try {
      await addActivity(selected.id, "note", note.trim());
      setNote("");
      await openLead(selected);
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function copyPhone(phone: string) {
    const digits = phone.replace(/[^0-9+]/g, "");
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(digits);
      else { const el = document.createElement("textarea"); el.value = digits; document.body.appendChild(el); el.select(); document.execCommand("copy"); document.body.removeChild(el); }
      setNotice(`Copied ${digits}`);
    } catch { setNotice("Copy failed. Select the number manually."); }
  }

  async function addToDnc() {
    if (!selected || !window.confirm("Add this carrier to Do Not Contact?")) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("mark_lead_dnc", { p_lead_id: selected.id, p_reason: "internal" });
      if (error) throw error;
      setSelected(null);
      setNotice("Carrier added to Do Not Contact.");
      await loadLeads();
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function submitSearch() {
    if (!isAdmin) return;
    if (!searchForm.states.length) {
      setNotice("Choose at least one state.");
      return;
    }

    setBusy(true);
    setNotice("");
    setSearchRequest(null);

    const hasSeries = !!(searchForm.mcMin && searchForm.mcMax);
    if (!!searchForm.mcMin !== !!searchForm.mcMax) { setBusy(false); setNotice("Enter both MC from and MC to, or leave both empty."); return; }
    if (hasSeries && searchForm.mcMin.length !== searchForm.mcMax.length) { setBusy(false); setNotice("MC from and MC to must have the same number of digits (for example 1806000 to 1807000)."); return; }
    const filters = {
      states: searchForm.states,
      authority_statuses: ["ACTIVE"],
      equipment_types: [],
      mc_number_min: searchForm.mcMin ? Number(searchForm.mcMin) : null,
      mc_number_max: searchForm.mcMax ? Number(searchForm.mcMax) : null,
      authority_age_min_days: null,
      authority_age_max_days: hasSeries ? null : (searchForm.ageMax ? Number(searchForm.ageMax) : 90),
      min_power_units: searchForm.fleet ? 1 : null,
      max_power_units: searchForm.fleet ? Number(searchForm.fleet) : null
    };

    try {
      const { data, error } = await supabase.functions.invoke("carrier-search-request", {
        body: { filters, requested_count: Number(searchForm.quantity) }
      });
      if (error) throw error;
      if (!data?.success || !data?.request?.id) throw new Error(data?.error || "Search request was not accepted.");
      setSearchRequest({
        id: data.request.id, status: data.request.status, requested_count: data.request.requested_count,
        matched_count: 0, inserted_count: 0, duplicate_count: 0, rejected_count: 0
      });
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!(tab === "settings" && isAdmin) && tab !== "queue") return;
    supabase.from("app_settings").select("key,value").in("key", ["company_name", "postal_address", "quo_connected_at"]).then(({ data }) => {
      const next = { company_name: "", postal_address: "" };
      (data || []).forEach((r: any) => { if (r.key in next) (next as any)[r.key] = r.value || ""; });
      setCfg(next);
      setQuo(q => ({ ...q, connectedAt: ((data || []) as any[]).find(r => r.key === "quo_connected_at")?.value || "" }));
    });
  }, [tab, isAdmin]);

  async function connectQuo(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setNotice("");
    try {
      const { data, error } = await supabase.functions.invoke("quo-connect", { body: { api_key: quo.key.trim(), replace: quo.replace } });
      if (error) {
        let msg = "Could not connect Quo.";
        try { const j = await (error as any).context?.json?.(); if (j?.error) msg = j.error; } catch { /* ignore */ }
        throw new Error(msg);
      }
      if (!data?.success) throw new Error(data?.error || "Could not connect Quo.");
      setQuo({ key: "", connectedAt: new Date().toISOString(), replace: false });
      setNotice("Quo is connected. Make a test call to confirm it appears under Calls.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const rows = [{ key: "company_name", value: cfg.company_name.trim() }, { key: "postal_address", value: cfg.postal_address.trim() }];
      const { error } = await supabase.from("app_settings").upsert(rows, { onConflict: "key" });
      if (error) throw error;
      setNotice("Settings saved.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function addRep(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("team-invite", {
        body: { email: teamForm.email.trim(), full_name: teamForm.name.trim(), role: teamForm.role }
      });
      if (error) {
        let detail = error.message;
        try { const body = await (error as any).context?.json?.(); if (body?.error) detail = body.error; } catch {}
        throw new Error(detail);
      }
      if (data?.error) throw new Error(data.error);
      setTeamForm({ email: "", name: "", role: "rep" });
      await loadTeam();
      setNotice("Invitation sent. Ask them to check inbox and spam; they sign in after accepting.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  const OUTCOMES: { key: string; label: string; stage: string; follow?: number }[] = [
    { key: "no_answer", label: "No answer", stage: "Contacted", follow: 2 },
    { key: "wrong_number", label: "Wrong or dead number", stage: "Lost" },
    { key: "reached_callback", label: "Reached, call back", stage: "Contacted", follow: 1 },
    { key: "reached_interested", label: "Reached, interested", stage: "Opportunity" },
    { key: "reached_not_interested", label: "Reached, not interested", stage: "Lost" },
    { key: "other_dispatcher", label: "Has a dispatcher", stage: "Lost" },
    { key: "onboarded", label: "Signed on board", stage: "Customer" }
  ];

  async function logOutcome(o: { key: string; label: string; stage: string; follow?: number }) {
    if (!selected) return;
    setBusy(true); setNotice("");
    try {
      await addActivity(selected.id, "outcome", o.key);
      const patch: Record<string, unknown> = { stage: o.stage, last_contact_at: new Date().toISOString() };
      if (o.follow) patch.follow_up_at = new Date(Date.now() + o.follow * 86400000).toISOString();
      const { error } = await supabase.from("leads").update(patch).eq("id", selected.id);
      if (error) throw error;
      setNotice(`Saved: ${o.label}`);
      await openLead({ ...selected, stage: o.stage } as Lead);
      await loadLeads();
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(rep: Rep, role: string) {
    if (rep.id === me.id || role === rep.role) return;
    if (!window.confirm(`Change ${rep.full_name} to ${role === "admin" ? "Administrator" : "Sales rep"}?`)) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("set_team_role", { p_rep_id: rep.id, p_role: role });
      if (error) throw error;
      setNotice(`${rep.full_name} is now ${role === "admin" ? "an administrator" : "a sales rep"}.`);
      await loadTeam();
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function removeRep(rep: Rep) {
    if (rep.id === me.id) return;
    if (!window.confirm(`Remove ${rep.full_name} (${rep.email}) permanently? They will lose access and their leads become unassigned.`)) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("remove_team_member", { p_rep_id: rep.id });
      if (error) throw error;
      setNotice(`${rep.full_name} was removed.`);
      await loadTeam();
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function toggleRep(rep: Rep) {
    if (rep.id === me.id) return;
    setBusy(true);
    try {
      const { error } = await supabase.from("reps").update({ active: !rep.active }).eq("id", rep.id);
      if (error) throw error;
      await loadTeam();
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  const tabs = [
    { id: "home", label: "Overview", symbol: "home" },
    { id: "leads", label: "Leads", symbol: "leads" },
    { id: "queue", label: "Call sequence", symbol: "queue" },
    { id: "follow", label: "My follow-ups", symbol: "follow" },
    { id: "calls", label: "Calls", symbol: "calls" },
    { id: "dnc", label: "Do not contact", symbol: "dnc" },
    ...(isAdmin ? [{ id: "find", label: "Find leads", symbol: "find" }, { id: "import", label: "Import leads", symbol: "leads" }, { id: "team", label: "Team", symbol: "team" }, { id: "settings", label: "Settings", symbol: "settings" }] : [])
  ];

  const title = tabs.find(item => item.id === tab)?.label || "Leads";
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <main className="app-shell">
      <div className="mobile-bar"><button className="icon-button" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>{menuOpen ? "\u00d7" : "\u2630"}</button><div className="brand-mark small">CL</div><b>Carrier Desk</b></div>
      {menuOpen && <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="sidebar-brand"><div className="brand-mark small">CL</div><div><b>Carrier Desk</b><span>OPERATIONS CRM</span></div></div>
        <div className="nav-label">WORKSPACE</div>
        {tabs.filter(item => !["find", "team", "settings"].includes(item.id)).map(item =>
          <button key={item.id} className={`nav-item ${tab === item.id ? "active" : ""}`} onClick={() => { setTab(item.id); setSelected(null); setPage(0); setMenuOpen(false); }}>
            <span className="nav-symbol"><Icon name={item.symbol} /></span>{item.label}
          </button>
        )}
        {isAdmin && <>
          <div className="nav-label admin-label">ADMIN</div>
          {tabs.filter(item => ["find", "team", "settings"].includes(item.id)).map(item =>
            <button key={item.id} className={`nav-item ${tab === item.id ? "active" : ""}`} onClick={() => { setTab(item.id); setSelected(null); setMenuOpen(false); }}>
              <span className="nav-symbol"><Icon name={item.symbol} /></span>{item.label}
            </button>
          )}
        </>}
        <div className="sidebar-bottom">
          <div className="avatar">{me.full_name.split(" ").map(x => x[0]).slice(0, 2).join("").toUpperCase()}</div>
          <div className="user-meta"><b>{me.full_name}</b><span className={`role-pill ${me.role}`}>{me.role === "admin" ? "Administrator" : "Sales rep"}</span></div>
          <button className="icon-button" title="Sign out" onClick={signOut}><Icon name="out" /></button>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div><p className="eyebrow">CARRIER OPERATIONS</p><h1>{title}</h1></div>
          <div className="topbar-right"><span className="live-dot">Connected</span><span className={`role-pill ${me.role}`}>{me.role === "admin" ? "Administrator" : "Sales rep"}</span><span className="top-user">{me.full_name}</span></div>
        </header>

        {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice("")}>×</button></div>}

        {tab === "settings" && isAdmin && <section className="settings-grid">
          <form className="panel settings-card" onSubmit={saveSettings}>
            <div className="panel-heading"><div><h2>Company profile</h2><p>Used in the footer of every sequence email. Email sequences stay locked until both fields are saved.</p></div><span className={`tag ${cfg.company_name && cfg.postal_address ? "success" : "warning"}`}>{cfg.company_name && cfg.postal_address ? "Sequences unlocked" : "Sequences locked"}</span></div>
            <div className="settings-body">
              <div className="form-field"><label>Company name</label><input value={cfg.company_name} onChange={e => setCfg(c => ({ ...c, company_name: e.target.value }))} placeholder="Acme Dispatch LLC" required /></div>
              <div className="form-field"><label>Postal address</label><input value={cfg.postal_address} onChange={e => setCfg(c => ({ ...c, postal_address: e.target.value }))} placeholder="123 Main St, Dallas, TX 75001" required /></div>
              <button className="button primary" disabled={busy}>Save settings</button>
            </div>
          </form>
          <div className="panel settings-card">
            <div className="panel-heading"><div><h2>Phone system (Quo)</h2><p>Connect once and every call is logged to the right lead automatically.</p></div></div>
            <div className="settings-body">
              <p className="muted">In Quo, open Settings, then API, create a key and paste it here. We set everything else up. The key is used once and never stored.</p>
              <form onSubmit={connectQuo}>
                <div className="form-field"><label>Quo API key {quo.connectedAt && <span className="tag success">Connected</span>}</label><input type="password" autoComplete="off" value={quo.key} onChange={e => setQuo(q => ({ ...q, key: e.target.value }))} placeholder="Quo, Settings, API" required /></div>
                {quo.connectedAt && <label className="muted" style={{ display: "block", margin: "6px 0" }}><input type="checkbox" checked={quo.replace} onChange={e => setQuo(q => ({ ...q, replace: e.target.checked }))} /> Reconnect (replace the existing connection)</label>}
                <button className="button primary" disabled={busy || (!!quo.connectedAt && !quo.replace)}>{busy ? "Connecting..." : "Connect Quo"}</button>
              </form>
              <details style={{ marginTop: 14 }}><summary className="muted" style={{ cursor: "pointer" }}>Other phone systems (advanced)</summary>
              <div className="form-field"><label>Webhook address for Quo or any dialer that supports webhooks</label><input readOnly value={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/quo-webhook`} onFocus={e => e.currentTarget.select()} /></div>
              </details>
            </div>
          </div>
          <div className="panel settings-card">
            <div className="panel-heading"><div><h2>Access</h2><p>Who can do what.</p></div><button type="button" className="button small secondary" onClick={() => setTab("team")}>Manage team</button></div>
            <div className="settings-body access-list">
              <div><span className="role-pill admin">Administrator</span><p>Find leads, manage team, settings, all leads and calls.</p></div>
              <div><span className="role-pill rep">Sales rep</span><p>Work leads, follow-ups, calls and notes. No admin screens.</p></div>
            </div>
          </div>
          <div className="panel settings-card">
            <div className="panel-heading"><div><h2>Email delivery</h2><p>Invitations and sign-in links are sent from your business mailbox.</p></div></div>
            <div className="settings-body"><p className="muted">If a teammate does not get an email, ask them to check Spam, then try again in a minute. Gmail allows about 500 emails per day.</p></div>
          </div>
        </section>}

        {tab === "home" && <section className="overview">
          <div className="hero-glass"><div><p className="eyebrow">WELCOME BACK</p><h2>{me.full_name.split(" ")[0]}, here is your desk today</h2><p className="muted">Verified carriers, follow-ups and calls in one place.</p></div>{isAdmin && <button className="button primary" onClick={() => setTab("find")}>Find new carriers</button>}</div>
          <div className="stats-row four">
            <div className="stat-card"><span>Carriers</span><b>{overview ? overview.total.toLocaleString() : "…"}</b><small>In your database</small></div>
            <div className="stat-card"><span>Added this week</span><b>{overview ? overview.week.toLocaleString() : "…"}</b><small>New qualified leads</small></div>
            <div className="stat-card"><span>Follow-ups due</span><b>{overview ? overview.due : "…"}</b><small>Assigned to you, today or overdue</small></div>
            <div className="stat-card"><span>Missed calls</span><b>{overview ? overview.missed : "…"}</b><small>Last 7 days</small></div>
          </div>
          <div className="panel"><div className="panel-heading"><div><h2>Live-lead rate</h2><p>Of the leads your team has called, how many were real people</p></div></div>
            <div className="settings-body">{quality && quality.called > 0 ? <div className="stats-row four">
              <div className="stat-card"><span>Leads called</span><b>{quality.called}</b><small>With a result logged</small></div>
              <div className="stat-card"><span>Reached a person</span><b>{Math.round(quality.live / quality.called * 100)}%</b><small>{quality.live} leads</small></div>
              <div className="stat-card"><span>Dead or wrong number</span><b>{Math.round(quality.dead / quality.called * 100)}%</b><small>{quality.dead} leads</small></div>
              <div className="stat-card"><span>No answer</span><b>{Math.round(quality.no_answer / quality.called * 100)}%</b><small>{quality.no_answer} leads</small></div>
            </div> : <p className="muted">No results yet. Open a lead, make the call, then tap what happened under "Log call result". This card fills in as you go.</p>}</div></div>
          <div className="panel pipeline"><div className="panel-heading"><div><h2>Pipeline</h2><p>Carriers by stage</p></div></div>
            <div className="pipe-rows">{STAGES.map(st => { const n = overview?.stages[st] || 0; const max = Math.max(1, ...Object.values(overview?.stages || { x: 1 })); return <div key={st} className="pipe-row"><span>{st}</span><div className="pipe-bar"><i style={{ width: `${(n / max) * 100}%` }} /></div><b>{n}</b></div>; })}</div>
          </div>
          <div className="chart-grid">
            <div className="panel"><div className="panel-heading"><div><h2>New carriers, last 14 days</h2><p>Qualified leads added per day</p></div><b className="big-num">{charts ? charts.daily.reduce((a, b) => a + b, 0) : "…"}</b></div>
              {charts && (() => { const max = Math.max(1, ...charts.daily); const pts = charts.daily.map((v, i) => [i * (300 / 13), 70 - (v / max) * 60] as [number, number]); const line = pts.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" "); return <svg className="spark" viewBox="0 0 300 80" preserveAspectRatio="none"><defs><linearGradient id="g1" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#6d5efc" stopOpacity=".45" /><stop offset="1" stopColor="#6d5efc" stopOpacity="0" /></linearGradient></defs><path d={`${line} L300,80 L0,80 Z`} fill="url(#g1)" /><path d={line} fill="none" stroke="#6d5efc" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /></svg>; })()}
            </div>
            <div className="panel"><div className="panel-heading"><div><h2>Top states</h2><p>Carriers by state</p></div></div>
              <div className="pipe-rows">{(charts?.states || []).map(([name, n]) => { const max = Math.max(1, ...(charts?.states || []).map(x => x[1])); return <div key={name} className="pipe-row"><span>{name}</span><div className="pipe-bar"><i style={{ width: `${(n / max) * 100}%` }} /></div><b>{n}</b></div>; })}</div>
            </div>
            <div className="panel"><div className="panel-heading"><div><h2>Fleet size</h2><p>Trucks per carrier</p></div></div>
              <div className="col-chart">{(charts?.fleet || []).map(([label, n]) => { const max = Math.max(1, ...(charts?.fleet || []).map(x => x[1])); return <div key={label} className="col"><b>{n}</b><div className="col-bar"><i style={{ height: `${Math.max(4, (n / max) * 100)}%` }} /></div><span>{label}</span></div>; })}</div>
            </div>
            <div className="panel"><div className="panel-heading"><div><h2>Qualification</h2><p>Active authority with insurance on file</p></div></div>
              {charts && (() => { const pct = charts.total ? Math.round((charts.insured / charts.total) * 100) : 0; const c = 2 * Math.PI * 42; return <div className="ring-wrap"><svg viewBox="0 0 100 100" className="ring"><circle cx="50" cy="50" r="42" className="ring-bg" /><circle cx="50" cy="50" r="42" className="ring-fg" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 50 50)" /></svg><div className="ring-label"><b>{pct}%</b><span>{charts.insured} of {charts.total}</span></div></div>; })()}
            </div>
          </div>
        </section>}

        {tab === "leads" || tab === "follow" ? (
          <>
            <div className="stats-row">
              <div className="stat-card"><span>Visible carriers</span><b>{count.toLocaleString()}</b><small>Current filtered results</small></div>
              <div className="stat-card"><span>Page</span><b>{page + 1} / {totalPages}</b><small>Up to 50 carriers per page</small></div>
              <div className="stat-card"><span>Lead status</span><b>Qualified</b><small>Authority and insurance screening</small></div>
            </div>
            <section className="panel">
              <div className="list-toolbar"><div><b>{count.toLocaleString()}</b> <span className="muted">carriers</span></div><div className="list-toolbar-actions"><button className="button small primary" disabled={busy || !count} onClick={exportCsv}>Export CSV</button>{tab === "leads" && <button className="button small secondary" onClick={() => setTab("queue")}>Start call sequence</button>}</div></div>
              <div className="filter-row">
                <input className="search-input" placeholder="Search carrier, city, USDOT or MC" value={filters.q} onChange={e => setFilter("q", e.target.value)} />
                <select value={filters.state} onChange={e => setFilter("state", e.target.value)}><option value="">All states</option>{STATES.map(s => <option key={s}>{s}</option>)}</select>
                <select value={filters.equipment} onChange={e => setFilter("equipment", e.target.value)}><option value="">All truck types</option>{EQUIPMENT.map(x => <option key={x}>{x}</option>)}</select>
                <select value={filters.stage} onChange={e => setFilter("stage", e.target.value)}><option value="">All stages</option>{STAGES.map(x => <option key={x}>{x}</option>)}</select>
                {tab === "leads" && <select value={filters.assigned} onChange={e => setFilter("assigned", e.target.value)}><option value="">Anyone</option><option value="me">Assigned to me</option><option value="none">Unassigned</option></select>}
                <select value={filters.email} onChange={e => setFilter("email", e.target.value)}><option value="">Email: any</option><option value="yes">Has email</option><option value="no">No email</option></select>
                <select value={filters.sort} onChange={e => setFilter("sort", e.target.value)}><option value="added">Newest added first</option><option value="name">Sort: name</option><option value="trucks">Most trucks</option><option value="newest">Recently verified</option>{tab === "follow" && <option value="follow">Follow-up date</option>}</select>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Carrier</th><th>Location</th><th>Phone</th><th>Power units</th><th>Equipment</th><th>Stage</th><th>Assigned</th><th>{tab === "follow" ? "Follow-up" : "Last call"}</th></tr></thead>
                  <tbody>
                    {leads.map(lead => <tr key={lead.id} onClick={() => openLead(lead)} className={selected?.id === lead.id ? "selected-row" : ""}>
                      <td><b>{lead.legal_name}</b>{lead.authority_status === "ACTIVE" && lead.insurance_on_file && <span className="chips"><i className="chip ok">Active authority</i><i className="chip ok">Insured</i></span>}<small className="subline">USDOT {lead.usdot}{lead.mc_number ? ` · ${lead.mc_number}` : ""}</small>{lead.owner_name && <small className="subline">Owner: {lead.owner_name}</small>}</td>
                      <td>{[lead.city, lead.state].filter(Boolean).join(", ") || "—"}</td>
                      <td>{lead.phone ? <span className="phone-cell">{lead.phone}<button type="button" className="copy-btn" title="Copy number" onClick={e => { e.stopPropagation(); copyPhone(lead.phone!); }}>Copy</button></span> : "—"}</td>
                      <td>{lead.power_units ?? "—"}</td>
                      <td><span className="tag">{lead.equipment_confirmed || lead.equipment_likely || "Not confirmed"}</span><small className="subline">{lead.equipment_confirmed ? "Rep confirmed" : lead.equipment_likely ? "Inferred" : "Unknown"}</small></td>
                      <td><span className={`stage stage-${lead.stage.toLowerCase()}`}>{lead.stage}</span></td>
                      <td>{lead.assigned_name || "—"}</td>
                      <td>{tab === "follow" ? dateLabel(lead.follow_up_at) : lead.last_call_status || "—"}</td>
                    </tr>)}
                  </tbody>
                </table>
                {!leads.length && <div className="empty-state">{busy ? "Loading carriers…" : tab === "follow" ? "No follow-ups due today." : "No carriers match these filters."}</div>}
              </div>
              <div className="table-footer"><span>{count ? `${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, count)} of ${count}` : "0 results"}</span><div><button className="button small secondary" disabled={page === 0} onClick={() => setPage(x => x - 1)}>Previous</button><button className="button small secondary" disabled={(page + 1) * PAGE_SIZE >= count} onClick={() => setPage(x => x + 1)}>Next</button></div></div>
            </section>
          </>
        ) : null}

        {tab === "calls" && <section className="panel">
          <div className="panel-heading"><div><h2>Call activity</h2><p>Recent inbound and outbound calls recorded through the connected phone workflow.</p></div><label className="check-label"><input type="checkbox" checked={missedOnly} onChange={e => setMissedOnly(e.target.checked)} /> Missed and voicemail only</label></div>
          <div className="table-wrap"><table><thead><tr><th>When</th><th>Carrier</th><th>Direction</th><th>Result</th><th>Phone</th></tr></thead><tbody>{calls.map(c => <tr key={c.id}><td>{dateLabel(c.started_at)}</td><td>{c.leads?.legal_name || "Unknown caller"}<small className="subline">{c.leads?.usdot ? `USDOT ${c.leads.usdot}` : ""}</small></td><td>{c.direction}</td><td><span className="tag">{c.status}</span></td><td>{c.direction === "inbound" ? c.from_number : c.to_number}</td></tr>)}</tbody></table>{!calls.length && <div className="empty-state">No calls found for this filter.</div>}</div>
        </section>}

        {tab === "queue" && <CallQueue me={{ id: me.id, full_name: me.full_name }} isAdmin={isAdmin} company={cfg.company_name} address={cfg.postal_address} />}

        {tab === "dnc" && <section className="panel"><div className="panel-heading"><div><h2>Do not contact</h2><p>Numbers and email addresses recorded as internal exclusions.</p></div></div><div className="table-wrap"><table><thead><tr><th>Added</th><th>Phone</th><th>Email</th><th>Reason</th></tr></thead><tbody>{dncRows.map(row => <tr key={row.id}><td>{dateLabel(row.created_at)}</td><td>{row.phone || "—"}</td><td>{row.email || "—"}</td><td>{row.reason}</td></tr>)}</tbody></table>{!dncRows.length && <div className="empty-state">No DNC entries yet.</div>}</div></section>}


        {tab === "import" && isAdmin && <ImportLeads onDone={() => { loadLeads(); }} />}
        {tab === "find" && isAdmin && <section className="panel search-panel">
          <div className="panel-heading"><div><p className="eyebrow">ADMIN TOOL</p><h2>Find qualified carriers</h2><p>Run a search only when you choose. No daily or background search schedule is enabled.</p></div><span className="tag success">Manual search</span></div>
          <div className="search-grid">
            <div className="form-field wide"><label>States to search <span className="state-actions"><button type="button" className="text-button" onClick={() => setSearchForm(c => ({ ...c, states: [...STATES] }))}>Select all</button><button type="button" className="text-button" onClick={() => setSearchForm(c => ({ ...c, states: [] }))}>Clear</button><span className="muted">{searchForm.states.length} selected</span></span></label><div className="state-grid">{STATES.map(state => <label key={state} className={`state-option ${searchForm.states.includes(state) ? "checked" : ""}`}><input type="checkbox" checked={searchForm.states.includes(state)} onChange={e => setSearchForm(current => ({ ...current, states: e.target.checked ? [...current.states, state] : current.states.filter(x => x !== state) }))} />{state}</label>)}</div></div>
            <div className="form-field"><label>Lead target (1–500)</label><input type="number" min="1" max="500" value={searchForm.quantity} onChange={e => setSearchForm(current => ({ ...current, quantity: Number(e.target.value) }))} /></div>
            <div className="form-field"><label>Fleet size</label><select value={searchForm.fleet} onChange={e => setSearchForm(current => ({ ...current, fleet: e.target.value }))}><option value="5">1–5 trucks</option><option value="10">1–10 trucks</option><option value="25">1–25 trucks</option><option value="">Any size</option></select></div>
            <div className="form-field"><label>MC number from</label><input type="number" min="0" placeholder="Optional" value={searchForm.mcMin} onChange={e => setSearchForm(current => ({ ...current, mcMin: e.target.value }))} /></div>
            <div className="form-field"><label>MC number to</label><input type="number" min="0" placeholder="Optional" value={searchForm.mcMax} onChange={e => setSearchForm(current => ({ ...current, mcMax: e.target.value }))} /></div>
            <div className="form-field"><label>New authority granted within</label><select disabled={!!(searchForm.mcMin && searchForm.mcMax)} value={searchForm.ageMax} onChange={e => setSearchForm(current => ({ ...current, ageMax: e.target.value }))}><option value="30">Last 30 days</option><option value="60">Last 60 days</option><option value="90">Last 90 days</option><option value="180">Last 180 days</option></select></div>
            <div className="form-field wide"><small className="muted">{searchForm.mcMin && searchForm.mcMax ? "MC series mode: the system searches FMCSA for new carriers inside exactly this MC series (the date window is not used)." : "Leave the MC series empty to get the newest carriers granted authority in the window above."}</small></div>
          </div>
          <div className="inline-note"><b>Qualification rules:</b> active property-carrier authority and current BI&amp;PD insurance are required. Equipment type is not used as a search filter because FMCSA public records do not reliably confirm it. Phone and email are source-listed, not independently verified.</div>
          <button className="button primary" disabled={busy || !searchForm.states.length || searchForm.quantity < 1 || searchForm.quantity > 500} onClick={submitSearch}>{busy ? "Submitting…" : "Find leads"}</button>
          {searchRequest && <div className="search-result">
            <div className="result-top"><div><b>Search {searchRequest.status}</b><small>Request {searchRequest.id.slice(0, 8)}</small></div><span className={`stage stage-${searchRequest.status}`}>{searchRequest.status}</span></div>
            <div className="result-stats"><div><b>{searchRequest.inserted_count}</b><span>Added</span></div><div><b>{searchRequest.duplicate_count}</b><span>Already existed</span></div><div><b>{searchRequest.rejected_count}</b><span>Not qualified</span></div></div>
            {searchRequest.error_summary && <p className="form-message">{searchRequest.error_summary}</p>}
            <button className="button primary" onClick={() => { setTab("leads"); setPage(0); setFilter("sort", "added"); }}>View new leads</button>
            <p className="muted">New qualified carriers are added to the Leads table. Existing pipeline stages and assignments are preserved.</p>
          </div>}
        </section>}

        {tab === "team" && isAdmin && <section className="panel"><div className="panel-heading"><div><h2>Team access</h2><p>Enter their email and name. They receive an invitation email and get access once they accept.</p></div></div><form className="team-form" onSubmit={addRep}><input type="email" placeholder="Email address" value={teamForm.email} onChange={e => setTeamForm(x => ({ ...x, email: e.target.value }))} required /><input placeholder="Full name" value={teamForm.name} onChange={e => setTeamForm(x => ({ ...x, name: e.target.value }))} required /><select value={teamForm.role} onChange={e => setTeamForm(x => ({ ...x, role: e.target.value }))}><option value="rep">Rep</option><option value="admin">Admin</option></select><button className="button primary" disabled={busy}>Send invite</button></form><div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>{team.map(rep => <tr key={rep.id}><td>{rep.full_name}</td><td>{rep.email}</td><td>{rep.id === me.id ? rep.role : <select value={rep.role} disabled={busy} onChange={e => changeRole(rep, e.target.value)}><option value="rep">Rep</option><option value="admin">Admin</option></select>}</td><td><span className={`tag ${rep.active ? "success" : "warning"}`}>{rep.active ? "Active" : "Deactivated"}</span></td><td>{rep.id !== me.id && <><button className="text-button" onClick={() => toggleRep(rep)}>{rep.active ? "Deactivate" : "Reactivate"}</button> <button className="text-button" style={{ color: "#c0392b" }} onClick={() => removeRep(rep)}>Remove</button></>}</td></tr>)}</tbody></table></div></section>}

        {selected && (tab === "leads" || tab === "follow") && <div className="drawer-backdrop" onClick={() => setSelected(null)}>
          <aside className="lead-drawer" onClick={e => e.stopPropagation()}>
            <div className="drawer-head"><div><p className="eyebrow">CARRIER PROFILE</p><h2>{selected.legal_name}</h2><p className="muted">USDOT {selected.usdot} · {selected.mc_number || "No MC number"}</p></div><button className="icon-button" onClick={() => setSelected(null)}>×</button></div>
            <div className="qualification-strip"><span className="live-dot"></span><b>{selected.source === "FMCSA Motus + Company Census" ? "FMCSA source-qualified" : selected.verification === "VERIFIED" ? "CRM verified" : selected.verification}</b><small>Contact details may still need independent verification.</small></div>
            <div className="drawer-section"><h3>Carrier information</h3><div className="detail-grid"><div><span>Owner / officer</span><b>{[selected.owner_name, selected.owner_name_2].filter(Boolean).join(" · ") || "—"}</b></div><div><span>Phone</span><b>{selected.phone ? <><a href={`tel:${selected.phone.replace(/[^0-9+]/g, "")}`} style={{ color: "inherit", textDecoration: "underline" }}>{selected.phone}</a> <button type="button" className="copy-btn" onClick={() => copyPhone(selected.phone!)}>Copy</button></> : "—"}</b></div><div><span>Email</span><b>{selected.email || "—"}</b></div><div><span>Location</span><b>{[selected.city, selected.state].filter(Boolean).join(", ") || "—"}</b></div><div><span>Power units</span><b>{selected.power_units ?? "—"}</b></div><div><span>Drivers</span><b>{selected.drivers ?? "—"}</b></div><div><span>Trailers</span><b>{selected.trailers ?? "—"}</b></div><div><span>Authority</span><b>{selected.authority_status || "—"}</b></div><div><span>Insurance</span><b>{selected.insurance_on_file ? "On file" : "Not confirmed"}</b></div></div></div>
            <div className="drawer-section"><h3>Log call result</h3><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{OUTCOMES.map(o => <button key={o.key} type="button" className="button small secondary" disabled={busy} onClick={() => logOutcome(o)}>{o.label}</button>)}</div></div>
            <div className="drawer-section"><h3>Pipeline</h3><div className="form-field"><label>Stage</label><select id="lead-stage" key={selected.stage} defaultValue={selected.stage}>{STAGES.map(x => <option key={x}>{x}</option>)}</select></div><div className="form-field"><label>Assigned to</label><select id="lead-assigned" defaultValue={selected.assigned_to || ""}><option value="">Unassigned</option>{reps.filter(r => r.active).map(r => <option key={r.id} value={r.id}>{r.full_name}</option>)}</select></div><div className="form-field"><label>Follow-up date</label><input id="lead-follow" type="date" defaultValue={dateInput(selected.follow_up_at)} /></div><div className="form-field"><label>Truck type (rep-confirmed)</label><select id="lead-equipment" defaultValue={selected.equipment_confirmed || ""}><option value="">Not confirmed</option>{EQUIPMENT.map(x => <option key={x}>{x}</option>)}</select><small className="muted">Inferred from public data: {selected.equipment_likely || "none"}</small></div><div className="form-field"><label>Hauling capacity</label><input id="lead-capacity" defaultValue={selected.hauling_capacity || ""} placeholder="e.g. 45,000 lb" /></div><button className="button primary full" disabled={busy} onClick={saveLead}>Save changes</button></div>
            <div className="drawer-section"><div className="section-title"><h3>Call history</h3><span className="tag">{calls.length}</span></div>{calls.length ? calls.map(c => <div className="activity-row" key={c.id}><b>{c.status}</b><span>{c.direction} · {dateLabel(c.started_at)}</span></div>) : <p className="muted">No calls recorded yet.</p>}</div>
            <div className="drawer-section"><h3>Notes and activity</h3><div className="note-entry"><input value={note} onChange={e => setNote(e.target.value)} placeholder="Add a note…" /><button className="button secondary" disabled={busy || !note.trim()} onClick={addNote}>Add</button></div>{activity.map(item => <div className="activity-row" key={item.id}><b>{item.kind}</b><span>{item.detail || ""}</span><small>{item.reps?.full_name || "System"} · {dateLabel(item.created_at)}</small></div>)}</div>
            <div className="drawer-actions"><button className="button danger full" disabled={busy} onClick={addToDnc}>Add to Do Not Contact</button></div>
          </aside>
        </div>}
      </section>
    </main>
  );
}
