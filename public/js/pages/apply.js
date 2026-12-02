(async () => {
  const me = await App.requireLogin(['seeker']);
  if (!me) return;
  const { $, esc } = App;
  const jobId = new URLSearchParams(location.search).get('job');
  if (!jobId) { location.href = '/jobs.html'; return; }
  const cfg = await App.config();

  let job, profile, strength;
  try {
    [{ job }, { user: profile, strength }] = await Promise.all([App.api(`/jobs/${jobId}`), App.api('/profile')]);
  } catch (e) {
    $('#main').innerHTML = `<div class="card empty"><div class="big">😕</div><b>${esc(e.message)}</b><p><a href="/jobs.html">Back to jobs</a></p></div>`;
    return;
  }

  const fee = cfg.fees.application;
  const dl = App.deadlineText(job.deadline);
  $('#jobBox').innerHTML = `<div class="row" style="gap:14px">${App.logoBox(job.company, job.logoUrl)}<div><h3 style="margin:0"><a href="/job.html?id=${job.id}" style="color:inherit">${esc(job.title)}</a></h3><div class="muted small">${esc(job.company)} · ${esc(job.location)} · ⏳ ${esc(dl.text)}</div></div></div>`;

  const missing = [];
  if (!(profile.skills || []).length) missing.push('add at least one skill');
  if (!profile.hasResume) missing.push('upload a CV (or attach one below)');
  const eduTop = (profile.education || [])[0];

  $('#profileBox').innerHTML = `
    <div class="row" style="gap:14px;align-items:flex-start">
      ${App.avatar(profile.name, profile.hasPhoto ? `/api/files/avatar/${profile.id}` : '', 'md')}
      <div class="grow"><b>${esc(profile.name)}</b><div class="muted small">${esc(profile.headline || 'No headline yet')}</div>
        <div class="muted small">${esc(profile.email)} · ${esc(profile.phone)}</div></div>
      <a class="btn ghost sm" href="/profile.html">Edit profile</a>
    </div>
    <div class="chips" style="margin-top:12px">${(profile.skills || []).slice(0, 10).map((s) => `<span class="chip skill">${esc(s)}</span>`).join('') || '<span class="muted small">No skills added</span>'}</div>
    <div class="muted small" style="margin-top:10px">${eduTop ? '🎓 ' + esc(eduTop.degree || eduTop.level) + ', ' + esc(eduTop.institution) : '🎓 No education added'} · 💼 ${(profile.experience || []).length} experience entr${(profile.experience || []).length === 1 ? 'y' : 'ies'} · Profile ${strength.percent}% complete</div>`;

  if (missing.length) $('#warn').innerHTML = `<div class="notice warn">To apply you still need to ${missing.join(' and ')}. <a href="/profile.html">Complete your profile</a></div>`;
  $('#cvNow').textContent = profile.hasResume ? `Using your saved CV: ${profile.resumeName}. Upload below only if you want a different one for this job.` : 'You have no saved CV. Please attach one.';
  $('#salary').value = profile.expectedSalary ?? '';
  $('#availability').innerHTML = cfg.availability.map((a) => `<option>${esc(a)}</option>`).join('');
  $('#submitBtn').textContent = fee > 0 ? `Continue to payment (${App.money(fee)})` : 'Submit application';
  if (fee > 0) $('#feeNote').innerHTML = `<div class="notice">An application fee of <b>${App.money(fee)}</b> is charged. Your application reaches the employer once the payment succeeds.</div>`;

  const open = job.status === 'active' && job.vacancies > 0 && dl.text !== 'Expired';
  if (!open) { $('#warn').innerHTML = '<div class="notice bad">This vacancy is not accepting applications.</div>'; $('#submitBtn').disabled = true; }

  $('#cover').addEventListener('input', () => { $('#coverCount').textContent = `${$('#cover').value.length}/2000`; });

  $('#applyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#submitBtn');
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Submitting...';
    try {
      const fd = new FormData();
      fd.append('jobId', jobId);
      fd.append('coverLetter', $('#cover').value);
      fd.append('expectedSalary', $('#salary').value);
      fd.append('availability', $('#availability').value);
      if ($('#cv').files.length) fd.append('cv', $('#cv').files[0]); // an empty file input must NOT be sent
      const { application, fee: due } = await App.api('/applications', { method: 'POST', form: fd });
      if (due > 0) { await App.pay({ purpose: 'application', applicationId: application.id }); return; }
      App.toast('Application submitted!', 'ok');
      setTimeout(() => (location.href = '/dashboard.html?applied=1'), 700);
    } catch (err) {
      if (err.code === 'PROFILE_INCOMPLETE') $('#warn').innerHTML = `<div class="notice bad">${esc(err.message)} <a href="/profile.html">Go to profile</a></div>`;
      else App.toast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = label;
    }
  });
})();
