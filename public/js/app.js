/* Shared helpers and components for every page. Loaded before the page's own script. */
const App = (() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // Escape anything that came from a user before putting it into innerHTML.
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
  const fmtMonth = (d) => (d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short' }) : '');
  const money = (n) => 'Rs ' + Number(n || 0).toLocaleString('en-US');
  const label = (s) => String(s || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  const badge = (s) => `<span class="badge ${esc(s)}">${esc(label(s))}</span>`;
  const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

  function timeAgo(d) {
    if (!d) return '';
    const m = Math.floor((Date.now() - new Date(d)) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} hr ago`;
    const days = Math.floor(h / 24);
    return days < 30 ? `${days} day${days === 1 ? '' : 's'} ago` : fmtDate(d);
  }

  function deadlineText(d) {
    if (!d) return { text: 'No deadline', urgent: false };
    const days = Math.ceil((new Date(d) - Date.now()) / 86400000);
    if (days < 0) return { text: 'Expired', urgent: true };
    if (days === 0) return { text: 'Last day today', urgent: true };
    return { text: `${days} day${days === 1 ? '' : 's'} left`, urgent: days <= 5 };
  }

  function salaryText(j) {
    const k = (n) => Number(n).toLocaleString('en-US');
    let t = '';
    if (j.salaryMin && j.salaryMax) t = `Rs ${k(j.salaryMin)} - ${k(j.salaryMax)}`;
    else if (j.salaryMin) t = `From Rs ${k(j.salaryMin)}`;
    else if (j.salaryMax) t = `Up to Rs ${k(j.salaryMax)}`;
    if (j.salaryNegotiable) t = t ? t + ' (negotiable)' : 'Negotiable';
    return t || 'Not disclosed';
  }

  const CAT_ICON = {
    'IT & Software': '💻', 'Banking & Finance': '🏦', 'Accounting & Audit': '🧮', 'Teaching & Education': '🎓', Healthcare: '🩺',
    'Engineering & Construction': '🏗️', 'Sales & Marketing': '📣', 'Design & Creative': '🎨', 'Hospitality & Tourism': '🏔️', Legal: '⚖️',
    'Admin & HR': '🗂️', 'Customer Service': '🎧', 'NGO & Development': '🌱', Other: '✨',
  };

  // ---------- network ----------
  async function api(path, { method = 'GET', json, form } = {}) {
    const opts = { method, credentials: 'same-origin', headers: {} };
    if (json !== undefined) {
      opts.body = JSON.stringify(json);
      opts.headers['Content-Type'] = 'application/json';
    } else if (form) opts.body = form;
    const res = await fetch('/api' + path, opts);
    let data = null;
    try { data = await res.json(); } catch (_) { /* no body */ }
    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = data && data.code;
      throw err;
    }
    return data;
  }

  let cfgPromise;
  const config = () => (cfgPromise ||= api('/config').catch(() => ({ fees: { application: 0, jobPosting: 0 }, categories: [], jobTypes: [], levels: [], education: [], companySizes: [], availability: [] })));

  let me;
  async function getMe() {
    if (me !== undefined) return me;
    try { me = (await api('/auth/me')).user; } catch (_) { me = null; }
    return me;
  }

  // ---------- UI bits ----------
  function toast(message, type = '') {
    let box = $('#toasts');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toasts';
      box.setAttribute('role', 'status');
      document.body.appendChild(box);
    }
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = message;
    box.appendChild(t);
    setTimeout(() => t.remove(), 4500);
  }

  function modal(html) {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><button class="iconbtn close" type="button" aria-label="Close">✕</button>${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    $('.close', overlay).addEventListener('click', close);
    document.addEventListener('keydown', function onKey(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); }
    });
    return { el: $('.modal', overlay), close };
  }

  const avatar = (name, src, cls = '') => `<span class="avatar ${cls}">${src ? `<img src="${esc(src)}" alt="">` : esc(initials(name))}</span>`;
  const logoBox = (name, src, cls = '') => `<span class="logo-box ${cls}">${src ? `<img src="${esc(src)}" alt="">` : esc(initials(name))}</span>`;
  const skeleton = (n = 3) => Array.from({ length: n }, () => '<div class="skel"></div>').join('');

  function jobCard(j, user) {
    const dl = deadlineText(j.deadline);
    const showSave = !user || user.role === 'seeker';
    const canApply = !user || user.role === 'seeker';
    return `
      <article class="job-card ${j.featured ? 'featured' : ''}" data-id="${j.id}">
        ${j.featured ? '<span class="ribbon">Featured</span>' : ''}
        <div class="job-top">
          ${logoBox(j.company, j.logoUrl)}
          <div class="grow">
            <h3><a href="/job.html?id=${j.id}">${esc(j.title)}</a></h3>
            <div class="muted small">${esc(j.company)}</div>
          </div>
        </div>
        <div class="chips"><span class="chip type">${esc(j.type)}</span><span class="chip">${esc(j.level)}</span>${j.experienceYears ? `<span class="chip">${j.experienceYears}+ yrs</span>` : '<span class="chip">Fresher OK</span>'}</div>
        <div class="job-meta"><span>📍 ${esc(j.location)}</span><span>💰 ${esc(salaryText(j))}</span></div>
        ${j.skills && j.skills.length ? `<div class="chips">${j.skills.slice(0, 4).map((s) => `<span class="chip skill">${esc(s)}</span>`).join('')}${j.skills.length > 4 ? `<span class="chip">+${j.skills.length - 4}</span>` : ''}</div>` : ''}
        <div class="job-foot">
          <span>${esc(timeAgo(j.publishedAt || j.createdAt))} · <span ${dl.urgent ? 'style="color:var(--coral);font-weight:700"' : ''}>⏳ ${esc(dl.text)}</span></span>
          <span class="row" style="gap:6px">
            ${showSave ? `<button class="iconbtn ${j.saved ? 'on' : ''}" data-save="${j.id}" type="button" title="Save job" aria-label="Save job">${j.saved ? '♥' : '♡'}</button>` : ''}
            ${canApply ? `<a class="btn sm accent" href="/apply.html?job=${j.id}">Apply</a>` : `<a class="btn sm ghost" href="/job.html?id=${j.id}">View</a>`}
          </span>
        </div>
      </article>`;
  }

  // Heart button on job cards / job page (event delegation, so it also works after re-rendering).
  function bindSave(root, user) {
    root.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-save]');
      if (!btn) return;
      if (!user) { location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search); return; }
      if (user.role !== 'seeker') return toast('Only job seekers can save jobs', 'error');
      try {
        const { saved } = await api(`/jobs/${btn.dataset.save}/save`, { method: 'POST' });
        btn.classList.toggle('on', saved);
        btn.textContent = saved ? '♥' : '♡';
        toast(saved ? 'Job saved' : 'Removed from saved jobs', 'ok');
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // Tag input: Enter or comma adds a chip, Backspace removes the last one.
  function chipInput(host, { initial = [], max = 15, suggestions = [], placeholder = 'Type and press Enter' } = {}) {
    let items = [];
    host.innerHTML = '<div class="chip-input"></div><div class="suggest"></div>';
    const box = $('.chip-input', host);
    const sug = $('.suggest', host);
    const input = document.createElement('input');
    input.placeholder = placeholder;
    input.setAttribute('aria-label', placeholder);

    function render() {
      box.innerHTML = items.map((s, i) => `<span class="chip skill">${esc(s)}<button type="button" data-i="${i}" aria-label="Remove ${esc(s)}">×</button></span>`).join('');
      box.appendChild(input);
      sug.innerHTML = suggestions.filter((s) => !items.some((x) => x.toLowerCase() === s.toLowerCase())).slice(0, 8).map((s) => `<button type="button" data-s="${esc(s)}">+ ${esc(s)}</button>`).join('');
    }
    function add(v) {
      v = String(v).trim().slice(0, 40);
      if (!v || items.length >= max || items.some((x) => x.toLowerCase() === v.toLowerCase())) return;
      items.push(v);
      render();
    }
    box.addEventListener('click', (e) => {
      if (e.target.dataset.i !== undefined) { items.splice(Number(e.target.dataset.i), 1); render(); }
      input.focus();
    });
    sug.addEventListener('click', (e) => { if (e.target.dataset.s) { add(e.target.dataset.s); input.focus(); } });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(input.value); input.value = ''; input.focus(); }
      else if (e.key === 'Backspace' && !input.value && items.length) { items.pop(); render(); input.focus(); }
    });
    input.addEventListener('blur', () => { if (input.value.trim()) { add(input.value); input.value = ''; } });
    items = [...initial];
    render();
    return {
      get() { if (input.value.trim()) { add(input.value); input.value = ''; } return [...items]; },
      set(arr) { items = [...arr]; render(); },
    };
  }

  // ---------- layout: nav + footer ----------
  function renderNav(user) {
    const nav = $('#nav');
    if (!nav) return;
    const path = location.pathname;
    const on = (p) => (path === p ? 'on' : '');
    const links = [`<a class="${on('/jobs.html')}" href="/jobs.html">Find jobs</a>`];
    if (!user || user.role === 'employer') links.push(`<a class="${on('/post-job.html')}" href="${user ? '/post-job.html' : '/login.html?mode=register&role=employer'}">Post a job</a>`);
    if (user && user.role !== 'admin') links.push(`<a class="${on('/dashboard.html')}" href="/dashboard.html">Dashboard</a>`);
    if (user && user.role === 'admin') links.push(`<a class="${on('/admin.html')}" href="/admin.html">Admin panel</a>`);

    let right;
    if (user) {
      const src = user.role === 'seeker' && user.hasPhoto ? `/api/files/avatar/${user.id}` : user.role === 'employer' && user.hasLogo ? `/api/files/logo/${user.id}` : '';
      right = `<div class="menu"><button class="menu-btn" type="button" aria-haspopup="true">${avatar(user.name, src)}<span>${esc(user.name.split(' ')[0])}</span> ▾</button>
        <div class="menu-pop"><div class="who"><b>${esc(user.name)}</b><div class="muted small">${esc(user.email)} · ${esc(user.role)}</div></div>
        ${user.role === 'admin' ? '<a href="/admin.html">Admin panel</a>' : '<a href="/dashboard.html">Dashboard</a><a href="/profile.html">My profile</a>'}
        <button id="logoutBtn" type="button">Log out</button></div></div>`;
    } else {
      right = '<a class="btn sm ghost" href="/login.html">Log in</a><a class="btn sm" href="/login.html?mode=register">Sign up</a>';
    }
    nav.className = 'nav';
    nav.innerHTML = `<div class="wrap"><a class="brand" href="/"><img src="/img/logo-mark.svg" alt=""><span>J<b>Search</b></span></a>
      <button class="burger" type="button" aria-label="Menu">☰</button>
      <div class="nav-links">${links.join('')}${right}</div></div>`;

    $('.burger', nav).addEventListener('click', () => nav.classList.toggle('open'));
    const menu = $('.menu', nav);
    if (menu) {
      $('.menu-btn', menu).addEventListener('click', (e) => { e.stopPropagation(); menu.classList.toggle('open'); });
      document.addEventListener('click', () => menu.classList.remove('open'));
    }
    const out = $('#logoutBtn', nav);
    if (out) out.addEventListener('click', async () => { await api('/auth/logout', { method: 'POST' }); location.href = '/'; });
  }

  function renderFooter() {
    const f = $('#footer');
    if (!f) return;
    f.className = 'footer';
    f.innerHTML = `<div class="wrap"><div class="cols">
      <div><a class="brand" href="/" style="color:#fff"><img src="/img/logo-mark.svg" alt=""><span>J<b style="color:#8ea0ff">Search</b></span></a><p style="margin-top:12px;max-width:26em">Find your next job or your next hire. Simple, fast and made in Pokhara.</p></div>
      <div><h4>Job seekers</h4><a href="/jobs.html">Browse jobs</a><a href="/login.html?mode=register">Create profile</a><a href="/dashboard.html">My applications</a></div>
      <div><h4>Employers</h4><a href="/login.html?mode=register&role=employer">Post a vacancy</a><a href="/dashboard.html">Manage applicants</a></div>
      <div><h4>Contact</h4><a href="tel:0615267713">061-5267713</a><a href="mailto:admin@jsearch.local">hello@jsearch.local</a></div>
</div><div class="copy">&copy; 2025 JSearch. All rights reserved by <b>Dinisha Gnyawali</b>.<br>
<div class="tools">A personal project (full-stack web application)<br> Built with Node.js | Express | MongoDB Atlas | Mongoose | JavaScript | HTML | CSS | JWT | bcrypt | Multer | Postman | GitHub Actions</div></div></div>`;  }

  // Scroll-reveal + animated counters.
  function reveal(root = document) {
    const els = $$('.reveal:not(.in)', root);
    if (!('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('in'));
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.08 });
    els.forEach((e) => io.observe(e));
  }
  function countUp(el, to, ms = 900) {
    const start = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - start) / ms);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString('en-US');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Call at the top of every page: renders nav + footer and returns the current user (or null).
  async function init() {
    const user = await getMe();
    renderNav(user);
    renderFooter();
    reveal();
    return user;
  }

  // Redirect to login unless the user has one of the allowed roles.
  async function requireLogin(roles) {
    const user = await init();
    if (!user) {
      location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
      return null;
    }
    if (roles && !roles.includes(user.role)) {
      toast('You do not have access to that page', 'error');
      setTimeout(() => (location.href = '/'), 900);
      return null;
    }
    return user;
  }

  // Start a payment: either the fake page (dev/demo) or a signed form POST to eSewa.
  async function pay(payload) {
    const r = await api('/payments/initiate', { method: 'POST', json: payload });
    if (r.mode === 'mock') { location.href = r.redirect; return; }
    const f = document.createElement('form');
    f.method = 'POST';
    f.action = r.url;
    for (const [k, v] of Object.entries(r.fields)) {
      const i = document.createElement('input');
      i.type = 'hidden';
      i.name = k;
      i.value = v;
      f.appendChild(i);
    }
    document.body.appendChild(f);
    f.submit();
  }

  return {
    $, $$, esc, fmtDate, fmtMonth, money, label, badge, initials, timeAgo, deadlineText, salaryText, CAT_ICON,
    api, config, getMe, toast, modal, avatar, logoBox, skeleton, jobCard, bindSave, chipInput, reveal, countUp, init, requireLogin, pay,
  };
})();
