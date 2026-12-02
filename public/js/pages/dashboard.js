(async () => {
  const me = await App.requireLogin();
  if (!me) return;
  if (me.role === 'admin') { location.href = '/admin.html'; return; }
  const { $, esc } = App;
  const main = $('#main');
  const STATUS_OPTIONS = ['under_review', 'shortlisted', 'interview', 'hired', 'rejected'];

  const paymentsTable = (payments) =>
    payments.length
      ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>For</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead><tbody>${payments
          .map((p) => `<tr><td>${App.fmtDate(p.createdAt)}</td><td>${p.purpose === 'application' ? 'Application fee' : 'Vacancy posting fee'}${p.jobTitle ? ' - ' + esc(p.jobTitle) : ''}</td><td>${App.money(p.amount)}</td><td>${App.badge(p.status)}</td><td class="small">${esc(p.reference || '-')}</td></tr>`)
          .join('')}</tbody></table></div>`
      : '<div class="empty">No payments yet. Fees are optional and set by the site owner.</div>';

  const tabs = (names, active) => `<div class="tabs" id="tabs">${names.map(([k, l]) => `<button class="tab ${k === active ? 'on' : ''}" data-tab="${k}" type="button">${l}</button>`).join('')}</div>`;

  // ================================================================= job seeker
  async function seeker() {
    const [{ applications }, { payments }, saved, prof] = await Promise.all([
      App.api('/applications/mine'),
      App.api('/payments/mine'),
      App.api('/jobs/saved'),
      App.api('/profile'),
    ]);
    const done = applications.filter((a) => !['pending_payment', 'withdrawn'].includes(a.status));
    let active = 'apps';

    const panels = {
      apps: () => applications.length
        ? applications.map((a) => `
          <div class="card flat" data-app="${a.id}">
            <div class="row between">
              <div><b><a href="/job.html?id=${a.job.id}">${esc(a.job.title || 'Job')}</a></b> <span class="muted">${esc(a.job.company || '')}</span><br><span class="muted small">Applied ${App.fmtDate(a.createdAt)}${a.coverLetter ? ' · with cover letter' : ''}</span></div>
              <div class="row">${App.badge(a.status)}
                ${a.status === 'pending_payment' ? '<button class="btn sm" data-pay type="button">Pay &amp; submit</button>' : ''}
                ${a.hasCv ? `<a class="btn sm ghost" href="/api/applications/${a.id}/files/cv">My CV</a>` : ''}
                ${!['hired', 'rejected', 'withdrawn'].includes(a.status) ? '<button class="btn sm ghost" data-withdraw type="button">Withdraw</button>' : ''}
              </div>
            </div>
            <ul class="timeline">${a.statusHistory.slice().reverse().map((h) => `<li><b>${esc(App.label(h.status))}</b> · ${App.fmtDate(h.at)}${h.note ? ` - ${esc(h.note)}` : ''}</li>`).join('')}</ul>
          </div>`).join('')
        : '<div class="empty"><div class="big">📭</div><b>No applications yet</b><p><a class="btn sm" href="/jobs.html">Find jobs</a></p></div>',
      saved: () => saved.jobs.length ? `<div class="job-grid">${saved.jobs.map((j) => App.jobCard(j, me)).join('')}</div>` : '<div class="empty"><div class="big">♡</div><b>Nothing saved yet</b><p>Tap the heart on a job to keep it here.</p></div>',
      pay: () => paymentsTable(payments),
    };
    const draw = () => { $('#panel').innerHTML = panels[active](); };

    main.innerHTML = `
      <div class="card row" style="gap:20px;margin-bottom:22px">
        ${App.avatar(me.name, me.hasPhoto ? `/api/files/avatar/${me.id}` : '', 'lg')}
        <div class="grow"><h1 style="font-size:1.6rem;margin-bottom:2px">Hi, ${esc(me.name.split(' ')[0])} 👋</h1><div class="muted">${esc(prof.user.headline || 'Add a headline to stand out')}</div>
          <div class="row" style="margin-top:10px;gap:14px"><div class="grow" style="max-width:300px"><div class="meter"><i id="bar"></i></div></div><span class="small"><b>${prof.strength.percent}%</b> profile complete</span></div></div>
        <div class="row"><a class="btn ghost" href="/profile.html">Edit profile</a><a class="btn" href="/jobs.html">Find jobs</a></div>
      </div>
      <div class="stats">
        <div class="stat"><b>${done.length}</b><span>applications sent</span></div>
        <div class="stat"><b>${done.filter((a) => ['shortlisted', 'interview'].includes(a.status)).length}</b><span>in progress</span></div>
        <div class="stat"><b>${done.filter((a) => a.status === 'hired').length}</b><span>offers</span></div>
        <div class="stat"><b>${saved.jobs.length}</b><span>saved jobs</span></div>
      </div>
      ${prof.strength.percent < 80 ? `<div class="notice warn">Your profile is ${prof.strength.percent}% complete. ${esc(prof.strength.missing[0] ? prof.strength.missing[0].label : '')} - <a href="/profile.html">finish it</a> to get noticed by employers.</div>` : ''}
      ${tabs([['apps', 'My applications'], ['saved', 'Saved jobs'], ['pay', 'Payments']], active)}
      <div id="panel"></div>`;
    requestAnimationFrame(() => { $('#bar').style.width = prof.strength.percent + '%'; });
    draw();
    if (new URLSearchParams(location.search).get('applied')) App.toast('Application sent. Good luck!', 'ok');

    $('#tabs').addEventListener('click', (e) => {
      if (!e.target.dataset.tab) return;
      active = e.target.dataset.tab;
      App.$$('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === active));
      draw();
    });
    App.bindSave(main, me);
    $('#panel').addEventListener('click', async (e) => {
      const card = e.target.closest('[data-app]');
      if (!card) return;
      try {
        if (e.target.matches('[data-pay]')) await App.pay({ purpose: 'application', applicationId: card.dataset.app });
        else if (e.target.matches('[data-withdraw]')) {
          if (!confirm('Withdraw this application?')) return;
          await App.api(`/applications/${card.dataset.app}/withdraw`, { method: 'PATCH' });
          App.toast('Application withdrawn', 'ok');
          seeker();
        }
      } catch (err) { App.toast(err.message, 'error'); }
    });
  }

  // ================================================================= employer
  async function applicantsModal(jobId, title) {
    const { applications } = await App.api(`/applications/job/${jobId}`);
    const m = App.modal(`<h2>Applicants - ${esc(title)}</h2><p class="muted small">${applications.length} application${applications.length === 1 ? '' : 's'}</p><div id="applicants" class="stack"></div>`);
    const box = App.$('#applicants', m.el);
    box.innerHTML = applications.length
      ? applications.map((a) => {
          const p = a.applicant;
          return `<div class="card flat" data-app="${a.id}">
            <div class="row" style="align-items:flex-start;gap:14px">
              ${App.avatar(p.name, a.hasPhoto ? `/api/applications/${a.id}/files/photo` : '', 'md')}
              <div class="grow"><b>${esc(p.name)}</b> ${App.badge(a.status)}<div class="muted small">${esc(p.headline || '')}</div>
                <div class="small">${esc(p.email)} · ${esc(p.phone)}</div>
                <div class="chips" style="margin-top:6px">${p.skills.slice(0, 8).map((s) => `<span class="chip skill">${esc(s)}</span>`).join('')}</div></div>
              <div class="muted small">${App.fmtDate(a.createdAt)}</div>
            </div>
            <details style="margin-top:10px"><summary class="linkbtn">View full profile</summary>
              <div class="stack" style="margin-top:12px">
                ${p.summary ? `<div><b>About</b><p style="white-space:pre-wrap;margin:4px 0">${esc(p.summary)}</p></div>` : ''}
                ${a.coverLetter ? `<div><b>Cover letter</b><p style="white-space:pre-wrap;margin:4px 0">${esc(a.coverLetter)}</p></div>` : ''}
                <dl class="kv"><dt>Expected salary</dt><dd>${a.expectedSalary ? App.money(a.expectedSalary) : '-'}</dd><dt>Available</dt><dd>${esc(a.availability)}</dd><dt>Address</dt><dd>${esc(p.address || '-')}</dd><dt>Date of birth</dt><dd>${p.dob ? App.fmtDate(p.dob) : '-'}</dd></dl>
                <div><b>Education</b>${p.education.length ? p.education.map((e) => `<div class="edu"><span class="dot">🎓</span><div><b>${esc(e.degree || e.level)}</b> <span class="muted">(${esc(e.level)})</span><div class="muted small">${esc(e.institution)}${e.year ? ' · ' + e.year : ''}${e.grade ? ' · ' + esc(e.grade) : ''}</div></div></div>`).join('') : '<p class="muted small">None listed</p>'}</div>
                <div><b>Experience</b>${p.experience.length ? p.experience.map((e) => `<div class="edu"><span class="dot">💼</span><div><b>${esc(e.title)}</b> at ${esc(e.company)}<div class="muted small">${App.fmtMonth(e.from)} - ${e.current ? 'Present' : App.fmtMonth(e.to)}</div>${e.description ? `<div class="small">${esc(e.description)}</div>` : ''}</div></div>`).join('') : '<p class="muted small">None listed</p>'}</div>
                <div class="row">${['linkedin', 'github', 'portfolio'].filter((k) => p.links[k]).map((k) => `<a class="chip" href="${esc(p.links[k])}" target="_blank" rel="noopener noreferrer">${esc(App.label(k))} ↗</a>`).join('')}
                  ${a.hasCv ? `<a class="btn sm" href="/api/applications/${a.id}/files/cv">Download CV</a>` : '<span class="chip warn">No CV attached</span>'}</div>
              </div>
            </details>
            <div class="row" style="margin-top:12px">
              <select data-status style="width:auto">${STATUS_OPTIONS.map((s) => `<option value="${s}" ${s === a.status ? 'selected' : ''}>${esc(App.label(s))}</option>`).join('')}${!STATUS_OPTIONS.includes(a.status) ? `<option selected>${esc(App.label(a.status))}</option>` : ''}</select>
              <input data-note placeholder="Note to applicant (optional)" style="flex:1;min-width:160px">
              <button class="btn sm" data-save-status type="button">Update</button>
            </div></div>`;
        }).join('')
      : '<div class="empty">No applications yet.</div>';
    box.addEventListener('click', async (e) => {
      if (!e.target.matches('[data-save-status]')) return;
      const card = e.target.closest('[data-app]');
      try {
        await App.api(`/applications/${card.dataset.app}/status`, { method: 'PATCH', json: { status: App.$('[data-status]', card).value, note: App.$('[data-note]', card).value } });
        App.toast('Status updated', 'ok');
        App.$('[data-note]', card).value = '';
      } catch (err) { App.toast(err.message, 'error'); }
    });
  }

  async function employer() {
    const [{ jobs }, { payments }, prof] = await Promise.all([App.api('/jobs/mine'), App.api('/payments/mine'), App.api('/profile')]);
    let active = 'jobs';
    const panels = {
      jobs: () => jobs.length
        ? `<div class="table-wrap"><table><thead><tr><th>Vacancy</th><th>Status</th><th>Deadline</th><th>Vacancies</th><th>Applicants</th><th></th></tr></thead><tbody>${jobs.map((j) => `<tr data-job="${j.id}" data-title="${esc(j.title)}">
            <td><b><a href="/job.html?id=${j.id}">${esc(j.title)}</a></b><div class="muted small">${esc(j.location)} · ${esc(j.category)}</div></td>
            <td>${App.badge(j.status)}${j.reviewNote ? `<div class="small" style="color:var(--red)">${esc(j.reviewNote)}</div>` : ''}</td>
            <td class="small">${j.deadline ? App.fmtDate(j.deadline) : '-'}</td><td>${j.vacancies}</td><td><b>${j.applicants}</b></td>
            <td><div class="row" style="gap:6px">
              ${j.status === 'pending_payment' ? '<button class="btn sm" data-pay type="button">Pay</button>' : ''}
              ${j.status !== 'closed' ? `<a class="btn sm ghost" href="/post-job.html?id=${j.id}">Edit</a>` : ''}
              ${['active', 'closed'].includes(j.status) || j.applicants ? '<button class="btn sm ghost" data-applicants type="button">Applicants</button>' : ''}
              ${j.status === 'active' ? '<button class="btn sm ghost" data-close type="button">Close</button>' : ''}
              ${['pending_payment', 'pending_review', 'rejected'].includes(j.status) ? '<button class="btn sm red" data-delete type="button">Delete</button>' : ''}
            </div></td></tr>`).join('')}</tbody></table></div>`
        : '<div class="empty"><div class="big">📝</div><b>No vacancies yet</b><p><a class="btn sm" href="/post-job.html">Post your first vacancy</a></p></div>',
      pay: () => paymentsTable(payments),
    };
    const draw = () => { $('#panel').innerHTML = panels[active](); };

    main.innerHTML = `
      <div class="card row" style="gap:20px;margin-bottom:22px">
        ${App.logoBox(me.companyName || me.name, me.hasLogo ? `/api/files/logo/${me.id}` : '', 'lg')}
        <div class="grow"><h1 style="font-size:1.6rem;margin-bottom:2px">${esc(me.companyName || me.name)}</h1><div class="muted">${esc(me.industry || 'Complete your company profile')}</div>
          <div class="row" style="margin-top:10px;gap:14px"><div class="grow" style="max-width:300px"><div class="meter"><i id="bar"></i></div></div><span class="small"><b>${prof.strength.percent}%</b> company profile</span></div></div>
        <div class="row"><a class="btn ghost" href="/profile.html">Company profile</a><a class="btn" href="/post-job.html">+ Post a vacancy</a></div>
      </div>
      <div class="stats">
        <div class="stat"><b>${jobs.filter((j) => j.status === 'active').length}</b><span>live vacancies</span></div>
        <div class="stat"><b>${jobs.filter((j) => j.status === 'pending_review').length}</b><span>awaiting review</span></div>
        <div class="stat"><b>${jobs.reduce((n, j) => n + j.applicants, 0)}</b><span>total applicants</span></div>
        <div class="stat"><b>${jobs.reduce((n, j) => n + j.views, 0)}</b><span>job views</span></div>
      </div>
      ${tabs([['jobs', 'My vacancies'], ['pay', 'Payments']], active)}
      <div id="panel"></div>`;
    requestAnimationFrame(() => { $('#bar').style.width = prof.strength.percent + '%'; });
    draw();
    $('#tabs').addEventListener('click', (e) => {
      if (!e.target.dataset.tab) return;
      active = e.target.dataset.tab;
      App.$$('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === active));
      draw();
    });
    $('#panel').addEventListener('click', async (e) => {
      const row = e.target.closest('[data-job]');
      if (!row) return;
      const id = row.dataset.job;
      try {
        if (e.target.matches('[data-pay]')) await App.pay({ purpose: 'job_posting', jobId: id });
        else if (e.target.matches('[data-applicants]')) await applicantsModal(id, row.dataset.title);
        else if (e.target.matches('[data-close]')) {
          if (!confirm('Close this vacancy? Applicants will no longer be able to apply.')) return;
          await App.api(`/jobs/${id}/close`, { method: 'PATCH' });
          employer();
        } else if (e.target.matches('[data-delete]')) {
          if (!confirm('Delete this vacancy?')) return;
          await App.api(`/jobs/${id}`, { method: 'DELETE' });
          employer();
        }
      } catch (err) { App.toast(err.message, 'error'); }
    });
  }

  try {
    await (me.role === 'employer' ? employer() : seeker());
  } catch (err) {
    main.innerHTML = `<div class="card empty">${esc(err.message)}</div>`;
  }
})();
