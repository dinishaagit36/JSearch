(async () => {
  await App.init();
  const { $, esc } = App;
  const p = new URLSearchParams(location.search);
  const txn = p.get('txn');
  let status = p.get('status') === 'success' ? 'paid' : 'failed';
  let pay = null;
  if (txn) {
    try { pay = (await App.api(`/payments/status/${encodeURIComponent(txn)}`)).payment; status = pay.status; } catch (e) { /* fall back to URL status */ }
  }
  const ok = status === 'paid';
  const forJob = pay && pay.purpose === 'application';
  $('#box').innerHTML = `
    <div class="big" style="font-size:3rem">${ok ? '✅' : '❌'}</div>
    <h2>${ok ? 'Payment successful' : 'Payment not completed'}</h2>
    <p class="muted">${ok
      ? (forJob ? 'Your application has been submitted to the employer.' : 'Your vacancy is now waiting for admin review.')
      : 'No money was taken, or the payment was cancelled. You can try again from your dashboard.'}</p>
    ${pay ? `<div class="kv"><div><span>Amount</span><b>${App.money(pay.amount)}</b></div>${pay.jobTitle ? `<div><span>Job</span><b>${esc(pay.jobTitle)}</b></div>` : ''}${pay.reference ? `<div><span>Reference</span><b>${esc(pay.reference)}</b></div>` : ''}</div>` : ''}
    <p style="margin-top:18px"><a class="btn" href="/dashboard.html">Go to dashboard</a></p>`;
})();
