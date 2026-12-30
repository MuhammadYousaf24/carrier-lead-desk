"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import ImportLeads from "./import-leads";
import CallQueue from "./call-queue";
import EmailPage, { type EmailLead } from "./email-page";
import DispatchBoard, { authorityAge, ageTone } from "./dispatch-board";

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
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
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
  const [emailLead, setEmailLead] = useState<EmailLead | null>(null);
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
        supabase.from("lead_list").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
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

  async function openFromBoard(id: string) {
    const { data } = await supabase.from("lead_list").select("*").eq("id", id).maybeSingle();
    if (!data) return;
    setTab("leads");
    await openLead(data as Lead);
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
    if (!(tab === "settings" && isAdmin) && tab !== "queue" && tab !== "email") return;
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
    { id: "home", label: "Dispatch board", symbol: "home" },
    { id: "leads", label: "Leads", symbol: "leads" },
    { id: "queue", label: "Call sequence", symbol: "queue" },
    { id: "email", label: "Email templates", symbol: "mail" },
    { id: "follow", label: "My follow-ups", symbol: "follow" },
    { id: "calls", label: "Calls", symbol: "calls" },
    { id: "dnc", label: "Do not contact", symbol: "dnc" },
    ...(isAdmin ? [{ id: "find", label: "Find leads", symbol: "find" }, { id: "import", label: "Import leads", symbol: "leads" }, { id: "team", label: "Team", symbol: "team" }, { id: "settings", label: "Settings", symbol: "settings" }] : [])
  ];

  const title = tabs.find(item => item.id === tab)?.label || "Leads";
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
