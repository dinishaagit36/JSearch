(async () => {
  const user = await App.init();
  const { $ } = App;
  const params = new URLSearchParams(location.search);
  const cfg = await App.config();

  // Only follow same-site relative paths in ?next=
  function destination(u) {
    const next = params.get('next');
    if (next && next.startsWith('/') && !next.startsWith('//')) return next;
    return u.role === 'admin' ? '/admin.html' : '/dashboard.html';
  }
  if (user) { location.href = destination(user); return; }

  function show(mode) {
    $('#loginForm').classList.toggle('hidden', mode !== 'login');
    $('#registerForm').classList.toggle('hidden', mode !== 'register');
    $('#tabLogin').classList.toggle('on', mode === 'login');
    $('#tabRegister').classList.toggle('on', mode === 'register');
  }
  const setRole = (role) => {
    $('#rrole').value = role;
    $('#companyFields').classList.toggle('hidden', role !== 'employer');
    $('#rcompany').required = role === 'employer';
  };
  $('#tabLogin').addEventListener('click', () => show('login'));
  $('#tabRegister').addEventListener('click', () => show('register'));
  $('#rrole').addEventListener('change', (e) => setRole(e.target.value));
  if (params.get('mode') === 'register') {
    show('register');
    if (params.get('role') === 'employer') setRole('employer');
  }

  if (cfg.demoMode && cfg.demoAccounts.length) {
    $('#demo').classList.remove('hidden');
    $('#demoBtns').innerHTML = cfg.demoAccounts.map((a, i) => `<button class="btn sm ghost" type="button" data-i="${i}">${App.esc(a.role)}</button>`).join('');
    $('#demoBtns').addEventListener('click', (e) => {
      const a = cfg.demoAccounts[e.target.dataset.i];
      if (!a) return;
      $('#lid').value = a.email;
      $('#lpw').value = a.password;
      $('#loginForm').requestSubmit();
    });
  }

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { user: u } = await App.api('/auth/login', { method: 'POST', json: { identifier: $('#lid').value, password: $('#lpw').value } });
      location.href = destination(u);
    } catch (err) { App.toast(err.message, 'error'); }
  });

  $('#registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('#rpw').value !== $('#rpw2').value) return App.toast('Passwords do not match', 'error');
    try {
      const { user: u } = await App.api('/auth/register', {
        method: 'POST',
        json: {
          role: $('#rrole').value,
          companyName: $('#rcompany').value,
          companyLocation: $('#rcloc').value,
          name: $('#rname').value,
          phone: $('#rphone').value,
          email: $('#remail').value,
          password: $('#rpw').value,
          confirmPassword: $('#rpw2').value,
        },
      });
      // New job seekers go straight to their profile so they can add skills and a CV.
      location.href = params.get('next') ? destination(u) : '/profile.html?welcome=1';
    } catch (err) { App.toast(err.message, 'error'); }
  });
})();
