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
          <DispatchBoard me={{ id: me.id, full_name: me.full_name }} isAdmin={isAdmin} overview={overview} quality={quality} onRun={() => setTab("queue")} onFind={() => setTab("find")} onOpen={openFromBoard} />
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
                  <thead><tr><th>Carrier</th><th>Authority</th><th>Location</th><th>Phone</th><th>Power units</th><th>Equipment</th><th>Stage</th><th>Assigned</th><th>{tab === "follow" ? "Follow-up" : "Last call"}</th></tr></thead>
                  <tbody>
                    {leads.map(lead => <tr key={lead.id} onClick={() => openLead(lead)} className={selected?.id === lead.id ? "selected-row" : ""}>
                      <td><b>{lead.legal_name}</b>{lead.authority_status === "ACTIVE" && lead.insurance_on_file && <span className="chips"><i className="chip ok">Active authority</i><i className="chip ok">Insured</i></span>}<small className="subline">USDOT {lead.usdot}{lead.mc_number ? ` · ${lead.mc_number}` : ""}</small>{lead.owner_name && <small className="subline">Owner: {lead.owner_name}</small>}</td>
                      <td>{(() => { const d = authorityAge(lead.authority_added); return <span className={`db-age ${ageTone(d)}`}>{d === null ? "—" : d === 0 ? "TODAY" : `DAY ${d}`}</span>; })()}</td>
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

        {tab === "queue" && <CallQueue me={{ id: me.id, full_name: me.full_name }} onEmail={l => { setEmailLead(l); setTab("email"); }} />}

        {tab === "email" && <EmailPage me={{ full_name: me.full_name }} company={cfg.company_name} address={cfg.postal_address} initial={emailLead} />}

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
