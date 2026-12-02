(async () => {
  const me = await App.requireLogin(['seeker', 'employer']);
  if (!me) return;
  const { $, esc } = App;
  const txn = new URLSearchParams(location.search).get('txn');
  let p;
  try { p = await App.api(`/payments/mock/${encodeURIComponent(txn)}`); } catch (e) {
    $('#box').innerHTML = `<div class="big">😕</div><b>${esc(e.message)}</b><p><a href="/dashboard.html">Dashboard</a></p>`;
    return;
  }
  $('#box').innerHTML = `
    <div class="chip warn">TEST MODE - no real money</div>
    <h2 style="margin-top:12px">Demo payment</h2>
    <p class="muted">${p.purpose === 'application' ? 'Application fee' : 'Vacancy posting fee'}${p.jobTitle ? ' for <b>' + esc(p.jobTitle) + '</b>' : ''}</p>
    <div style="font-size:2rem;font-weight:800">${App.money(p.amount)}</div>
    <div class="row" style="justify-content:center;margin-top:20px">
      <button class="btn" id="ok" type="button">Pay now</button><button class="btn ghost" id="no" type="button">Cancel</button></div>`;
  const go = async (outcome) => {
    try { const r = await App.api(`/payments/mock/${encodeURIComponent(txn)}`, { method: 'POST', json: { outcome } }); location.href = r.redirect; } catch (e) { App.toast(e.message, 'error'); }
  };
  $('#ok').addEventListener('click', () => go('pay'));
  $('#no').addEventListener('click', () => go('fail'));
})();
