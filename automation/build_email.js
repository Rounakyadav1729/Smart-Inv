const cfg = $('Config').first().json;
const data = $input.first().json;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tone = { 'Urgent': ['#FEE2E2', '#991B1B'], 'Reorder soon': ['#FEF3C7', '#92400E'] };

const groups = [...data.groups];
if (data.no_owner && data.no_owner.length) {
  groups.push({ owner_email: cfg.admin_email, items: data.no_owner, fallback: true });
}

const out = [];
for (const g of groups) {
  if (!g.owner_email || !g.items.length) continue;
  const urgent = g.items.filter((i) => i.status === 'Urgent').length;
  const rows = g.items.map((i) => {
    const [bg, fg] = tone[i.status] || ['#E5E7EB', '#374151'];
    return `<tr>
      <td style="padding:8px;border-top:1px solid #E2E8F0"><b>${esc(i.sku)}</b></td>
      <td style="padding:8px;border-top:1px solid #E2E8F0">${esc(i.product)}</td>
      <td style="padding:8px;border-top:1px solid #E2E8F0;text-align:right">${esc(i.current_stock)}</td>
      <td style="padding:8px;border-top:1px solid #E2E8F0;text-align:right">${esc(i.forecast_30d)}</td>
      <td style="padding:8px;border-top:1px solid #E2E8F0;text-align:right">${esc(i.days_left ?? '-')}</td>
      <td style="padding:8px;border-top:1px solid #E2E8F0"><span style="background:${bg};color:${fg};padding:2px 8px;border-radius:10px">${esc(i.status)}</span></td>
      <td style="padding:8px;border-top:1px solid #E2E8F0;text-align:right"><b>${esc(i.order_qty)}</b></td>
    </tr>`;
  }).join('');

  const note = g.fallback
    ? '<p style="color:#92400E">These products have no owner_email in the stock file, so they were sent to you.</p>' : '';
  const html = `<div style="font-family:Arial,sans-serif;color:#1E293B;max-width:720px">
    <h2 style="margin:0 0 6px">Reorder needed: ${g.items.length} product(s)</h2>
    <p style="margin:0 0 14px;color:#64748B">Forecast for the next 30 days. Sales data up to ${esc(data.data_until)}.</p>
    ${note}
    <table style="border-collapse:collapse;width:100%;font-size:14px">
      <tr style="color:#64748B;text-align:left"><th style="padding:8px">SKU</th><th style="padding:8px">Product</th>
        <th style="padding:8px;text-align:right">Stock</th><th style="padding:8px;text-align:right">Forecast 30d</th>
        <th style="padding:8px;text-align:right">Days left</th><th style="padding:8px">Status</th>
        <th style="padding:8px;text-align:right">Order qty</th></tr>
      ${rows}
    </table>
    <p style="color:#64748B;font-size:13px;margin-top:16px">Sent automatically by StockSense.</p></div>`;

  out.push({ json: {
    to: g.owner_email,
    subject: `${urgent ? 'URGENT: ' : ''}Reorder needed for ${g.items.length} product(s) - ${data.date}`,
    html, count: g.items.length,
  } });
}
return out;
