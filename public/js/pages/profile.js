(async () => {
  const me = await App.requireLogin(['seeker', 'employer']);
  if (!me) return;
  const { $, $$, esc } = App;
  const cfg = await App.config();
  const isSeeker = me.role === 'seeker';
  let user = me;
  let strength = { percent: 0, missing: [] };
  let skills;

  const SKILL_HINTS = ['JavaScript', 'React', 'Node.js', 'Python', 'MS Excel', 'Communication', 'Teaching', 'Tally', 'Photoshop', 'Customer service', 'Sales', 'Figma', 'Accounting', 'Typing'];
  const bust = () => '?t=' + Date.now(); // forces the browser to reload a freshly uploaded picture

  // ---------- left column: picture, strength, documents ----------
  function renderLeft() {
    const pic = isSeeker
      ? App.avatar(user.name, user.hasPhoto ? `/api/files/avatar/${user.id}${bust()}` : '', 'lg')
      : App.logoBox(user.companyName || user.name, user.hasLogo ? `/api/files/logo/${user.id}${bust()}` : '', 'lg');
    const has = isSeeker ? user.hasPhoto : user.hasLogo;
    $('#left').innerHTML = `
      <div class="card center">
        <div style="display:flex;justify-content:center">${pic}</div>
        <h3 style="margin-top:14px;margin-bottom:2px">${esc(isSeeker ? user.name : user.companyName || user.name)}</h3>
        <div class="muted small">${esc(isSeeker ? user.headline || 'Add a headline' : user.industry || 'Add your industry')}</div>
        <div class="row" style="justify-content:center;margin-top:14px">
          <label class="btn ghost sm" style="margin:0;cursor:pointer">${has ? 'Change' : 'Upload'} ${isSeeker ? 'photo' : 'logo'}<input type="file" id="pic" accept=".jpg,.jpeg,.png" class="hidden"></label>
          ${has ? '<button class="btn ghost sm" id="rmPic" type="button">Remove</button>' : ''}
        </div>
      </div>
      <div class="card">
        <div class="row between"><b>${isSeeker ? 'Profile strength' : 'Company profile'}</b><b style="color:var(--brand)">${strength.percent}%</b></div>
        <div class="meter" style="margin-top:8px"><i id="bar"></i></div>
        ${strength.missing.length ? `<ul class="todo">${strength.missing.map((m) => `<li>${esc(m.label)}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:10px 0 0">Your profile is complete. 🎉</p>'}
      </div>
      ${isSeeker ? `<div class="card">
        <b>CV / Resume</b>
        <p class="muted small" style="margin:6px 0 10px">${user.hasResume ? `Current file: <a href="/api/files/resume/${user.id}">${esc(user.resumeName || 'resume')}</a>` : 'No CV uploaded yet. Employers will expect one.'}</p>
        <label class="btn ghost sm block" style="margin:0;cursor:pointer">${user.hasResume ? 'Replace CV' : 'Upload CV'} (PDF / DOC / DOCX, max 5 MB)<input type="file" id="cv" accept=".pdf,.doc,.docx" class="hidden"></label>
      </div>` : ''}`;
    requestAnimationFrame(() => { const b = $('#bar'); if (b) b.style.width = strength.percent + '%'; });
  }

  function accept(res) { user = res.user; strength = res.strength; renderLeft(); App.getMe().then((m) => { if (m) Object.assign(m, user); }); }

  $('#left').addEventListener('change', async (e) => {
    const input = e.target;
    if (!['pic', 'cv'].includes(input.id) || !input.files.length) return;
    const fd = new FormData();
    fd.append(input.id === 'cv' ? 'cv' : isSeeker ? 'photo' : 'logo', input.files[0]);
    const path = input.id === 'cv' ? '/profile/resume' : isSeeker ? '/profile/photo' : '/profile/logo';
    try { accept(await App.api(path, { method: 'POST', form: fd })); App.toast('Saved', 'ok'); } catch (err) { App.toast(err.message, 'error'); }
  });
  $('#left').addEventListener('click', async (e) => {
    if (e.target.id !== 'rmPic') return;
    try { accept(await App.api(isSeeker ? '/profile/photo' : '/profile/logo', { method: 'DELETE' })); } catch (err) { App.toast(err.message, 'error'); }
  });

  // ---------- repeatable rows ----------
  const eduRow = (e = {}) => `<div class="repeat" data-edu>
    <button type="button" class="iconbtn x" data-remove aria-label="Remove education">✕</button>
    <div class="grid2">
      <div><label>Level *</label><select data-f="level">${cfg.education.filter((x) => x !== 'Any').map((l) => `<option ${l === (e.level || 'Bachelor') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div><label>Degree / field of study</label><input data-f="degree" maxlength="100" value="${esc(e.degree)}" placeholder="e.g. BSc CSIT"></div>
      <div><label>Institution *</label><input data-f="institution" maxlength="120" value="${esc(e.institution)}"></div>
      <div class="grid2" style="gap:0 12px"><div><label>Year</label><input data-f="year" type="number" min="1950" max="2100" value="${e.year ?? ''}"></div><div><label>Grade / GPA</label><input data-f="grade" maxlength="30" value="${esc(e.grade)}"></div></div>
    </div></div>`;

  const expRow = (e = {}) => `<div class="repeat" data-exp>
    <button type="button" class="iconbtn x" data-remove aria-label="Remove experience">✕</button>
    <div class="grid2">
      <div><label>Job title *</label><input data-f="title" maxlength="100" value="${esc(e.title)}"></div>
      <div><label>Company *</label><input data-f="company" maxlength="120" value="${esc(e.company)}"></div>
      <div><label>From *</label><input data-f="from" type="month" value="${e.from ? String(e.from).slice(0, 7) : ''}"></div>
      <div><label>To</label><input data-f="to" type="month" value="${e.to ? String(e.to).slice(0, 7) : ''}" ${e.current ? 'disabled' : ''}></div>
    </div>
    <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input data-f="current" type="checkbox" ${e.current ? 'checked' : ''}> I currently work here</label>
    <label>What did you do?</label><textarea data-f="description" maxlength="600" rows="2">${esc(e.description)}</textarea></div>`;

  const read = (row) => Object.fromEntries($$('[data-f]', row).map((el) => [el.dataset.f, el.type === 'checkbox' ? el.checked : el.value.trim()]));

  // ---------- main form ----------
  function seekerForm() {
    return `
      <div class="form-title">👤 Basic details</div>
      <div class="grid2">
        <div><label for="name">Full name *</label><input id="name" maxlength="100" value="${esc(user.name)}" required></div>
        <div><label for="phone">Phone *</label><input id="phone" type="tel" value="${esc(user.phone)}" required></div>
        <div><label for="address">Address</label><input id="address" maxlength="200" value="${esc(user.address)}"></div>
        <div><label for="gender">Gender</label><select id="gender">${['', 'Male', 'Female', 'Other'].map((g) => `<option value="${g}" ${user.gender === g ? 'selected' : ''}>${g || 'Prefer not to say'}</option>`).join('')}</select></div>
        <div><label for="dob">Date of birth</label><input id="dob" type="date" value="${user.dob ? String(user.dob).slice(0, 10) : ''}"></div>
        <div><label for="preferredLocation">Preferred work location</label><input id="preferredLocation" maxlength="120" value="${esc(user.preferredLocation)}"></div>
        <div><label for="expectedSalary">Expected monthly salary (NPR)</label><input id="expectedSalary" type="number" min="0" value="${user.expectedSalary ?? ''}"></div>
      </div>
      <label for="headline">Professional headline</label>
      <input id="headline" maxlength="120" value="${esc(user.headline)}" placeholder="e.g. Frontend Developer | React & Node.js">
      <label for="summary">About me</label>
      <textarea id="summary" maxlength="1500" rows="4" placeholder="A few sentences about your strengths and goals.">${esc(user.summary)}</textarea>
      <div class="form-title">🛠 Skills</div>
      <div id="skills"></div><div class="hint">Press Enter after each skill. Employers search by skill, so add at least 3.</div>
      <div class="form-title">🎓 Education</div>
      <div id="eduList">${(user.education || []).map(eduRow).join('')}</div>
      <button class="btn ghost sm" id="addEdu" type="button">+ Add education</button>
      <div class="form-title">💼 Work experience</div>
      <div id="expList">${(user.experience || []).map(expRow).join('')}</div>
      <button class="btn ghost sm" id="addExp" type="button">+ Add experience</button>
      <div class="form-title">🔗 Links</div>
      <div class="grid3">
        <div><label for="linkedin">LinkedIn</label><input id="linkedin" value="${esc(user.links && user.links.linkedin)}" placeholder="https://"></div>
        <div><label for="github">GitHub</label><input id="github" value="${esc(user.links && user.links.github)}" placeholder="https://"></div>
        <div><label for="portfolio">Portfolio</label><input id="portfolio" value="${esc(user.links && user.links.portfolio)}" placeholder="https://"></div>
      </div>`;
  }

  function employerForm() {
    return `
      <div class="form-title">🏢 Company details</div>
      <div class="grid2">
        <div><label for="companyName">Company name *</label><input id="companyName" maxlength="120" value="${esc(user.companyName)}" required></div>
        <div><label for="companyLocation">Location</label><input id="companyLocation" maxlength="120" value="${esc(user.companyLocation)}"></div>
        <div><label for="industry">Industry</label><select id="industry"><option value="">Choose...</option>${cfg.categories.map((c) => `<option ${user.industry === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        <div><label for="companySize">Company size</label><select id="companySize"><option value="">Choose...</option>${cfg.companySizes.map((c) => `<option ${user.companySize === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        <div><label for="website">Website</label><input id="website" value="${esc(user.website)}" placeholder="https://"></div>
      </div>
      <label for="companyDescription">About the company</label>
      <textarea id="companyDescription" maxlength="2000" rows="5">${esc(user.companyDescription)}</textarea>
      <div class="form-title">👤 Contact person</div>
      <div class="grid2">
        <div><label for="name">Name *</label><input id="name" maxlength="100" value="${esc(user.name)}" required></div>
        <div><label for="phone">Phone *</label><input id="phone" type="tel" value="${esc(user.phone)}" required></div>
      </div>`;
  }

  $('#formBody').innerHTML = isSeeker ? seekerForm() : employerForm();
  if (isSeeker) skills = App.chipInput($('#skills'), { initial: user.skills || [], max: 30, suggestions: SKILL_HINTS, placeholder: 'Add a skill, e.g. React' });

  $('#form').addEventListener('click', (e) => {
    if (e.target.id === 'addEdu') $('#eduList').insertAdjacentHTML('beforeend', eduRow());
    else if (e.target.id === 'addExp') $('#expList').insertAdjacentHTML('beforeend', expRow());
    else if (e.target.closest('[data-remove]')) e.target.closest('.repeat').remove();
  });
  $('#form').addEventListener('change', (e) => {
    if (e.target.dataset.f === 'current') { const to = $('[data-f=to]', e.target.closest('.repeat')); to.disabled = e.target.checked; if (e.target.checked) to.value = ''; }
  });

  $('#form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = (id) => $('#' + id).value;
    const body = { name: v('name'), phone: v('phone') };
    if (isSeeker) {
      Object.assign(body, {
        address: v('address'), gender: v('gender'), dob: v('dob'), preferredLocation: v('preferredLocation'), expectedSalary: v('expectedSalary'),
        headline: v('headline'), summary: v('summary'), skills: skills.get(),
        education: $$('[data-edu]').map(read),
        experience: $$('[data-exp]').map(read).map((x) => ({ ...x, to: x.current ? '' : x.to })),
        links: { linkedin: v('linkedin'), github: v('github'), portfolio: v('portfolio') },
      });
    } else {
      for (const k of ['companyName', 'companyLocation', 'industry', 'companySize', 'website', 'companyDescription']) body[k] = v(k);
    }
    const btn = $('#saveBtn');
    btn.disabled = true;
    try {
      accept(await App.api('/profile', { method: 'PUT', json: body }));
      App.toast('Profile saved', 'ok');
    } catch (err) { App.toast(err.message, 'error'); }
    btn.disabled = false;
  });

  // ---------- password ----------
  if (cfg.demoMode) $('#pwCard').classList.add('hidden');
  $('#pwForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await App.api('/auth/me/password', { method: 'POST', json: { currentPassword: $('#curPw').value, newPassword: $('#newPw').value } });
      e.target.reset();
      App.toast('Password updated', 'ok');
    } catch (err) { App.toast(err.message, 'error'); }
  });

  if (new URLSearchParams(location.search).get('welcome')) {
    $('#welcome').classList.remove('hidden');
    $('#welcome').innerHTML = isSeeker
      ? '<b>Welcome to JSearch!</b> Add your skills, education and a CV so you can apply to jobs in one click.'
      : '<b>Welcome!</b> Complete your company profile so job seekers can learn about you, then post your first vacancy.';
  }

  const first = await App.api('/profile');
  accept(first);
})();
