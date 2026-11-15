/* Clock arithmetic is separate from rendering so sleeping tabs cannot slow time. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PupClock = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const MAX = 359999990; // 99:59:59:99
  function create(mode) {
    const duration = mode === 'timer' ? 60000 : 10000;
    return { mode, duration, value: mode === 'timer' ? duration : 0, running: false, startedAt: 0, goal: true, finished: false };
  }
  function raw(s, now) {
    const delta = s.running ? Math.max(0, now - s.startedAt) : 0;
    return s.mode === 'timer' ? Math.max(0, s.value - delta) : Math.min(MAX, s.value + delta);
  }
  function limit(s) { return s.mode === 'timer' ? 0 : s.goal ? s.duration : MAX; }
  function value(s, now) {
    const n = raw(s, now);
    return s.mode === 'stopwatch' && s.goal ? Math.min(n, s.duration) : n;
  }
  function reached(s, now) {
    return s.mode === 'timer' ? raw(s, now) <= 0 : raw(s, now) >= limit(s);
  }
  function tick(s, now) {
    if (!s.running || !reached(s, now)) return false;
    s.value = limit(s); s.running = false; s.startedAt = 0; s.finished = true;
    return true;
  }
  function reset(s) {
    s.running = false; s.startedAt = 0; s.finished = false;
    s.value = s.mode === 'timer' ? s.duration : 0;
  }
  function start(s, now) {
    if (s.running) return false;
    if (s.mode === 'timer' && s.duration === 0 || s.mode === 'stopwatch' && s.goal && s.duration === 0) return false;
    if (s.finished || reached(s, now)) reset(s);
    s.running = true; s.startedAt = now;
    return true;
  }
  function pause(s, now) {
    if (!s.running) return;
    if (tick(s, now)) return;
    s.value = value(s, now); s.running = false; s.startedAt = 0;
  }
  function setDuration(s, duration) {
    if (!Number.isFinite(duration) || duration < 0 || duration > MAX) return false;
    s.duration = Math.round(duration / 10) * 10; reset(s); return true;
  }
  function addMinute(s, now) {
    if (s.mode !== 'timer') return false;
    const current = value(s, now);
    if (current >= MAX) return false;
    const next = Math.min(MAX, current + 60000);
    s.duration = Math.min(MAX, s.duration + (next - current));
    s.value = next; s.startedAt = s.running ? now : 0; s.finished = false;
    return true;
  }
  function format(ms, countdown) {
    const cs = Math.min(MAX / 10, Math.max(0, countdown ? Math.ceil(ms / 10) : Math.floor(ms / 10)));
    return [Math.floor(cs / 360000), Math.floor(cs / 6000) % 60, Math.floor(cs / 100) % 60, cs % 100].map(n => String(n).padStart(2, '0'));
  }
  function restore(data, mode) {
    const s = create(mode);
    if (!data || typeof data !== 'object') return s;
    for (const key of ['duration', 'value']) {
      if (Number.isFinite(data[key]) && data[key] >= 0 && data[key] <= MAX) s[key] = data[key];
    }
    s.goal = typeof data.goal === 'boolean' ? data.goal : true;
    s.finished = data.finished === true;
    if (data.running === true && Number.isFinite(data.startedAt) && data.startedAt > 0 && data.startedAt <= Number.MAX_SAFE_INTEGER) {
      s.running = true; s.startedAt = data.startedAt;
    }
    return s;
  }
  return { MAX, create, value, tick, start, pause, reset, setDuration, addMinute, format, restore };
});
