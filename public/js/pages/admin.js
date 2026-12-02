(async () => {
  const me = await App.requireLogin(['admin']);
  if (!me) return;
  const { $, esc } = App;
  const cfg = await App.config();
  const panel = $('#panel');
  let tab = 'overview';
  let pendingCount = 0;

  const table = (head, rows, empty = 'Nothing here yet.') =>
    rows.length ? `<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="empty">${empty}</div>`;
  const num = (o, k) => (o && o[k]) || 0;
  const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);

  // ---------------------------------------------------------------- jobs table (also used for the review queue)
  function jobRows(jobs) {
    return jobs.map((j) => `<tr data-id="${j.id}" data-title="${esc(j.title)}">
      <td><b>${esc(j.title)}</b> ${j.featured ? '<span title="Featured">⭐</span>' : ''}<div class="muted small">${esc(j.company)} · ${esc(j.location)}</div></td>
      <td class="small">${j.employer ? esc(j.employer.companyName || j.employer.name) + '<div class="muted">' + esc(j.employer.email) + '</div>' : '-'}</td>
      <td>${App.badge(j.status)}${j.reviewNote ? `<div class="small muted">${esc(j.reviewNote)}</div>` : ''}</td>
      <td class="small">${j.deadline ? App.fmtDate(j.deadline) : '-'}</td>
      <td>${j.applicants}</td>
      <td><div class="row" style="gap:5px">
        ${j.status === 'pending_review' ? '<button class="btn sm green" data-act="approve" type="button">Approve</button><button class="btn sm red" data-act="reject" type="button">Reject</button>' : ''}
        <button class="btn sm ghost" data-act="edit" type="button">Edit</button>
        <button class="btn sm ghost" data-act="feature" data-on="${j.featured ? 0 : 1}" type="button">${j.featured ? 'Unfeature' : 'Feature'}</button>
        ${j.status === 'active' ? '<button class="btn sm ghost" data-act="close" type="button">Close</button>' : ''}
        ${['closed', 'rejected'].includes(j.status) ? '<button class="btn sm ghost" data-act="reopen" type="button">Reopen</button>' : ''}
        ${j.applicants ? '<button class="btn sm ghost" data-act="applicants" type="button">Applicants</button>' : ''}
        <button class="btn sm red" data-act="delete" type="button">Delete</button>
      </div></td></tr>`);
  }
  const jobHead = ['Vacancy', 'Posted by', 'Status', 'Deadline', 'Applicants', 'Actions'];

  const views = {
    async overview() {
      const s = await App.api('/admin/stats');
      pendingCount = num(s.jobs, 'pending_review');
      const revenue = num(s.revenue.application, 'total') + num(s.revenue.job_posting, 'total');
      const cats = Object.entries(s.categories).sort((a, b) => b[1] - a[1]);
      const max = Math.max(1, ...cats.map((c) => c[1]));
      return `
        <div class="stats">
          <div class="stat"><b>${num(s.users, 'seeker')}</b><span>job seekers</span></div>
          <div class="stat"><b>${num(s.users, 'employer')}</b><span>employers</span></div>
          <div class="stat"><b>${num(s.jobs, 'active')}</b><span>live vacancies</span></div>
          <div class="stat"><b>${pendingCount}</b><span>awaiting review</span></div>
          <div class="stat"><b>${sum(s.applications) - num(s.applications, 'pending_payment')}</b><span>applications</span></div>
          <div class="stat"><b>${App.money(revenue)}</b><span>fees collected</span></div>
        </div>
        ${pendingCount ? `<div class="notice warn">${pendingCount} vacanc${pendingCount === 1 ? 'y is' : 'ies are'} waiting for your review. <button class="linkbtn" data-goto="queue" type="button">Open review queue</button></div>` : ''}
        <div class="grid2" style="gap:20px">
          <div class="card"><h3>Open jobs by category</h3><div class="bars">${cats.length ? cats.map(([n, c]) => `<div class="bar"><span>${esc(n)}</span><div class="track"><i style="width:${(c / max) * 100}%"></i></div><b>${c}</b></div>`).join('') : '<p class="muted">No active jobs.</p>'}</div></div>
          <div class="card" style="margin-top:0"><h3>Latest activity</h3>
            <b class="small muted">New vacancies</b>${s.recentJobs.map((j) => `<div class="row between small" style="padding:6px 0;border-bottom:1px dashed var(--line)"><span>${esc(j.title)} <span class="muted">· ${esc(j.company)}</span></span>${App.badge(j.status)}</div>`).join('') || '<p class="muted">None</p>'}
            <b class="small muted" style="display:block;margin-top:12px">New applications</b>${s.recentApplications.map((a) => `<div class="row between small" style="padding:6px 0;border-bottom:1px dashed var(--line)"><span>${esc(a.name)} <span class="muted">→ ${esc(a.job || '')}</span></span>${App.badge(a.status)}</div>`).join('') || '<p class="muted">None</p>'}
          </div>
        </div>`;
    },

    async jobs() {
      const params = new URLSearchParams();
      if (views.jobs.q) params.set('q', views.jobs.q);
      if (views.jobs.status) params.set('status', views.jobs.status);
      const { jobs } = await App.api('/admin/jobs?' + params);
      return `
        <div class="row between" style="margin-bottom:14px">
          <div class="row"><input id="jq" placeholder="Search title, company, location" value="${esc(views.jobs.q)}" style="width:260px">
            <select id="js" style="width:auto"><option value="">All statuses</option>${['active', 'pending_review', 'pending_payment', 'closed', 'rejected'].map((s) => `<option value="${s}" ${views.jobs.status === s ? 'selected' : ''}>${App.label(s)}</option>`).join('')}</select>
            <button class="btn ghost sm" id="jgo" type="button">Search</button></div>
          <button class="btn" data-act="add" type="button">+ Add vacancy</button>
        </div>
        <div class="card" style="padding:8px 14px">${table(jobHead, jobRows(jobs), 'No vacancies match.')}</div>`;
    },

    async queue() {
      const { jobs } = await App.api('/admin/jobs?status=pending_review');
      pendingCount = jobs.length;
      return `<div class="card"><h3>Review queue (${jobs.length})</h3><p class="muted">New vacancies from employers. Fix any mistakes with <b>Edit</b>, then approve or reject with a note.</p>${table(jobHead, jobRows(jobs), 'All caught up. Nothing waiting for review. 🎉')}</div>`;
    },

    async applications() {
      const f = views.applications.status;
      const { applications } = await App.api('/admin/applications' + (f ? `?status=${f}` : ''));
      return `<div class="row" style="margin-bottom:14px"><select id="as" style="width:auto"><option value="">All statuses</option>${['submitted', 'under_review', 'shortlisted', 'interview', 'hired', 'rejected', 'withdrawn'].map((s) => `<option value="${s}" ${f === s ? 'selected' : ''}>${App.label(s)}</option>`).join('')}</select></div>
        <div class="card" style="padding:8px 14px">${table(['Applicant', 'Job', 'Skills', 'Expected', 'Status', 'Date', 'Files'], applications.map((a) => `<tr data-aid="${a.id}"><td><b>${esc(a.name)}</b><div class="muted small">${esc(a.email)} · ${esc(a.phone)}</div></td><td class="small">${esc(a.job)}</td><td class="small">${(a.skills || []).slice(0, 4).map(esc).join(', ')}</td><td>${a.expectedSalary ? App.money(a.expectedSalary) : '-'}</td><td>${App.badge(a.status)}</td><td class="small">${App.fmtDate(a.createdAt)}</td><td class="small">${a.hasCv ? `<a href="/api/applications/${a.id}/files/cv">CV</a>` : '-'} ${a.hasPhoto ? `· <a href="/api/applications/${a.id}/files/photo" target="_blank" rel="noopener">Photo</a>` : ''}</td></tr>`), 'No applications.')}</div>`;
    },

    async users() {
      const params = new URLSearchParams();
      if (views.users.q) params.set('q', views.users.q);
      if (views.users.role) params.set('role', views.users.role);
      const { users } = await App.api('/admin/users?' + params);
      return `<div class="row" style="margin-bottom:14px"><input id="uq" placeholder="Search name, email, phone, company" value="${esc(views.users.q)}" style="width:280px">
        <select id="ur" style="width:auto"><option value="">All roles</option>${['seeker', 'employer', 'admin'].map((r) => `<option value="${r}" ${views.users.role === r ? 'selected' : ''}>${App.label(r)}</option>`).join('')}</select><button class="btn ghost sm" id="ugo" type="button">Search</button></div>
        <div class="card" style="padding:8px 14px">${table(['User', 'Contact', 'Role', 'Joined', 'Active', ''], users.map((u) => `<tr data-uid="${u.id}"><td><b>${esc(u.name)}</b>${u.companyName ? `<div class="muted small">${esc(u.companyName)}</div>` : u.headline ? `<div class="muted small">${esc(u.headline)}</div>` : ''}</td><td class="small">${esc(u.email)}<div class="muted">${esc(u.phone)}</div></td><td>${esc(u.role)}</td><td class="small">${App.fmtDate(u.createdAt)}</td><td>${u.isActive ? '✅' : '<b style="color:var(--red)">No</b>'}</td><td><div class="row" style="gap:5px"><button class="btn sm ghost" data-uact="edit" type="button">Edit</button>${u.id === me.id ? '' : `<button class="btn sm ${u.isActive ? 'red' : 'green'}" data-uact="toggle" data-active="${u.isActive ? 0 : 1}" type="button">${u.isActive ? 'Deactivate' : 'Activate'}</button>`}</div></td></tr>`))}</div>`;
    },

    async payments() {
      const { payments } = await App.api('/admin/payments');
      return `<div class="card" style="padding:8px 14px">${table(['Date', 'User', 'For', 'Amount', 'Status', 'Provider', 'Reference'], payments.map((p) => `<tr><td class="small">${App.fmtDate(p.createdAt)}</td><td class="small">${esc(p.user)}</td><td>${p.purpose === 'application' ? 'Application fee' : 'Posting fee'}${p.job ? `<div class="muted small">${esc(p.job)}</div>` : ''}</td><td>${App.money(p.amount)}</td><td>${App.badge(p.status)}</td><td>${esc(p.provider)}</td><td class="small">${esc(p.reference || '-')}</td></tr>`), 'No payments. Fees are currently free, or no one has paid yet.')}</div>`;
    },

    async audit() {
      const { logs } = await App.api('/admin/audit');
      return `<div class="card"><h3>Activity log</h3><p class="muted">Every edit, approval and removal made by an admin is recorded here.</p>${table(['When', 'Admin', 'Action', 'Details'], logs.map((l) => `<tr><td class="small" style="white-space:nowrap">${App.fmtDate(l.createdAt)}<div class="muted">${new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div></td><td>${esc(l.actor)}</td><td><span class="chip">${esc(l.action)}</span></td><td class="small">${esc(l.summary)}${l.changes ? `<details><summary class="linkbtn">What changed</summary>${Object.entries(l.changes).map(([k, [a, b]]) => `<div><b>${esc(k)}</b>: <span class="muted">${esc(String(a ?? '(empty)'))}</span> → ${esc(String(b ?? '(empty)'))}</div>`).join('')}</details>` : ''}</td></tr>`), 'No activity yet.')}</div>`;
    },
  };
  Object.assign(views.jobs, { q: '', status: '' });
  Object.assign(views.users, { q: '', role: '' });
  Object.assign(views.applications, { status: '' });

  async function show(name) {
    tab = name;
    App.$$('.side [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    panel.innerHTML = App.skeleton(2);
    try { panel.innerHTML = await views[name](); } catch (e) { panel.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; }
    const badge = $('#queueCount');
    badge.textContent = pendingCount;
    badge.classList.toggle('hidden', !pendingCount);
  }

  // ---------------------------------------------------------------- modals
  async function jobModal(id) {
    let employers = [];
    if (!id) employers = (await App.api('/admin/users?role=employer')).users;
    const job = id ? (await App.api(`/admin/jobs/${id}`)).job : null;
    const m = App.modal(`<h2>${id ? 'Edit vacancy' : 'Add vacancy'}</h2>${id ? `<p class="muted small">Posted by ${job.employer ? esc(job.employer.name + ' (' + job.employer.email + ')') : 'unknown'}. Changes are saved to the activity log.</p>` : ''}<form id="jf">${JobForm.html(cfg, { admin: true, employers })}<p style="margin-top:20px"><button class="btn" type="submit">${id ? 'Save changes' : 'Create vacancy'}</button></p></form>`);
    const form = JobForm.mount(m.el, cfg, job || { status: 'active' });
    $('#jf', m.el).addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const body = form.read();
        if (id) await App.api(`/admin/jobs/${id}`, { method: 'PUT', json: body });
        else await App.api('/admin/jobs', { method: 'POST', json: body });
        App.toast(id ? 'Vacancy updated' : 'Vacancy created', 'ok');
        m.close();
        show(tab);
      } catch (err) { App.toast(err.message, 'error'); }
    });
  }

  async function applicantsModal(jobId, title) {
    const { applications } = await App.api(`/applications/job/${jobId}`);
    const m = App.modal(`<h2>Applicants - ${esc(title)}</h2>${table(['Name', 'Skills', 'Status', 'Files'], applications.map((a) => `<tr><td><b>${esc(a.applicant.name)}</b><div class="muted small">${esc(a.applicant.email)}</div></td><td class="small">${a.applicant.skills.slice(0, 5).map(esc).join(', ')}</td><td>${App.badge(a.status)}</td><td class="small">${a.hasCv ? `<a href="/api/applications/${a.id}/files/cv">CV</a>` : '-'}</td></tr>`), 'No applicants.')}`);
    return m;
  }

  async function userModal(id) {
    const { user: u, stats } = await App.api(`/admin/users/${id}`);
    const emp = u.role === 'employer';
    const m = App.modal(`<h2>Edit ${esc(u.role)}</h2><p class="muted small">${esc(u.email)} · ${emp ? stats.jobs + ' vacancies' : stats.applications + ' applications'}</p>
      <form id="uf"><div class="grid2">
        <div><label>Name</label><input id="u-name" value="${esc(u.name)}" required></div>
        <div><label>Phone</label><input id="u-phone" value="${esc(u.phone)}" required></div>
        <div><label>Address</label><input id="u-address" value="${esc(u.address)}"></div>
        ${emp ? `<div><label>Company name</label><input id="u-companyName" value="${esc(u.companyName)}" required></div>
        <div><label>Company location</label><input id="u-companyLocation" value="${esc(u.companyLocation)}"></div>
        <div><label>Website</label><input id="u-website" value="${esc(u.website)}"></div>
        <div><label>Industry</label><input id="u-industry" value="${esc(u.industry)}"></div>
        <div><label>Size</label><select id="u-companySize"><option value="">-</option>${cfg.companySizes.map((s) => `<option ${u.companySize === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>`
        : u.role === 'seeker' ? `<div><label>Headline</label><input id="u-headline" value="${esc(u.headline)}"></div>` : ''}
      </div>${emp ? `<label>About the company</label><textarea id="u-companyDescription" rows="3">${esc(u.companyDescription)}</textarea>` : ''}
      <p style="margin-top:18px"><button class="btn" type="submit">Save changes</button></p></form>`);
    $('#uf', m.el).addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = {};
      for (const el of App.$$('[id^="u-"]', m.el)) body[el.id.slice(2)] = el.value;
      try { await App.api(`/admin/users/${id}`, { method: 'PUT', json: body }); App.toast('User updated', 'ok'); m.close(); show(tab); } catch (err) { App.toast(err.message, 'error'); }
    });
  }

  // ---------------------------------------------------------------- events
  $('.side').addEventListener('click', (e) => { if (e.target.closest('[data-tab]')) show(e.target.closest('[data-tab]').dataset.tab); });

  panel.addEventListener('click', async (e) => {
    const t = e.target;
    try {
      if (t.dataset.goto) return show(t.dataset.goto);
      if (t.id === 'jgo') { views.jobs.q = $('#jq').value.trim(); views.jobs.status = $('#js').value; return show('jobs'); }
      if (t.id === 'ugo') { views.users.q = $('#uq').value.trim(); views.users.role = $('#ur').value; return show('users'); }
      if (t.dataset.act === 'add') return jobModal(null);

      const row = t.closest('[data-id]');
      if (row && t.dataset.act) {
        const id = row.dataset.id;
        const act = t.dataset.act;
        if (act === 'edit') return jobModal(id);
        if (act === 'applicants') return applicantsModal(id, row.dataset.title);
        if (act === 'feature') await App.api(`/admin/jobs/${id}/feature`, { method: 'PATCH', json: { featured: t.dataset.on === '1' } });
        else if (act === 'approve') await App.api(`/admin/jobs/${id}/status`, { method: 'PATCH', json: { status: 'active' } });
        else if (act === 'reopen') await App.api(`/admin/jobs/${id}/status`, { method: 'PATCH', json: { status: 'active' } });
        else if (act === 'close') await App.api(`/admin/jobs/${id}/status`, { method: 'PATCH', json: { status: 'closed' } });
        else if (act === 'reject') {
          const note = prompt('Reason for rejection (shown to the employer):');
          if (note === null) return;
          await App.api(`/admin/jobs/${id}/status`, { method: 'PATCH', json: { status: 'rejected', note } });
        } else if (act === 'delete') {
          if (!confirm('Permanently delete this vacancy, its comments and ALL applications?')) return;
          await App.api(`/admin/jobs/${id}`, { method: 'DELETE' });
        }
        App.toast('Done', 'ok');
        return show(tab);
      }

      const urow = t.closest('[data-uid]');
      if (urow && t.dataset.uact === 'edit') return userModal(urow.dataset.uid);
      if (urow && t.dataset.uact === 'toggle') {
        await App.api(`/admin/users/${urow.dataset.uid}/active`, { method: 'PATCH', json: { isActive: t.dataset.active === '1' } });
        return show('users');
      }
    } catch (err) { App.toast(err.message, 'error'); }
  });

  panel.addEventListener('change', (e) => {
    if (e.target.id === 'as') { views.applications.status = e.target.value; show('applications'); }
  });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Enter' && ['jq', 'uq'].includes(e.target.id)) (e.target.id === 'jq' ? $('#jgo') : $('#ugo')).click(); });

  // Pre-load the queue count for the sidebar badge.
  App.api('/admin/stats').then((s) => { pendingCount = num(s.jobs, 'pending_review'); const b = $('#queueCount'); b.textContent = pendingCount; b.classList.toggle('hidden', !pendingCount); }).catch(() => {});
  show('overview');
})();
