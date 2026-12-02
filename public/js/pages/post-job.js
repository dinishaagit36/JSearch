(async () => {
  const me = await App.requireLogin(['employer']);
  if (!me) return;
  const { $, esc } = App;
  const cfg = await App.config();
  const editId = new URLSearchParams(location.search).get('id');
  const fee = cfg.fees.jobPosting;
  let job = null;

  if (editId) {
    try {
      job = (await App.api(`/jobs/${editId}`)).job;
      $('#pageTitle').textContent = 'Edit vacancy';
      $('#submitBtn').textContent = 'Save changes';
      if (job.status === 'rejected') $('#note').innerHTML = `<div class="notice bad"><b>Rejected by admin.</b> ${esc(job.reviewNote || 'No reason given.')} Fix the issues and save to send it for review again.</div>`;
    } catch (e) {
      $('#formBody').innerHTML = `<div class="empty"><b>${esc(e.message)}</b><p><a href="/dashboard.html">Back to dashboard</a></p></div>`;
      return;
    }
  } else {
    $('#note').innerHTML = `<div class="notice">${fee > 0 ? `A posting fee of <b>${App.money(fee)}</b> is required. ` : ''}After submitting, an admin reviews your vacancy and publishes it.</div>`;
  }

  $('#formBody').innerHTML = JobForm.html(cfg);
  const form = JobForm.mount($('#formBody'), cfg, job || { company: me.companyName, location: me.companyLocation });
  if (!job && fee > 0) $('#submitBtn').textContent = `Submit & pay ${App.money(fee)}`;

  $('#jobForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#submitBtn');
    btn.disabled = true;
    try {
      if (job) {
        await App.api(`/jobs/${job.id}`, { method: 'PUT', json: form.read() });
        App.toast('Vacancy updated', 'ok');
        setTimeout(() => (location.href = '/dashboard.html'), 700);
      } else {
        const { job: created, fee: due } = await App.api('/jobs', { method: 'POST', json: form.read() });
        if (due > 0) { await App.pay({ purpose: 'job_posting', jobId: created.id }); return; }
        App.toast('Submitted for review', 'ok');
        setTimeout(() => (location.href = '/dashboard.html'), 700);
      }
    } catch (err) {
      App.toast(err.message, 'error');
      btn.disabled = false;
    }
  });
})();
