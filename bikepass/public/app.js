const log = (html) => {
  const c = document.getElementById('log');
  const div = document.createElement('div');
  div.className = 'log';
  div.innerHTML = html;
  c.appendChild(div);
};

document.getElementById('runBtn').onclick = async () => {
  document.getElementById('log').innerHTML = '';
  document.getElementById('summary').innerHTML = '';
  document.getElementById('costs').innerHTML = '';
  document.getElementById('weekly').innerHTML = '';
  document.getElementById('citations').innerHTML = '';
  document.getElementById('metrics').innerHTML = '';

  const file = document.getElementById('csv').files[0];
  const pricingUrl = document.getElementById('pricingUrl').value;
  const city = document.getElementById('city').value;

  if (!file || !pricingUrl) {
    alert('Please choose a CSV and paste the pricing URL.');
    return;
  }

  const form = new FormData();
  form.append('trips', file);
  form.append('pricingUrl', pricingUrl);
  form.append('city', city);

  log(`<b>Thought</b>: starting...`);

  const res = await fetch('/api/agent/run', { method: 'POST', body: form });
  const data = await res.json();

  // Timeline
  (data.timeline || []).forEach(step => {
    if (step.type === 'Thought') log(`<b>Thought</b>: ${step.text}`);
    if (step.type === 'Action')  log(`<b>Action</b>: ${step.tool} <code>${JSON.stringify(step.args)}</code>`);
    if (step.type === 'Observation') log(`<b>Observation</b>: <code>${JSON.stringify(step.data).slice(0, 500)}</code>`);
  });
  if (data.metrics) {
    document.getElementById('metrics').innerHTML =
      `<h3>Metrics</h3><p>Steps: ${data.metrics.steps} &nbsp; Total: ${data.metrics.total_ms} ms &nbsp; Stop: ${data.metrics.stop_reason}</p>`;
  }

  // Final Answer
  const sum = document.getElementById('summary');
  sum.innerHTML = `<h3>Final Answer</h3>
    <p><b>Decision:</b> ${data.decision}</p>
    ${(data.justification || []).map(s => `<p>${s}</p>`).join('')}
  `;

  // Costs
  if (data.costBreakdown) {
    const c = data.costBreakdown;
    document.getElementById('costs').innerHTML = `
      <h3>Cost Comparison</h3>
      <p>Pay‑per‑use: $${(c.payPerUse || 0).toFixed(2)}<br/>
         Membership: $${(c.membership || 0).toFixed(2)}<br/>
         Break‑even rides (est.): ${c.breakEvenRides ?? 'n/a'}</p>`;
    // Weekly table
    const w = c.weekly || [];
    const tbl = ['<table><thead><tr><th>Week</th><th>Ride Count</th><th>Avg Minutes</th></tr></thead><tbody>'];
    w.forEach(r => tbl.push(`<tr><td>${r.week}</td><td>${r.ride_count}</td><td>${Math.round(r.avg_minutes)}</td></tr>`));
    tbl.push('</tbody></table>');
    document.getElementById('weekly').innerHTML = `<h3>By Week</h3>${tbl.join('')}`;
  }

  // Citations
  const cit = data.pricingCitations || [];
  document.getElementById('citations').innerHTML = `<h3>Citations</h3>
    <p>Source: <a href="${data.source?.pricingUrl}" target="_blank">${data.source?.pricingUrl}</a><br/>
    Captured: ${data.source?.captured_at}</p>
    ${cit.map(p => `<blockquote>${p.text} <br/><small>${p.source}</small></blockquote>`).join('')}
  `;
};

