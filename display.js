(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.Display = factory(root.Watt);
})(globalThis, (W) => {
  'use strict';
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const fmt = (v) => Number(v.toFixed(2)).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const paths = {
    wifi: 'M2 8Q12 0 22 8M5 12Q12 6 19 12M8 16Q12 12 16 16M12 19v1',
    lamp: 'M8 3h8l4 11H4zM12 14v7M7 21h10M17 14v4',
    fan: 'M11 10C-1 2 18-3 15 5L13 10M14 11C24 1 27 20 20 16L14 13M13 14C24 23 5 27 9 19L11 14M10 13C0 24-3 5 5 9L10 11M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    plug: 'M8 3v5m8-5v5M5 8h14v4a7 7 0 0 1-14 0zM12 19v3',
    laptop: 'M4 6q0-2 2-2h12q2 0 2 2v11H4zM2 18h20l-2 2H4z',
    phone: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 18h4',
    pin: 'M6 3h12m-10 0v8l-4 4h16l-4-4V3M12 15v7',
    edit: 'M4 16 16 4q1-1 2 0l2 2q1 1 0 2L8 20H4zM14 6l4 4',
    undo: 'M9 4 3 10l6 6M3 10h10q7 0 7 8v2',
    reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 2M12 17v.2',
    download: 'M12 3v12l-5-5m5 5 5-5M4 16v4h16v-4',
    compare: 'M3 5h7v14H3zM14 5h7v14h-7z',
    battery: 'M4 6h14q2 0 2 2v8q0 2-2 2H4q-2 0-2-2V8q0-2 2-2M23 10v4M6 10v4M10 10v4M14 10v4',
    plus: 'M12 5v14M5 12h14',
    close: 'M5 5l14 14M5 19 19 5',
    spark: 'M10 4Q10 12 2 13 10 13 10 22 11 13 19 13 11 12 10 4ZM19 2v6m-3-3h6',
    up: 'M12 20V4M5 11l7-7 7 7',
    down: 'M12 4v16M5 13l7 7 7-7',
  };
  const icon = (k) =>
    `<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  function landscape() {
    let seed = 131;
    const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    let stars = '',
      village = '',
      woods = '';
    for (let n = 0; n < 108; n++) {
      const x = rand() * 800,
        y = rand() * 235,
        r = rand() * 1.25 + 0.3;
      stars += `<circle cx="${x}" cy="${y}" r="${r}" opacity="${rand() * 0.6 + 0.18}"/>`;
    }
    for (let i = 0; i < 44; i++) {
      const x = i * 19,
        y = 339 - 30 * Math.cos(i * 0.28) - rand() * 11,
        w = 14 + rand() * 14,
        h = 12 + rand() * 17;
      village += `<g transform="translate(${x},${y})"><path fill="#202642" d="M0 0l${w / 2} -10L${w} 0v${h}H0Z"/><path d="M-2 1L${w / 2} -11L${w + 2} 1" stroke="#131d35" stroke-width="3" fill="none"/>`;
      for (let a = 4; a < w - 3; a += 7)
        for (let b = 3; b < h - 3; b += 9)
          if (rand() > 0.28)
            village += `<rect x="${a}" y="${b}" width="3" height="5" fill="${rand() > 0.45 ? '#ffc783' : '#e38559'}"/>`;
      village += '</g>';
    }
    for (let i = 0; i < 80; i++) {
      const x = rand() * 800,
        y = 390 - 24 * Math.cos(x / 78),
        h = rand() * 58 + 18;
      woods += `<path transform="translate(${x} ${y}) scale(${h / 60})" d="M0-60L-9-34H-5L-14-18H-9L-18 0H18L9-18H14L5-34H9Z"/>`;
    }
    return `<svg viewBox="0 0 800 420" preserveAspectRatio="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#111e3e"/><stop offset=".35" stop-color="#324173"/><stop offset=".59" stop-color="#9677a2"/><stop offset=".77" stop-color="#ffa174"/><stop offset="1" stop-color="#351f44"/></linearGradient>
 <linearGradient id="shade"><stop stop-color="#0c213c" stop-opacity=".64"/><stop offset="1" stop-color="#0c213c" stop-opacity="0"/></linearGradient>
 <radialGradient id="glow"><stop stop-color="#ffe0ac" stop-opacity=".35"/><stop offset="1" stop-color="#ffe0ac" stop-opacity="0"/></radialGradient>
 </defs>
 <rect width="800" height="420" fill="url(#dusk)"/><g fill="#fff">${stars}</g>
 <circle cx="620" cy="137" r="118" fill="url(#glow)"/>
 <path fill="#ffedc7" d="M623 109a28 28 0 1 0 24 39 29 29 0 0 1-24-39"/>
 <path fill="#ffc395" opacity=".22" d="M327 239l108-11 48 2 90-5 55 8-120 1-73 7ZM570 201l99-7 83-13 48 3v9l-70 2-40 8Z"/>
 <path fill="#72557a" d="M0 218l65 6 65 32 30-9 69 35 91-30 21 10 22-3 81 28 85-29 33 8 50-13 80 26 53-32 55-9v182H0Z"/>
 <path fill="#473f68" d="M0 258l115 34 87-18 73 15 50 25 135-29 54 17 65-10 39 18 107-42 75 17v135H0Z"/>
 <path fill="#323358" d="M0 282l97 11 98 44 131-20 103-7 110 36 172-64 89 13v125H0Z"/>
 ${village}<path fill="#1a253e" d="M0 330Q80 317 170 362T350 334T590 367T800 334V420H0Z"/>
 <g fill="#101c33">${woods}</g><path fill="#101c33" d="M0 360Q150 407 250 382T500 374T800 408V420H0Z"/>
 <rect width="800" height="420" fill="url(#shade)"/>
 </svg>`;
  }
  function result(p, r) {
    if (!r.wh) return 'No energy';
    if (r.idle) return 'No load';
    if (r.end === null) return 'Over 24h';
    return W.clock(p.start + r.end);
  }
  function report(p) {
    W.validate(p);
    const { mid: r, early, late, uncertain } = W.forecast(p);
    const end = r.end === null ? result(p, r) : W.clock(p.start + r.end, true);
    const maxLen = p.devices.reduce((s, d) => s + d.slots.length, 0);
    const rows = r.tracks
      .map(
        (d) =>
          `<tr><td>${esc(d.name)}</td><td>${fmt(d.low)}${d.low !== d.high ? '–' + fmt(d.high) : ''} W</td><td>${esc(W.schedule(d, p.start))}</td><td>${W.duration(d.minutes)}</td></tr>`,
      )
      .join('');
    const source =
      p.source === 'usable'
        ? 'Usable energy entered directly, after reserve and losses.'
        : `${fmt(p.capacity)} Wh capacity × (${p.charge}% charge − ${p.reserve}% reserve) × ${p.efficiency}% efficiency.`;
    return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WattSpan · Saved outage plan</title><style>
 @page{size:A4;margin:13mm}body{font:15px/1.55 system-ui,sans-serif;color:#143c3a;margin:5vw auto;max-width:800px;padding:0 15px}h1{letter-spacing:-.04em}article{border-block:2px solid #143c3a;padding:15px 0;font-size:20px}table{border-collapse:collapse;width:100%;text-align:left;table-layout:fixed}th,td{padding:9px 4px;border-bottom:1px solid #bacbc4;overflow-wrap:anywhere;vertical-align:top}th:nth-child(3){width:38%}th:last-child{width:16%}p{overflow-wrap:anywhere}tr{break-inside:avoid}button{padding:10px 22px}small{display:block;margin-top:22px}@media(max-width:480px){table{font-size:12px}}@media print{button{display:none}body{font-size:${maxLen > 70 ? 8 : 10}pt;padding:0;margin:0;line-height:1.3}td,th{padding:4px}h1{font-size:18pt}article{font-size:13pt}} </style><h1>WattSpan · Outage plan</h1>
 <article>${W.clock(p.start)} → ${W.clock(p.start + r.goal, true)} &nbsp; · &nbsp; ${fmt(r.wh)} Wh usable<br>Estimated power until <strong>${end}</strong> · ${r.idle ? 'No active load' : W.duration(r.end)}</article>
 <p>${source} ${r.meets ? fmt(r.remaining) + ' Wh left at target.' : fmt(r.shortfall) + ' Wh short at target.'}</p>
 <table><thead><tr><th>Device</th><th>Power</th><th>Planned schedule</th><th>Run by target</th></tr></thead><tbody>${rows}</tbody></table>
 <p>${uncertain ? 'Estimated runtime range ' + W.duration(early.end) + ' to ' + W.duration(late.end) + '. The timeline uses the midpoint of each power range. ' : ''}Run times stop at depletion or the target, whichever comes first. Intervals start from the outage time and use the local clock. The forecast covers 24 hours.</p>
 <small>Illustrative estimates only. Device ratings, battery health and changing loads can affect actual runtime. WattSpan does not control equipment.</small><p><button onclick="window.print()">Print / Save PDF</button></p></html>`;
  }
  return { esc, fmt, icon, landscape, result, report };
});
