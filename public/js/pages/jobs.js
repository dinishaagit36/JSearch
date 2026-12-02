(async () => {
  const me = await App.init();
  const { $, $$, esc } = App;
  const cfg = await App.config();
  const params = new URLSearchParams(location.search);

  const state = {
    q: params.get('q') || '',
    location: params.get('location') || '',
    category: params.get('category') || '',
    type: params.get('type') || '',
    level: params.get('level') || '',
    experience: params.get('experience') || '',
    minSalary: params.get('minSalary') || '',
    featured: params.get('featured') || '',
    sort: params.get('sort') || 'latest',
    page: Number(params.get('page')) || 1,
  };
  let pages = 1;

  const radios = (name, values, labelFn = (v) => v) =>
    `<label class="opt"><input type="radio" name="${name}" value="" ${!state[name] ? 'checked' : ''}> Any</label>` +
    values.map((v) => `<label class="opt"><input type="radio" name="${name}" value="${esc(v)}" ${state[name] === v ? 'checked' : ''}> ${esc(labelFn(v))}</label>`).join('');

  function renderFilters(meta) {
    const counts = new Map((meta.categories || []).map((c) => [c.name, c.count]));
    $('#filters').innerHTML = `
      <div class="row between"><b>Filters</b><button class="linkbtn" id="reset" type="button">Reset</button></div>
      <h4>Category</h4>
      <select id="f-category"><option value="">All categories</option>${cfg.categories.map((c) => `<option value="${esc(c)}" ${state.category === c ? 'selected' : ''}>${esc(c)} (${counts.get(c) || 0})</option>`).join('')}</select>
      <h4>Job type</h4>${radios('type', cfg.jobTypes)}
      <h4>Level</h4>${radios('level', cfg.levels)}
      <h4>My experience</h4>
      <select id="f-experience"><option value="">Any</option><option value="0" ${state.experience === '0' ? 'selected' : ''}>Fresher (no experience)</option>${[1, 2, 3, 5].map((n) => `<option value="${n}" ${state.experience === String(n) ? 'selected' : ''}>Up to ${n} year${n > 1 ? 's' : ''}</option>`).join('')}</select>
      <h4>Minimum salary</h4>
      <select id="f-salary"><option value="">Any</option>${[20000, 40000, 60000, 80000, 100000].map((n) => `<option value="${n}" ${state.minSalary === String(n) ? 'selected' : ''}>Rs ${n.toLocaleString('en-US')}+</option>`).join('')}</select>
      <h4>Featured</h4><label class="opt"><input type="checkbox" id="f-featured" ${state.featured ? 'checked' : ''}> Featured jobs only</label>`;
  }

  function syncUrl() {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(state)) if (v && !(k === 'page' && v === 1) && !(k === 'sort' && v === 'latest')) p.set(k, v);
    history.replaceState(null, '', '/jobs.html' + (p.toString() ? '?' + p : ''));
  }

  async function load() {
    $('#list').innerHTML = App.skeleton(4);
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(state)) if (v) p.set(k, v);
    p.set('limit', 10);
    syncUrl();
    try {
      const data = await App.api('/jobs?' + p);
      pages = data.pages;
      $('#count').textContent = `${data.total} job${data.total === 1 ? '' : 's'} found`;
      $('#list').innerHTML = data.jobs.length
        ? data.jobs.map((j) => App.jobCard(j, me)).join('')
        : '<div class="empty card"><div class="big">🔎</div><b>No jobs match your filters</b><p>Try removing a filter or searching a different keyword.</p></div>';
      $('#pageInfo').textContent = `Page ${data.page} of ${data.pages}`;
      $('#prev').disabled = state.page <= 1;
      $('#next').disabled = state.page >= pages;
    } catch (e) {
      $('#list').innerHTML = `<div class="empty card">${esc(e.message)}</div>`;
    }
  }

  const change = (key, value) => { state[key] = value; state.page = 1; load(); };

  $('#q').value = state.q;
  $('#loc').value = state.location;
  $('#sort').value = state.sort;
  const meta = await App.api('/jobs/meta').catch(() => ({ categories: [] }));
  renderFilters(meta);

  $('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); state.q = $('#q').value.trim(); state.location = $('#loc').value.trim(); state.page = 1; load(); });
  $('#sort').addEventListener('change', (e) => change('sort', e.target.value));
  $('#filters').addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'f-category') change('category', t.value);
    else if (t.id === 'f-experience') change('experience', t.value);
    else if (t.id === 'f-salary') change('minSalary', t.value);
    else if (t.id === 'f-featured') change('featured', t.checked ? '1' : '');
    else if (t.name === 'type' || t.name === 'level') change(t.name, t.value);
  });
  $('#filters').addEventListener('click', (e) => {
    if (e.target.id !== 'reset') return;
    Object.assign(state, { q: '', location: '', category: '', type: '', level: '', experience: '', minSalary: '', featured: '', sort: 'latest', page: 1 });
    $('#q').value = ''; $('#loc').value = ''; $('#sort').value = 'latest';
    renderFilters(meta);
    load();
  });
  $('#prev').addEventListener('click', () => { state.page--; load(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $('#next').addEventListener('click', () => { state.page++; load(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  App.bindSave($('#list'), me);
  load();
})();
