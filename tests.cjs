'use strict';
const test = require('node:test'),
  a = require('node:assert/strict'),
  W = require('./engine.js'),
  D = require('./display.js');
const run = W.simulate,
  ex = W.example;
test('explicit usable Wh and derived capacity are separate inputs', () => {
  let p = ex();
  p.efficiency = 10;
  a.equal(run(p).wh, 240);
  p.source = 'capacity';
  a.equal(run(p).wh, 32);
  p.efficiency = 75;
  a.equal(run(p).wh, 240);
  p.reserve = 105;
  a.throws(() => run(p), /Reserve/);
});
test('zero budget, no load and no devices have defined outcomes', () => {
  let p = ex();
  p.usable = 0;
  a.equal(run(p).end, 0);
  p.usable = 1;
  p.devices = [];
  a.equal(run(p).end, null);
  a.equal(run(p).idle, true);
  a.equal(D.result(p, run(p)), 'No load');
});
test('fixed loads reach 10 pm, midnight and 6 am with the three fan schedules', () => {
  let p = ex();
  for (const [mode, end, stamp] of [
    ['on', 240, '10:00 PM'],
    ['half', 360, '12:00 AM (+1 day)'],
    ['off', 720, '6:00 AM (+1 day)'],
  ]) {
    p.devices[2].mode = mode;
    const r = run(p);
    a.equal(r.end, end);
    a.equal(W.clock(p.start + r.end, true), stamp);
  }
});
test('a battery can run out between two switching events', () => {
  const p = ex();
  p.usable = 20.5;
  a.equal(run(p).end, 20.5);
  a.equal(W.at(run(p).points, 10), 10.5);
});
test('check the sample schedule, protected devices and energy difference', () => {
  const p = ex(),
    q = W.suggest(p).plan,
    r = run(q);
  a.equal(r.end - run(p).end, 120);
  a.deepEqual(
    r.tracks.map((d) => d.minutes),
    [360, 360, 180],
  );
  a.deepEqual(q.devices.slice(0, 2), p.devices.slice(0, 2));
  a.equal(run(p).shortfall, 120);
  a.equal(r.remaining, 0);
  a.equal(q.devices[2].slots.length, 6);
  a.equal(W.schedule(q.devices[2]), 'First 30 min each hour for 6 hours');
});
test('impossible targets report the shortfall and leave pinned loads running', () => {
  const p = ex();
  p.usable = 100;
  const before = structuredClone(p);
  a.deepEqual(W.suggest(p), { shortfall: 20, plan: null });
  a.deepEqual(p, before);
});
test('time validation catches overlaps and out-of-window ranges', () => {
  const p = ex(),
    d = p.devices[2];
  d.mode = 'timed';
  for (const slots of [
    [
      [0, 10],
      [5, 20],
    ],
    [[80, 30]],
    [[0, 1441]],
    [[10.5, 30]],
    [[-1, 20]],
    [],
  ]) {
    d.slots = slots;
    a.throws(() => run(p));
  }
  d.slots = [
    [0, 10],
    [10, 20],
  ];
  a.equal(run(p).tracks[2].minutes, 20);
});
test('pinned and user-disabled devices are respected', () => {
  const p = ex();
  p.devices[2].mode = 'off';
  a.deepEqual(W.suggest(p).plan, p);
  p.devices[1].mode = 'off';
  a.throws(() => run(p), /Pinned/);
});
test('changing list order changes the flexible allocation', () => {
  const p = ex();
  p.devices.push({ ...p.devices[2], id: 4, name: 'Monitor' });
  a.equal(W.suggest(p).plan.devices[3].mode, 'off');
  [p.devices[2], p.devices[3]] = [p.devices[3], p.devices[2]];
  const q = W.suggest(p).plan;
  a.equal(q.devices[2].name, 'Monitor');
  a.equal(q.devices[3].name, 'Fan');
  a.equal(q.devices[3].mode, 'off');
});
test('estimated 40–60 W load gives 4–6 hours on 240 Wh', () => {
  const p = ex();
  p.devices[2].low = 20;
  const { early, late, mid, uncertain } = W.forecast(p);
  a.ok(uncertain);
  a.deepEqual([early.end, mid.end, late.end], [240, 288, 360]);
  a.ok(W.forecast(W.suggest(p).plan).early.meets);
});
test('malformed device names, ratings and clock values are rejected', () => {
  for (const v of [NaN, -1, 1440, '7']) a.throws(() => run({ ...ex(), start: v }));
  for (const entry of [
    { name: ' ' },
    { low: -5 },
    { name: 'Fan' },
    { low: NaN },
    { high: 4 },
    { kind: 'bad' },
  ]) {
    const p = ex();
    Object.assign(p.devices[0], entry);
    a.throws(() => run(p));
  }
});
test('arbitrary targets including a full day stay within the energy budget', () => {
  for (let i = 1; i <= 1440; i++) {
    const p = ex();
    p.target = (p.start + i) % 1440;
    p.usable = (20 * i) / 60 + (Math.floor(i / 3) * 40) / 60;
    const q = W.suggest(p).plan,
      r = run(q);
    a.equal(r.goal, i);
    a.ok(r.meets);
    a.ok(r.remaining < 1e-7);
    a.equal(Math.round(r.tracks[2].minutes), Math.floor(i / 3));
  }
});
test('saved HTML escapes device names and embeds the assumptions', () => {
  let p = ex();
  p.devices[2].name = '<script>alert(1)</script>';
  let html = D.report(W.suggest(p).plan);
  a.ok(html.includes('&lt;script&gt;'));
  a.ok(!html.includes('<script>'));
  a.match(html, /First 30 min/);
  a.match(html, /12:00 AM/);
  a.doesNotMatch(html, /https?:\/\//);
});
