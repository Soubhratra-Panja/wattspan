(() => {
  'use strict';
  const W = window.Watt,
    { esc, fmt, icon, landscape, result, report } = window.Display;
  const $ = (id) => document.getElementById(id);
  const clone = (x) => structuredClone(x),
    key = 'wattspan.plan.1';
  let plan = W.example(),
    base = null,
    history = [],
    timer,
    blocked = false,
    offlineReady = location.protocol === 'file:',
    example = true;
  const badStorage = () => {
    blocked = true;
    $('storageWarning').hidden = false;
    $('storageWarning').textContent =
      'Storage unavailable. Your plan will work in this tab. Export a copy before closing.';
  };
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const saved = JSON.parse(raw);
      W.validate(saved.plan);
      if (saved.base) W.validate(saved.base);
      plan = saved.plan;
      base = saved.base;
      example = !!saved.example;
    }
  } catch {
    badStorage();
  }
  function persist() {
    if (blocked) return;
    try {
      localStorage.setItem(key, JSON.stringify({ plan, base, example }));
    } catch {
      badStorage();
    }
  }
  function tell(s) {
    clearTimeout(timer);
    $('toast').hidden = false;
    $('toast').textContent = s;
    timer = setTimeout(() => ($('toast').hidden = true), 3500);
  }
  function status() {
    $('connect').textContent = offlineReady
      ? navigator.onLine
        ? 'Offline ready'
        : 'Working offline'
      : 'Local session';
    $('connect').classList.toggle('ready', offlineReady);
  }
  window.addEventListener('online', status);
  window.addEventListener('offline', status);
  status();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        offlineReady = true;
        status();
      })
      .catch(() => {
        $('connect').textContent = 'Online only';
      });
  }
  document
    .querySelectorAll('[data-icon]')
    .forEach((b) => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)));
  $('vista').innerHTML = landscape();
  const num = (v) => (v.trim() === '' ? NaN : Number(v));
  const time = (m) =>
    String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const fromTime = (s) => (s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : NaN);
  const targetLabel = (p = plan) => (p.target === 0 ? 'midnight' : W.clock(p.target));
  const signed = (x) => (x > 0 ? '+' : '') + fmt(x);
  const percent = (a, b) => Math.min(100, Math.max(0, (a / b) * 100));
  const color = (i) => ['#1c8174', '#8162af', '#dd8339', '#527dcc', '#ba525d', '#467d41'][i % 6];
  const totals = (p, r) =>
    r.idle
      ? 'No devices drawing power'
      : r.end === null
        ? 'Energy left after 24h'
        : W.duration(r.end) + ' of backup' + (p.start + Math.round(r.end) >= 1440 ? ' · next day' : '');
  function save(next, baseline = base, asExample = false) {
    W.validate(next);
    history.push({ plan, base, example });
    if (history.length > 30) history.shift();
    plan = next;
    base = baseline;
    example = asExample;
    persist();
    render();
  }
  function change(fn) {
    let next = clone(plan);
    fn(next);
    save(next);
  }
  function advice(s) {
    $('advice').hidden = false;
    $('advice').textContent = s;
  }
  function render() {
    $('advice').hidden = true;
    $('timeError').textContent = '';
    const stats = W.forecast(plan),
      { mid: r, early, late, uncertain } = stats;
    $('undo').disabled = !history.length;
    $('wh').textContent = fmt(r.wh) + ' Wh';
    $('source').textContent = example ? 'Example' : plan.source === 'capacity' ? 'Calculated' : 'Direct';
    $('start').value = time(plan.start);
    $('target').value = time(plan.target);
    $('until').textContent = result(plan, r);
    $('runtime').textContent = totals(plan, r);
    $('verdict').className = 'pill ' + (r.meets ? 'ok' : 'miss');
    $('verdict').textContent = !r.wh
      ? 'Empty budget'
      : r.idle
        ? 'No active load'
        : r.meets
          ? '✓ Target met'
          : W.duration(r.goal - (r.end ?? 0)) + ' short';
    $('range').hidden = !uncertain;
    $('range').textContent = uncertain
      ? `Estimated range · ${W.duration(early.end)} – ${W.duration(late.end)} · Chart uses midpoint loads`
      : '';
    $('load').textContent = fmt(r.initial) + ' W at start';
    $('optimize').innerHTML = icon('spark') + 'Plan to ' + targetLabel();
    $('hint').textContent =
      (r.meets ? fmt(r.remaining) + ' Wh left' : fmt(r.shortfall) + ' Wh short') +
      ' at ' +
      targetLabel() +
      (uncertain ? ' · midpoint estimate' : '');
    const ref = base ? W.simulate(base) : null;
    $('baseline').innerHTML = icon('compare') + (base ? 'Replace baseline' : 'Save baseline');
    draw(r, ref);
    drawDevices(r);
    compare(r, ref);
  }
  function horizontal(r, ref) {
    let h = Math.max(
      r.goal,
      r.end ?? (r.idle ? r.goal : 1440),
      ref?.end ?? (ref && !ref.idle ? 1440 : 0),
      60,
    );
    return Math.min(1440, Math.ceil(h / 60) * 60);
  }
  function draw(r, ref) {
    const horizon = horizontal(r, ref),
      max = Math.max(1, r.wh, ref?.wh || 0);
    const x = (t) => (t / horizon) * 1000;
    const y = (wh) => 180 - (wh / max) * 162;
    const line = (s) =>
      s.points
        .filter(([t]) => t < horizon)
        .concat([[horizon, W.at(s.points, horizon)]])
        .map(([t, w]) => x(t) + ',' + y(w))
        .join(' ');
    const end = r.end !== null && r.end <= horizon ? r.end : horizon;
    const coords = line(r);
    const targetX = x(r.goal),
      left = r.goal / horizon;
    const ticks = Array.from({ length: 5 }, (_, i) => Math.round((horizon * i) / 4));
    const labels = ticks
      .map(
        (t, i) =>
          `<span style="left:${(t / horizon) * 100}%;transform:translateX(-${i === 0 ? 0 : i === 4 ? 100 : 50}%)">${W.clock(plan.start + t).replace(':00', '')}</span>`,
      )
      .join('');
    $('chart').innerHTML = `<div id="plotArea">
 <svg class="paths" viewBox="0 0 1000 185" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#bcffb2" stop-opacity=".35"/><stop offset="1" stop-color="#84f6df" stop-opacity=".02"/></linearGradient></defs>
 ${[18, 99, 180].map((a) => `<path d="M0 ${a}H1000" stroke="#ffffff4f" stroke-dasharray="4 6"/>`).join('')}
 <polygon points="0,180 ${coords} 1000,180" fill="url(#fill)"/>
 ${ref ? `<polyline points="${line(ref)}" class="oldline"/>` : ''}
 <line x1="${targetX}" x2="${targetX}" y1="0" y2="185" class="deadline"/>
 <polyline class="curve" points="${coords}"/>
 </svg>
 <b class="goalTag" style="left:${left * 100}%;transform:translateX(-${left > 0.8 ? 100 : left < 0.25 ? 0 : 50}%)">Target · ${W.clock(plan.target).replace(':00', '')}</b>
 <i class="point" style="top:${(y(W.at(r.points, end)) / 185) * 100}%;left:${(end / horizon) * 100}%"></i>
 <output id="remaining" hidden></output>
 </div><div class="ticks">${labels}</div>`;
    $('plotArea').onpointermove = (e) => {
      const bounds = e.currentTarget.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width)),
        t = Math.round(f * horizon);
      $('remaining').hidden = false;
      $('remaining').textContent = W.clock(plan.start + t) + ' · ' + fmt(W.at(r.points, t)) + ' Wh';
      $('remaining').style.left = Math.max(25, Math.min(75, f * 100)) + '%';
    };
    $('plotArea').onpointerleave = () => ($('remaining').hidden = true);
    const rows = r.tracks
      .map((d, i) => {
        const bars = d.periods
          .map(([a, b]) => {
            const last = Math.min(b, horizon, r.end ?? horizon);
            if (a >= last) return '';
            return `<span style="left:${percent(a, horizon)}%;width:${percent(last - a, horizon)}%;background:${color(i)}"></span>`;
          })
          .join('');
        const ran = W.active(d.periods, Math.min(horizon, r.end ?? horizon));
        return `<div class="lane"><span class="label" title="${esc(d.name)}">${esc(d.name)}</span><div class="rail" aria-hidden="true">${bars}<i style="left:${left * 100}%"></i></div><strong>${W.duration(ran)}</strong></div>`;
      })
      .join('');
    $('timeline').innerHTML = rows
      ? `<div class="lane axis"><span></span><div class="ticks">${labels}</div><span>Run time</span></div>${rows}`
      : '<p class="sub">Add a device to start a timeline.</p>';
    $('nextday').textContent = plan.start + horizon >= 1440 ? 'Crosses midnight' : '';
  }
  function drawDevices(r) {
    $('devices').innerHTML = r.tracks
      .map((d, i) => {
        const label = esc(d.name),
          range = d.low !== d.high,
          watts = fmt(d.low) + (range ? '–' + fmt(d.high) : '') + ' W';
        const select = [
          ['on', 'Always on'],
          ['half', '30 min / hr'],
          ['off', 'Off'],
          ...(d.mode === 'auto' ? [['auto', 'Planned']] : []),
          ['timed', 'Custom…'],
        ];
        return `<div class="device" data-id="${d.id}" style="--c:${color(i)}">
  <div class="avatar">${icon(d.kind)}</div>
  <button class="deviceName" data-action="edit" title="Edit ${label}" aria-label="Edit ${label}"><b>${label} ${icon('edit')}</b><small>${watts}${range ? ' estimate' : ''}</small></button>
  ${d.pin ? '<span class="locked">Pinned</span>' : `<select aria-label="Schedule for ${label}">${select.map(([v, t]) => `<option value="${v}" ${d.mode === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`}
  <button class="icon pin" data-action="pin" title="${d.pin ? 'Unpin' : 'Pin on'} ${label}" aria-label="${d.pin ? 'Unpin' : 'Pin on'} ${label}" aria-pressed="${d.pin}">${icon('pin')}</button>
  ${['auto', 'timed'].includes(d.mode) ? `<button class="slot-note" data-action="edit">${esc(W.schedule(d, plan.start))}</button>` : ''}
  </div>`;
      })
      .join('');
    $('add').disabled = plan.devices.length >= W.MAX;
  }
  function compare(r, ref) {
    $('comparison').hidden = !ref;
    if (!ref) return;
    const delta = r.end !== null && ref.end !== null ? r.end - ref.end : null;
    const score = delta === null ? 'Runtime comparison' : signed(Math.round(delta)) + ' min';
    const rows = [...new Set([...ref.tracks, ...r.tracks].map((d) => d.id))]
      .map((id) => {
        const before = ref.tracks.find((d) => d.id === id),
          after = r.tracks.find((d) => d.id === id);
        return `<tr><td>${esc((after || before).name)}</td><td>${W.duration(before?.minutes || 0)}</td><td>${W.duration(after?.minutes || 0)}</td></tr>`;
      })
      .join('');
    $('comparison').innerHTML =
      `<div class="row"><h3>${score}</h3><button class="quiet" id="removeBase">Clear comparison</button></div>
 <p class="sub">The dashed line shows the baseline. Device times stop at the target or depletion.</p>
 <table><thead><tr><th>At ${targetLabel()}</th><th>Baseline</th><th>Current</th></tr></thead><tbody>
 <tr><td>Power until</td><td>${result(base, ref)}</td><td>${result(plan, r)}</td></tr>
 <tr><td>Energy left</td><td>${fmt(ref.remaining)} Wh</td><td>${fmt(r.remaining)} Wh</td></tr>${rows}</tbody></table>`;
    $('removeBase').onclick = () => save(plan, null, example);
  }
  $('baseline').onclick = () => {
    save(plan, clone(plan), example);
    tell('Baseline saved. Change a schedule to compare.');
  };
  $('undo').onclick = () => {
    if (history.length) {
      ({ plan, base, example } = history.pop());
      persist();
      render();
      tell('Last change undone');
    }
  };
  $('optimize').onclick = () => {
    const { plan: next, shortfall } = W.suggest(plan);
    if (!next) {
      advice(
        `Pinned devices need ${fmt(shortfall)} Wh more to reach ${targetLabel()}. No devices were changed.`,
      );
      return;
    }
    const uncertain = W.forecast(plan).uncertain;
    const same = JSON.stringify(plan) === JSON.stringify(next);
    if (!same) save(next, base || clone(plan));
    advice(
      (same
        ? 'This schedule already fits the available budget.'
        : 'Schedule applied. Compare the two plans below the chart.') +
        (uncertain ? ' Planning uses the high wattage estimate.' : '') +
        ' Devices set to Off stay off.',
    );
  };
  for (const name of ['start', 'target'])
    $(name).onchange = () => {
      const start = fromTime($('start').value),
        target = fromTime($('target').value);
      if (!Number.isFinite(start) || !Number.isFinite(target)) {
        $('timeError').textContent = 'Enter both times.';
        return;
      }
      const next = clone(plan);
      next.start = start;
      next.target = target;
      for (const d of next.devices) if (d.mode === 'auto') d.mode = 'timed';
      save(next, null);
      tell('Times updated. Schedules stay relative to the start. Comparison cleared.');
    };
  $('devices').onclick = (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = Number(btn.closest('.device').dataset.id);
    if (btn.dataset.action === 'edit') editDevice(id);
    else
      change((p) => {
        const d = p.devices.find((x) => x.id === id);
        d.pin = !d.pin;
        d.mode = 'on';
        d.slots = [];
      });
  };
  $('devices').onchange = (e) => {
    if (e.target.tagName !== 'SELECT') return;
    const id = Number(e.target.closest('.device').dataset.id),
      mode = e.target.value;
    if (mode === 'timed') {
      e.target.value = plan.devices.find((d) => d.id === id).mode;
      editDevice(id, true);
      return;
    }
    change((p) => {
      const d = p.devices.find((x) => x.id === id);
      d.mode = mode;
      d.slots = [];
    });
  };
  function modal(title, content) {
    $('title').textContent = title;
    $('inside').innerHTML = content;
    $('modal').showModal();
    $('modal').scrollTop = 0;
  }
  const close = () => $('modal').close();
  $('close').onclick = close;
  const button = (label = 'Save changes') =>
    `<p id="formError" role="alert" class="error"></p><button type="submit" class="primary">${label}</button>`;
  const field = (id, label, value, min, max, step = 'any') =>
    `<label>${label}<input id="${id}" type="number" inputmode="decimal" value="${value}" required min="${min}" max="${max}" step="${step}"></label>`;
  function submit(fn) {
    $('form').onsubmit = (e) => {
      e.preventDefault();
      try {
        fn();
        close();
      } catch (err) {
        $('formError').textContent = err.message;
      }
    };
  }
  $('editBudget').onclick = () => {
    modal(
      'Battery budget',
      `<form id="form"><label>Energy source<select id="method"><option value="usable">Usable energy in Wh</option><option value="capacity">Calculate from capacity</option></select></label>
 <fieldset id="direct">${field('usable', 'Usable watt-hours', plan.usable, 0, 1e7)}<p>Use energy available to devices after reserve and losses.</p></fieldset>
 <fieldset id="calc">${field('capacity', 'Rated capacity (Wh)', plan.capacity, 0, 1e7)}
 <div class="pair">${field('charge', 'Starting charge (%)', plan.charge, 0, 100)}${field('reserve', 'Reserve (%)', plan.reserve, 0, 100)}</div>
 ${field('efficiency', 'Conversion efficiency (%)', plan.efficiency, 0.01, 100)}
 <p>Capacity × (charge − reserve) × efficiency. Reserve is a percentage of full capacity.</p></fieldset>
 <p id="preview"></p>${button('Apply budget')}</form>`,
    );
    $('method').value = plan.source;
    function read() {
      let p = clone(plan);
      p.source = $('method').value;
      for (const id of p.source === 'usable'
        ? ['usable']
        : ['capacity', 'charge', 'reserve', 'efficiency'])
        p[id] = num($(id).value);
      return W.validate(p);
    }
    function preview() {
      const direct = $('method').value === 'usable';
      $('calc').hidden = $('calc').disabled = direct;
      $('direct').hidden = $('direct').disabled = !direct;
      try {
        $('preview').textContent = fmt(W.budget(read())) + ' Wh usable';
        $('formError').textContent = '';
      } catch (err) {
        $('formError').textContent = err.message;
        $('preview').textContent = '';
      }
    }
    $('form').oninput = preview;
    preview();
    submit(() => save(read()));
  };
  $('add').onclick = () => editDevice(null);
  function editDevice(id, custom = false) {
    const pos = plan.devices.findIndex((d) => d.id === id);
    const d =
      pos < 0
        ? {
            id:
              Math.max(0, ...plan.devices.map((x) => x.id), ...(base?.devices || []).map((x) => x.id)) +
              1,
            name: '',
            kind: 'plug',
            low: 10,
            high: 10,
            mode: 'on',
            pin: false,
            slots: [],
          }
        : clone(plan.devices[pos]);
    const slots = d.slots.length ? clone(d.slots) : [[0, 60]];
    modal(
      pos < 0 ? 'Add device' : 'Edit device',
      `<form id="form"><label>Device name<input id="deviceName" maxlength="32" placeholder="e.g. Reading light" value="${esc(d.name)}" required></label>
 <div class="pair"><label>Icon<select id="kind">${['plug', 'fan', 'lamp', 'wifi', 'phone', 'laptop'].map((v) => `<option value="${v}">${v === 'wifi' ? 'Wi-Fi' : v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></label>
 <label>Power source<select id="rating"><option value="fixed">Fixed watts</option><option value="range">Estimated range</option></select></label></div>
 <div class="pair"><div id="lowLabel">${field('low', 'Watts', d.low, 0, 1e6)}</div><div id="highLabel">${field('high', 'High watts', d.high, 0, 1e6)}</div></div>
 <label class="inline"><input type="checkbox" id="pinned" ${d.pin ? 'checked' : ''}> Pin on for the whole outage</label>
 <div class="pair"><label>Schedule<select id="mode"><option value="on">Always on</option><option value="half">30 min / hour</option><option value="off">Off</option><option value="timed">Custom intervals</option></select></label>
 <label>List position<select id="order">${Array.from({ length: plan.devices.length + (pos < 0 ? 1 : 0) }, (_, i) => `<option value="${i}">${i + 1}</option>`).join('')}</select></label></div>
 <div id="periods"><p>Enter start and end in minutes from the outage start, up to 1,440 minutes. Put intervals in time order.</p><div id="intervals"></div><button type="button" id="newSlot">+ Add interval</button></div>
 <p id="scheduleNote"></p>
 ${button(pos < 0 ? 'Add to plan' : 'Save device')}
 ${pos >= 0 ? '<button type="button" id="delete" class="danger">Remove device</button>' : ''}</form>`,
    );
    $('rating').value = d.low === d.high ? 'fixed' : 'range';
    $('kind').value = d.kind;
    $('order').value = pos < 0 ? plan.devices.length : pos;
    $('mode').value = custom || d.mode === 'auto' ? 'timed' : d.mode;
    function drawSlots() {
      $('intervals').innerHTML = slots
        .map(
          ([a, b], i) =>
            `<div class="interval">${field('a' + i, 'From (min)', a, 0, 1439, 1)}${field('b' + i, 'To (min)', b, 1, 1440, 1)}<button type="button" aria-label="Delete interval ${i + 1}" data-remove="${i}" ${slots.length === 1 ? 'disabled' : ''}>×</button></div>`,
        )
        .join('');
      $('newSlot').disabled = slots.length >= 24;
    }
    function update() {
      let fixed = $('rating').value === 'fixed';
      $('highLabel').hidden = $('high').disabled = fixed;
      $('lowLabel').querySelector('label').firstChild.textContent = fixed ? 'Watts' : 'Low watts';
      $('mode').disabled = $('pinned').checked;
      if ($('pinned').checked) $('mode').value = 'on';
      $('periods').hidden = $('mode').value !== 'timed';
      $('intervals')
        .querySelectorAll('input')
        .forEach((n) => (n.disabled = $('periods').hidden));
      $('scheduleNote').textContent =
        $('mode').value === 'half'
          ? 'Runs for the first 30 minutes of each hour from the outage start.'
          : 'Flexible devices nearer the top receive energy first.';
    }
    function capture() {
      slots.forEach((s, i) => {
        s[0] = num($('a' + i).value);
        s[1] = num($('b' + i).value);
      });
    }
    $('newSlot').onclick = () => {
      capture();
      const a = slots.at(-1)[1];
      if (!(a < 1440)) {
        $('formError').textContent = 'No time left in the 24-hour window.';
        return;
      }
      slots.push([a, Math.min(1440, a + 60)]);
      drawSlots();
    };
    $('intervals').onclick = (e) => {
      const i = e.target.dataset.remove;
      if (i !== undefined) {
        capture();
        slots.splice(Number(i), 1);
        drawSlots();
      }
    };
    if (pos >= 0)
      $('delete').onclick = () => {
        change((p) => p.devices.splice(pos, 1));
        close();
        tell('Device removed. Undo to restore.');
      };
    drawSlots();
    $('form').onchange = update;
    update();
    submit(() => {
      capture();
      const low = num($('low').value);
      const entry = {
        ...d,
        name: $('deviceName').value.trim(),
        low,
        high: $('rating').value === 'fixed' ? low : num($('high').value),
        mode: $('mode').value,
        slots: $('mode').value === 'timed' ? slots : [],
        pin: $('pinned').checked,
        kind: $('kind').value,
      };
      change((p) => {
        if (pos >= 0) p.devices.splice(pos, 1);
        p.devices.splice(Number($('order').value), 0, entry);
      });
    });
  }
  $('reset').onclick = () => {
    save(W.example(), null, true);
    tell('Example loaded. Undo restores your plan.');
  };
  $('clear').onclick = () => {
    modal(
      'Clear local data?',
      `<p>This removes your saved plan and comparison from this browser. The sample will return and the undo history will be cleared.</p><button id="confirm" class="primary">Clear saved plan</button>`,
    );
    $('confirm').onclick = () => {
      let removed = true;
      try {
        localStorage.removeItem(key);
      } catch {
        removed = false;
      }
      history = [];
      plan = W.example();
      base = null;
      example = true;
      render();
      close();
      tell(removed ? 'Local plan cleared' : 'Session cleared. Browser storage is unavailable.');
    };
  };
  $('help').onclick = () =>
    modal(
      'How WattSpan works',
      `<h3>Start with usable energy</h3><p>Enter Wh after losses, or use rated capacity, charge, reserve and efficiency. All values are examples until you change them.</p>
 <h3>Set priorities</h3><p>Tap a device name to edit its watts, time intervals and position. The pin keeps a device on. A 30 min / hr cycle runs in the first half of every hour from the start.</p>
 <h3>Compare your options</h3><p>Save a baseline before making changes. Plan to target shares the remaining budget across active flexible devices, in list order, after covering pinned loads. It replaces flexible schedules. Use Undo to restore them.</p>
 <h3>Read the chart</h3><p>The solid line shows remaining energy. A dashed curve appears for a saved baseline. A vertical marker shows your target. Clock times use a 24-hour window. Equal start and target mean a full day. The forecast uses the midpoint of estimated watts. Planning uses their high values.</p>
 <p>This is an estimate. Actual runtime depends on changing loads and battery condition. Plans stay in this browser, and exported plans include the device names you entered.</p>`,
    );
  $('export').onclick = () => {
    const html = report(plan);
    modal(
      'Export plan',
      `<p>Save your current device schedule, assumptions and forecast as a self-contained file that works offline.</p><button class="primary" id="download">${icon('download')} Download HTML</button><button id="print" class="outline">Print / Save PDF</button>`,
    );
    $('download').onclick = () => {
      const a = document.createElement('a');
      a.download = 'WattSpan-plan.html';
      a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      close();
    };
    $('print').onclick = () => {
      const w = window.open('', '_blank');
      if (!w) {
        tell('Allow pop-ups or download the HTML file.');
        return;
      }
      w.document.write(html);
      w.document.close();
      w.focus();
      w.print();
      close();
    };
  };
  render();
})();
