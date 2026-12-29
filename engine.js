(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Watt = factory();
})(globalThis, () => {
  'use strict';
  const DAY = 1440,
    MAX = 12,
    EPS = 1e-8;
  const example = () => ({
    start: 1080,
    target: 0,
    source: 'usable',
    usable: 240,
    capacity: 400,
    charge: 100,
    reserve: 20,
    efficiency: 75,
    devices: [
      { id: 1, name: 'Wi-Fi router', kind: 'wifi', low: 10, high: 10, pin: true, mode: 'on', slots: [] },
      { id: 2, name: 'Desk lamp', kind: 'lamp', low: 10, high: 10, pin: true, mode: 'on', slots: [] },
      { id: 3, name: 'Fan', kind: 'fan', low: 40, high: 40, pin: false, mode: 'on', slots: [] },
    ],
  });
  function check(test, msg) {
    if (!test) throw new Error(msg);
  }
  function between(x, min, max) {
    return Number.isFinite(x) && x >= min && x <= max;
  }
  function minutes(start, target) {
    return (target - start + DAY) % DAY || DAY;
  }
  function validate(p) {
    for (const key of ['start', 'target'])
      check(Number.isInteger(p[key]) && between(p[key], 0, 1439), 'Set valid start and target times.');
    check(['usable', 'capacity'].includes(p.source), 'Select an energy source.');
    for (const key of ['usable', 'capacity'])
      check(between(p[key], 0, 1e7), 'Energy must be between 0 and 10,000,000 Wh.');
    check(
      between(p.charge, 0, 100) && between(p.reserve, 0, p.charge),
      'Reserve cannot exceed starting charge.',
    );
    check(between(p.efficiency, 0.01, 100), 'Efficiency must be above zero and at most 100%.');
    check(Array.isArray(p.devices) && p.devices.length <= MAX, 'A plan supports up to 12 devices.');
    const ids = new Set(),
      names = new Set();
    for (const d of p.devices) {
      check(Number.isSafeInteger(d.id) && d.id > 0 && !ids.has(d.id), 'Duplicate or invalid device ID.');
      ids.add(d.id);
      check(
        typeof d.name === 'string' && d.name.trim().length > 0 && d.name.length <= 32,
        'Enter a name of up to 32 characters.',
      );
      check(!names.has(d.name.trim().toLowerCase()), 'Give each device a different name.');
      names.add(d.name.trim().toLowerCase());
      check(['wifi', 'lamp', 'fan', 'plug', 'phone', 'laptop'].includes(d.kind), 'Invalid device icon.');
      check(
        between(d.low, 0, 1e6) && between(d.high, d.low, 1e6),
        'Check the power range. High watts must be at least low watts.',
      );
      check(['on', 'off', 'half', 'timed', 'auto'].includes(d.mode), 'Invalid schedule.');
      check(typeof d.pin === 'boolean' && (!d.pin || d.mode === 'on'), 'Pinned devices must stay on.');
      check(Array.isArray(d.slots) && d.slots.length <= 24, 'Use up to 24 intervals per device.');
      if (d.mode === 'timed' || d.mode === 'auto') check(d.slots.length, 'Add at least one interval.');
      let previous = 0;
      for (const slot of d.slots) {
        check(Array.isArray(slot) && slot.length === 2, 'Invalid time interval.');
        const [a, b] = slot;
        check(
          Number.isInteger(a) && Number.isInteger(b) && a >= 0 && a < b && b <= DAY,
          'Intervals must start and end within the 24-hour plan, with end after start.',
        );
        check(a >= previous, 'Intervals cannot overlap. List them in time order.');
        previous = b;
      }
    }
    return p;
  }
  function budget(p) {
    return p.source === 'usable'
      ? p.usable
      : (((p.capacity * (p.charge - p.reserve)) / 100) * p.efficiency) / 100;
  }
  function intervals(d) {
    if (d.mode === 'on') return [[0, DAY]];
    if (d.mode === 'off') return [];
    if (d.mode === 'half') return Array.from({ length: 24 }, (_, k) => [k * 60, k * 60 + 30]);
    return d.slots;
  }
  function power(d, key) {
    return key === 'mid' ? (d.low + d.high) / 2 : d[key];
  }
  function active(slots, limit) {
    return slots.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(limit, b) - a), 0);
  }
  // Sweep only switching times. At each boundary the load is constant until
  // the next change, so the exact depletion time may lie between whole minutes.
  function simulate(p, key = 'mid') {
    validate(p);
    check(['mid', 'low', 'high'].includes(key), 'Invalid estimate.');
    const wh = budget(p),
      goal = minutes(p.start, p.target),
      changes = new Map([
        [0, 0],
        [goal, 0],
        [DAY, 0],
      ]);
    const tracks = p.devices.map((d) => ({ ...d, watts: power(d, key), periods: intervals(d) }));
    for (const d of tracks)
      for (const [a, b] of d.periods) {
        changes.set(a, (changes.get(a) || 0) + d.watts);
        changes.set(b, (changes.get(b) || 0) - d.watts);
      }
    let t = 0,
      load = 0,
      need = 0,
      end = wh === 0 ? 0 : null,
      atGoal = 0,
      initial = 0;
    const points = [[0, wh]];
    for (const [time, delta] of [...changes].sort(([a], [b]) => a - b)) {
      if (time > t) {
        const use = (load * (time - t)) / 60;
        if (end === null && load > 0 && need + use >= wh - EPS) {
          end = Math.max(t, Math.min(time, t + (60 * (wh - need)) / load));
          if (end < time) points.push([end, 0]);
        }
        need += use;
        points.push([time, Math.max(0, wh - need)]);
      }
      if (time === goal) atGoal = need;
      load = Math.max(0, load + delta);
      if (time === 0) initial = load;
      t = time;
    }
    const stop = Math.min(end ?? DAY, goal);
    for (const d of tracks) d.minutes = active(d.periods, stop);
    return {
      wh,
      initial,
      goal,
      end,
      points,
      tracks,
      need: atGoal,
      remaining: Math.max(0, wh - atGoal),
      shortfall: Math.max(0, atGoal - wh),
      idle: need <= EPS,
      meets: atGoal <= wh + EPS,
    };
  }
  function forecast(p) {
    const mid = simulate(p);
    return {
      mid,
      early: simulate(p, 'high'),
      late: simulate(p, 'low'),
      uncertain: p.devices.some((d) => d.high > d.low && d.mode !== 'off'),
    };
  }
  // Protect essentials first, then spend the remaining watt-minutes in the
  // displayed priority order. Round down so a schedule never borrows energy.
  function suggest(p) {
    validate(p);
    const goal = minutes(p.start, p.target);
    let left = budget(p) * 60 - p.devices.reduce((s, d) => s + (d.pin ? d.high * goal : 0), 0);
    if (left < -EPS) return { shortfall: -left / 60, plan: null };
    const plan = structuredClone(p);
    for (const d of plan.devices) {
      if (d.pin || d.mode === 'off') continue;
      const take = d.high === 0 ? goal : Math.min(goal, Math.floor((left + EPS) / d.high));
      left = Math.max(0, left - d.high * take);
      d.slots = [];
      if (take === goal) {
        d.mode = 'on';
        continue;
      }
      if (take === 0) {
        d.mode = 'off';
        continue;
      }
      d.mode = 'auto';
      for (let a = 0; a < goal; a += 60) {
        const b = Math.min(goal, a + 60);
        const count = Math.floor((b * take) / goal) - Math.floor((a * take) / goal);
        if (count > 0) d.slots.push([a, a + count]);
      }
    }
    return { plan: validate(plan), shortfall: 0 };
  }
  function at(points, time) {
    for (let i = 1; i < points.length; i++) {
      const [a, x] = points[i - 1],
        [b, y] = points[i];
      if (time <= b) return x + ((y - x) * (time - a)) / (b - a);
    }
    return points.at(-1)[1];
  }
  function clock(t, next = false) {
    const total = Math.round(t);
    const hr = Math.floor(total / 60) % 24;
    return `${hr % 12 || 12}:${String(total % 60).padStart(2, '0')} ${hr < 12 ? 'AM' : 'PM'}${next && total >= DAY ? ' (+1 day)' : ''}`;
  }
  function duration(m) {
    if (m === null) return '24h+';
    if (m > 0 && m < 0.5) return '<1m';
    const rounded = Math.round(m),
      h = Math.floor(rounded / 60),
      r = rounded % 60;
    return [h ? h + 'h' : '', r || !h ? r + 'm' : ''].filter(Boolean).join(' ');
  }
  function schedule(d, start = 0) {
    if (d.mode === 'on') return d.pin ? 'Always on · pinned' : 'Always on';
    if (d.mode === 'off') return 'Off';
    if (d.mode === 'half') return 'First 30 min of each hour from start';
    const slots = d.slots;
    if (slots.length > 1 && slots.every(([a, b], k) => a === k * 60 && b - a === slots[0][1]))
      return `First ${slots[0][1]} min each hour for ${slots.length} hours`;
    return slots.map(([a, b]) => clock(start + a, true) + ' – ' + clock(start + b, true)).join(', ');
  }
  return {
    DAY,
    MAX,
    example,
    validate,
    minutes,
    budget,
    intervals,
    simulate,
    forecast,
    suggest,
    at,
    clock,
    duration,
    schedule,
    active,
  };
});
