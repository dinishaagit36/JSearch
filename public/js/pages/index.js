(async () => {
  const me = await App.init();
  const { $, esc } = App;
  const cfg = await App.config();

  $('#cat').insertAdjacentHTML('beforeend', cfg.categories.map((c) => `<option>${esc(c)}</option>`).join(''));
  $('#searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if ($('#q').value.trim()) p.set('q', $('#q').value.trim());
    if ($('#loc').value.trim()) p.set('location', $('#loc').value.trim());
    if ($('#cat').value) p.set('category', $('#cat').value);
    location.href = '/jobs.html' + (p.toString() ? '?' + p : '');
  });

  const skeletons = App.skeleton(3);
  $('#featured').innerHTML = skeletons;
  $('#latest').innerHTML = skeletons;

  const [meta, featured, latest, companies] = await Promise.all([
    App.api('/jobs/meta').catch(() => ({ total: 0, categories: [], locations: [] })),
    App.api('/jobs?featured=1&limit=6').catch(() => ({ jobs: [] })),
    App.api('/jobs?sort=newest&limit=6').catch(() => ({ jobs: [] })),
    App.api('/companies?limit=8').catch(() => ({ companies: [] })),
  ]);

  App.countUp($('#statJobs'), meta.total);
  App.countUp($('#statCompanies'), companies.companies.length);
  App.countUp($('#statCats'), meta.categories.filter((c) => c.count > 0).length);

  $('#quick').innerHTML = meta.locations.length
    ? 'Popular: ' + meta.locations.slice(0, 5).map((l) => `<a href="/jobs.html?location=${encodeURIComponent(l.name)}">${esc(l.name)}</a>`).join('')
    : '';

  $('#cats').innerHTML = meta.categories
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((c) => `<a class="cat-card" href="/jobs.html?category=${encodeURIComponent(c.name)}"><span class="ic">${App.CAT_ICON[c.name] || '✨'}</span><span>${esc(c.name)}<small>${c.count} open job${c.count === 1 ? '' : 's'}</small></span></a>`)
    .join('') || '<p class="muted">No vacancies yet.</p>';

  const show = (host, jobs, emptyText) => {
    host.innerHTML = jobs.length ? jobs.map((j) => App.jobCard(j, me)).join('') : `<div class="empty">${esc(emptyText)}</div>`;
  };
  show($('#featured'), featured.jobs, 'No featured jobs right now.');
  show($('#latest'), latest.jobs, 'No vacancies yet.');
  App.bindSave($('main'), me);

  $('#companies').innerHTML = companies.companies.length
    ? companies.companies.map((c) => `<a class="cat-card" href="/company.html?id=${c.id}">${App.logoBox(c.name, c.logoUrl)}<span>${esc(c.name)}<small>${c.openJobs} open job${c.openJobs === 1 ? '' : 's'}${c.location ? ' · ' + esc(c.location) : ''}</small></span></a>`).join('')
    : '<p class="muted">No companies yet.</p>';
  App.reveal();
})();
