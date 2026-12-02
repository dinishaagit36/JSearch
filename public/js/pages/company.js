(async () => {
  const me = await App.init();
  const { $, esc } = App;
  const id = new URLSearchParams(location.search).get('id');
  try {
    const { company: c, jobs } = await App.api(`/companies/${id}`);
    document.title = `${c.name} - JSearch`;
    $('#head').innerHTML = `<div class="row" style="gap:20px;align-items:flex-start">
        ${App.logoBox(c.name, c.logoUrl, 'lg')}
        <div class="grow">
          <h1 style="margin-bottom:6px">${esc(c.name)}</h1>
          <div class="chips">${c.industry ? `<span class="chip">${esc(c.industry)}</span>` : ''}${c.size ? `<span class="chip">👥 ${esc(c.size)} employees</span>` : ''}${c.location ? `<span class="chip">📍 ${esc(c.location)}</span>` : ''}</div>
          ${c.website ? `<p style="margin:10px 0 0"><a href="${esc(c.website)}" target="_blank" rel="noopener noreferrer">${esc(c.website)}</a></p>` : ''}
        </div></div>
      ${c.description ? `<h3 style="margin-top:20px">About</h3><p style="white-space:pre-wrap">${esc(c.description)}</p>` : ''}`;
    $('#jobsTitle').textContent = `Open positions (${jobs.length})`;
    $('#jobs').innerHTML = jobs.length ? jobs.map((j) => App.jobCard(j, me)).join('') : '<div class="empty card">No open positions right now.</div>';
    App.bindSave($('#jobs'), me);
  } catch (e) {
    $('#head').innerHTML = `<div class="empty"><div class="big">🏢</div><b>${esc(e.message)}</b><p><a href="/jobs.html">Browse jobs</a></p></div>`;
    $('#jobsTitle').classList.add('hidden');
  }
})();
