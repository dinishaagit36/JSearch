/* The vacancy form, shared by employers (post-job.html) and the admin panel. Needs app.js. */
const JobForm = (() => {
  const { $, esc } = App;
  const opts = (arr, sel) => arr.map((v) => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const SKILL_HINTS = ['JavaScript', 'React', 'Node.js', 'Python', 'MS Excel', 'Communication', 'Teaching', 'Tally', 'Photoshop', 'Customer service', 'Sales', 'Figma'];

  // admin: adds status / featured / review note / employer fields.
  function html(cfg, { admin = false, employers = [] } = {}) {
    return `
      <div class="form-title">📝 Basics</div>
      <div class="grid2">
        <div><label for="jf-title">Job title *</label><input id="jf-title" maxlength="120" required></div>
        <div><label for="jf-company">Company name *</label><input id="jf-company" maxlength="120" required></div>
        <div><label for="jf-location">Location *</label><input id="jf-location" maxlength="120" required></div>
        <div><label for="jf-category">Category *</label><select id="jf-category">${opts(cfg.categories, 'IT & Software')}</select></div>
        <div><label for="jf-type">Job type</label><select id="jf-type">${opts(cfg.jobTypes)}</select></div>
        <div><label for="jf-level">Level</label><select id="jf-level">${opts(cfg.levels)}</select></div>
        <div><label for="jf-vacancies">Number of vacancies *</label><input id="jf-vacancies" type="number" min="1" max="10000" value="1" required></div>
        <div><label for="jf-deadline">Application deadline</label><input id="jf-deadline" type="date"></div>
      </div>
      <div class="form-title">🎯 Who you are looking for</div>
      <div class="grid2">
        <div><label for="jf-education">Minimum education</label><select id="jf-education">${opts(cfg.education)}</select></div>
        <div><label for="jf-experience">Experience (years)</label><input id="jf-experience" type="number" min="0" max="30" value="0"></div>
      </div>
      <label>Required skills</label><div id="jf-skills"></div>
      <div class="form-title">💰 Salary (NPR per month)</div>
      <div class="grid3">
        <div><label for="jf-smin">Minimum</label><input id="jf-smin" type="number" min="0"></div>
        <div><label for="jf-smax">Maximum</label><input id="jf-smax" type="number" min="0"></div>
        <div><label style="margin-top:34px;display:flex;gap:8px;align-items:center;font-weight:500"><input id="jf-neg" type="checkbox"> Negotiable</label></div>
      </div>
      <div class="form-title">📄 Details</div>
      <label for="jf-req">Job requirements *</label><textarea id="jf-req" rows="4" maxlength="3000" required></textarea>
      <label for="jf-desc">About the role (optional)</label><textarea id="jf-desc" rows="4" maxlength="5000"></textarea>
      ${admin ? `
      <div class="form-title">🛡 Admin controls</div>
      <div class="grid2">
        <div><label for="jf-status">Status</label><select id="jf-status">${['active', 'pending_review', 'closed', 'rejected'].map((s) => `<option value="${s}">${App.label(s)}</option>`).join('')}</select></div>
        <div><label style="margin-top:34px;display:flex;gap:8px;align-items:center;font-weight:500"><input id="jf-featured" type="checkbox"> Featured on homepage</label></div>
        ${employers.length ? `<div><label for="jf-employer">Posted on behalf of</label><select id="jf-employer"><option value="">Myself (admin)</option>${employers.map((u) => `<option value="${u.id}">${esc(u.companyName || u.name)}</option>`).join('')}</select></div>` : ''}
        <div><label for="jf-note">Note to employer (shown if rejected)</label><input id="jf-note" maxlength="300"></div>
      </div>` : ''}`;
  }

  // Fills the form from an existing job and returns { read() }.
  function mount(root, cfg, job) {
    const j = job || {};
    const set = (id, v) => { const el = $('#' + id, root); if (el && v !== undefined && v !== null) el.value = v; };
    set('jf-title', j.title); set('jf-company', j.company); set('jf-location', j.location);
    set('jf-category', j.category); set('jf-type', j.type); set('jf-level', j.level);
    set('jf-vacancies', j.vacancies); set('jf-deadline', j.deadline ? String(j.deadline).slice(0, 10) : '');
    set('jf-education', j.education); set('jf-experience', j.experienceYears);
    set('jf-smin', j.salaryMin); set('jf-smax', j.salaryMax);
    set('jf-req', j.requirements); set('jf-desc', j.description);
    set('jf-status', j.status); set('jf-note', j.reviewNote);
    if ($('#jf-neg', root)) $('#jf-neg', root).checked = !!j.salaryNegotiable;
    if ($('#jf-featured', root)) $('#jf-featured', root).checked = !!j.featured;
    const skills = App.chipInput($('#jf-skills', root), { initial: j.skills || [], max: 15, suggestions: SKILL_HINTS, placeholder: 'Add a skill and press Enter' });

    return {
      read() {
        const v = (id) => ($('#' + id, root) ? $('#' + id, root).value : undefined);
        const body = {
          title: v('jf-title'), company: v('jf-company'), location: v('jf-location'), category: v('jf-category'), type: v('jf-type'), level: v('jf-level'),
          vacancies: v('jf-vacancies'), deadline: v('jf-deadline'), education: v('jf-education'), experienceYears: v('jf-experience'),
          skills: skills.get(), salaryMin: v('jf-smin'), salaryMax: v('jf-smax'), salaryNegotiable: $('#jf-neg', root).checked,
          requirements: v('jf-req'), description: v('jf-desc'),
        };
        if ($('#jf-status', root)) {
          body.status = v('jf-status');
          body.featured = $('#jf-featured', root).checked;
          body.reviewNote = v('jf-note');
          if ($('#jf-employer', root) && v('jf-employer')) body.employerId = v('jf-employer');
        }
        return body;
      },
    };
  }

  return { html, mount };
})();
