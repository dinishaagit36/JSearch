(async () => {
  const me = await App.init();
  const { $, esc } = App;
  const id = new URLSearchParams(location.search).get('id');
  let job;

  const fact = (icon, k, v) => `<div class="stat" style="box-shadow:none;padding:12px 14px"><span>${icon} ${esc(k)}</span><b style="font-size:1rem;margin-top:2px">${esc(v)}</b></div>`;

  function render(data) {
    job = data.job;
    const dl = App.deadlineText(job.deadline);
    const expired = dl.text === 'Expired';
    const open = job.status === 'active' && job.vacancies > 0 && !expired;
    const canApply = open && (!me || me.role === 'seeker');
    document.title = `${job.title} at ${job.company} - JSearch`;

    const banner = job.status !== 'active' ? `<div class="notice warn">This vacancy is <b>${esc(App.label(job.status))}</b> and not visible to the public.${job.reviewNote ? ' Reviewer note: ' + esc(job.reviewNote) : ''}</div>` : '';
    $('#head').innerHTML = `${banner}
      <div class="row" style="gap:16px;align-items:flex-start">
        ${App.logoBox(job.company, job.logoUrl, 'lg')}
        <div class="grow">
          <h1 style="margin-bottom:4px">${esc(job.title)}</h1>
          <div><a href="/company.html?id=${job.employerId}"><b>${esc(job.company)}</b></a> <span class="muted">· 📍 ${esc(job.location)}</span></div>
          <div class="chips" style="margin-top:10px"><span class="chip type">${esc(job.type)}</span><span class="chip">${esc(job.level)}</span><span class="chip">${esc(job.category)}</span>${job.featured ? '<span class="chip warn">Featured</span>' : ''}</div>
        </div>
      </div>
      <div class="stats" style="margin:20px 0 0">
        ${fact('💰', 'Salary', App.salaryText(job))}
        ${fact('🧑‍💼', 'Experience', job.experienceYears ? `${job.experienceYears}+ years` : 'Fresher welcome')}
        ${fact('🎓', 'Education', job.education === 'Any' ? 'Any' : job.education + ' or above')}
        ${fact('👥', 'Vacancies', String(job.vacancies))}
        ${fact('⏳', 'Deadline', job.deadline ? `${App.fmtDate(job.deadline)} (${dl.text})` : 'Open until filled')}
        ${fact('👁️', 'Views', String(job.views))}
      </div>`;

    $('#body').innerHTML = `
      <h3>Required skills</h3>
      <div class="chips" style="margin-bottom:18px">${job.skills.length ? job.skills.map((s) => `<span class="chip skill">${esc(s)}</span>`).join('') : '<span class="muted">Not specified</span>'}</div>
      <h3>Requirements</h3><p style="white-space:pre-wrap">${esc(job.requirements)}</p>
      ${job.description ? `<h3>About the role</h3><p style="white-space:pre-wrap">${esc(job.description)}</p>` : ''}`;

    $('#apply').innerHTML = `
      ${canApply ? `<a class="btn accent block" href="/apply.html?job=${job.id}">Apply for this job</a>` : open ? '' : `<div class="notice warn" style="margin:0">${expired ? 'The deadline for this job has passed.' : job.vacancies < 1 ? 'No vacancies left.' : 'Applications are closed.'}</div>`}
      ${!me || me.role === 'seeker' ? `<button class="btn ghost block" style="margin-top:10px" data-save="${job.id}" type="button">${job.saved ? '♥ Saved' : '♡ Save job'}</button>` : ''}
      ${me && me.role !== 'seeker' && open ? `<p class="muted small" style="margin:10px 0 0">Log in as a job seeker to apply.</p>` : ''}
      <button class="btn ghost block" style="margin-top:10px" id="copy" type="button">🔗 Copy link</button>
      <p class="muted small" style="margin:12px 0 0">Posted ${esc(App.timeAgo(job.publishedAt || job.createdAt))}</p>`;

    $('#related').innerHTML = data.related.length
      ? `<h3>Similar jobs</h3>` + data.related.map((r) => `<a href="/job.html?id=${r.id}" style="display:block;color:inherit;padding:10px 0;border-top:1px solid var(--line)"><b>${esc(r.title)}</b><div class="muted small">${esc(r.company)} · ${esc(r.location)}</div></a>`).join('')
      : '';
    $('#related').classList.toggle('hidden', !data.related.length);
  }

  function commentHtml(c, isReply) {
    return `<div class="comment" data-cid="${c.id}">
      <b>${esc(c.user.name)}</b> <span class="muted small">· ${App.timeAgo(c.createdAt)}</span>
      <div style="white-space:pre-wrap">${esc(c.text)}</div>
      <div class="tools">${!isReply && me ? '<button class="linkbtn" data-reply type="button">Reply</button>' : ''}${c.canDelete ? '<button class="linkbtn" data-delete type="button" style="color:var(--red)">Delete</button>' : ''}</div>
      ${c.replies && c.replies.length ? `<div class="replies">${c.replies.map((r) => commentHtml(r, true)).join('')}</div>` : ''}</div>`;
  }
  async function loadComments() {
    const { comments } = await App.api(`/jobs/${id}/comments`);
    $('#commentList').innerHTML = comments.length ? comments.map((c) => commentHtml(c, false)).join('') : '<p class="muted">No questions yet. Be the first to ask.</p>';
  }

  try {
    render(await App.api(`/jobs/${id}`));
  } catch (e) {
    $('#head').innerHTML = `<div class="empty"><div class="big">😕</div><b>${esc(e.message)}</b><p><a href="/jobs.html">Back to all jobs</a></p></div>`;
    $('#side').classList.add('hidden');
    $('#qa').classList.add('hidden');
    return;
  }
  loadComments();
  if (!me) $('#commentForm').innerHTML = `<p class="muted">Please <a href="/login.html?next=${encodeURIComponent(location.pathname + location.search)}">log in</a> to ask a question.</p>`;

  App.bindSave($('#apply'), me);
  $('#apply').addEventListener('click', (e) => {
    const b = e.target.closest('[data-save]');
    if (b) setTimeout(() => { b.textContent = b.classList.contains('on') ? '♥ Saved' : '♡ Save job'; }, 0);
    if (e.target.id === 'copy') navigator.clipboard.writeText(location.href).then(() => App.toast('Link copied', 'ok'), () => App.toast('Could not copy', 'error'));
  });

  $('#commentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await App.api(`/jobs/${id}/comments`, { method: 'POST', json: { text: $('#commentText').value } });
      $('#commentText').value = '';
      loadComments();
    } catch (err) { App.toast(err.message, 'error'); }
  });
  $('#commentList').addEventListener('click', async (e) => {
    const box = e.target.closest('[data-cid]');
    if (!box) return;
    try {
      if (e.target.matches('[data-delete]')) {
        if (!confirm('Delete this comment?')) return;
        await App.api(`/jobs/${id}/comments/${box.dataset.cid}`, { method: 'DELETE' });
        loadComments();
      } else if (e.target.matches('[data-reply]')) {
        const text = prompt('Your reply:');
        if (!text || !text.trim()) return;
        await App.api(`/jobs/${id}/comments`, { method: 'POST', json: { text, parent: box.dataset.cid } });
        loadComments();
      }
    } catch (err) { App.toast(err.message, 'error'); }
  });
})();
