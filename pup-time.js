(() => {
  'use strict';
  const C = window.PupClock;
  const $ = id => document.getElementById(id);
  const storageKey = 'tyler.pupTime.v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch (_) {}
  const clocks = { stopwatch: C.restore(saved.stopwatch, 'stopwatch'), timer: C.restore(saved.timer, 'timer') };
  let mode = saved.mode === 'timer' ? 'timer' : 'stopwatch';
  let sound = saved.sound !== false;
  let videosEnabled = saved.videosEnabled !== false;
  let audio = null;
  let oscillators = [];
  let celebrationMode = null;
  const celebrations = [];
  const dialog = $('celebration');
  const cheerVideo = $('cheerVideo');
  let selectedClip = null;
  let lastClipId = typeof saved.lastCheerId === 'string' ? saved.lastCheerId : null;
  let preparedClip = null;
  let previewing = false;
  let videoVersion = 0;
  function stopCheerVideo() {
    videoVersion += 1;
    cheerVideo.pause();
    try { if (cheerVideo.readyState) cheerVideo.currentTime = 0; } catch (_) {}
    cheerVideo.hidden = true;
    $('replayCheer').hidden = true;
    dialog.querySelector('.party-art img').hidden = false;
    dialog.querySelector('.party-star').hidden = false;
  }
  function playCheerVideo() {
    if (!selectedClip || !dialog.open) return false;
    const version = ++videoVersion;
    cheerVideo.muted = !sound;
    cheerVideo.hidden = false;
    dialog.querySelector('.party-art img').hidden = true;
    dialog.querySelector('.party-star').hidden = true;
    const blocked = () => {
      if (version !== videoVersion || !dialog.open) return;
      $('replayCheer').hidden = false;
      $('replayCheer').textContent = '▶ Hear the pups';
    };
    try {
      const playing = cheerVideo.play();
      if (playing?.catch) playing.catch(blocked);
    } catch (_) { blocked(); }
    return true;
  }
  function availableClips() {
    return (window.PupCheerClips || []).filter(clip => typeof clip.src === 'string' && clip.src.length);
  }
  function nextClip() {
    const clips = availableClips();
    if (!clips.length) return null;
    const previous = clips.findIndex(clip => clip.id === lastClipId);
    const next = previous < 0 ? Math.floor(Math.random() * clips.length) : (previous + 1) % clips.length;
    return clips[next];
  }
  function preloadCheerVideo() {
    if (!videosEnabled || dialog.open) return;
    preparedClip = nextClip();
    if (preparedClip && cheerVideo.getAttribute('src') !== preparedClip.src) {
      cheerVideo.src = preparedClip.src;
      cheerVideo.load();
    }
  }
  function chooseCheerVideo() {
    stopCheerVideo();
    if (!videosEnabled) {
      selectedClip = null;
      if (previewing) $('celebrateMessage').textContent = 'PAW-some, Tyler! You did it!';
      return false;
    }
    selectedClip = preparedClip && preparedClip.id !== lastClipId ? preparedClip : nextClip();
    preparedClip = null;
    if (!selectedClip) return false;
    lastClipId = selectedClip.id;
    persist();
    if (cheerVideo.getAttribute('src') !== selectedClip.src) {
      cheerVideo.src = selectedClip.src;
      cheerVideo.load();
    }
    $('celebrateMessage').textContent = selectedClip.lines;
    return playCheerVideo();
  }
  $('replayCheer').addEventListener('click', () => {
    try { cheerVideo.currentTime = 0; } catch (_) {}
    $('replayCheer').hidden = true;
    playCheerVideo();
  });
  cheerVideo.addEventListener('ended', () => {
    if (!dialog.open || !selectedClip) return;
    $('replayCheer').textContent = '↺ Replay the cheer';
    $('replayCheer').hidden = false;
  });
  cheerVideo.addEventListener('error', () => {
    if (!dialog.open || !selectedClip) return;
    stopCheerVideo();
    selectedClip = null;
    $('celebrateMessage').textContent = 'PAW-some, Tyler! You did it!';
    cheerSound();
  });
  const fields = ['setHours', 'setMinutes', 'setSeconds', 'setHundredths'].map($);
  const digits = ['hours', 'minutes', 'seconds', 'hundredths'].map($);
  const tabs = [$('stopwatchTab'), $('timerTab')];
  const presets = Array.from(document.querySelectorAll('[data-seconds]'));
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify({ ...clocks, mode, sound, videosEnabled, lastCheerId: lastClipId })); } catch (_) {}
  }
  function unlockSound() {
    if (!sound) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!audio) audio = new Audio();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch (_) {}
  }
  function stopSound() {
    oscillators.forEach(node => { try { node.stop(); } catch (_) {} });
    oscillators = [];
  }
  function cheerSound() {
    if (!sound || !audio || audio.state !== 'running') return;
    stopSound();
    try {
      [659.25, 830.61, 987.77, 1318.51, 987.77, 1318.51].forEach((frequency, i) => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const at = audio.currentTime + i * .19;
        osc.type = 'sine'; osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(.11, at + .015);
        gain.gain.exponentialRampToValueAtTime(.001, at + .35);
        osc.connect(gain); gain.connect(audio.destination);
        osc.start(at); osc.stop(at + .37);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
        oscillators.push(osc);
      });
    } catch (_) {}
  }
  function syncFields() {
    C.format(clocks[mode].duration).forEach((n, i) => { fields[i].value = n; });
  }
  function controls() {
    const s = clocks[mode];
    document.body.dataset.mode = mode;
    tabs.forEach(tab => {
      const selected = tab.dataset.mode === mode;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    $('clockPanel').setAttribute('aria-labelledby', mode + 'Tab');
    $('clockTitle').textContent = mode === 'timer' ? 'Skye’s countdown' : 'Chase’s stopwatch';
    $('mission').textContent = mode === 'timer' ? 'Count down to a PAW-some finish!' : s.goal ? 'Count up to your target.' : 'Free run! See how high you can count.';
    $('setTitle').textContent = mode === 'timer' ? 'Set your countdown' : 'Set your target';
    $('timeLegend').textContent = mode === 'timer' ? 'Countdown duration' : 'Stopwatch target time';
    $('goalOption').hidden = mode === 'timer';
    $('goalEnabled').checked = s.goal;
    $('goalEnabled').disabled = s.running;
    $('timeFields').disabled = s.running || mode === 'stopwatch' && !s.goal;
    presets.forEach(button => { button.disabled = $('timeFields').disabled; });
    $('addMinuteBtn').hidden = mode !== 'timer';
    $('addMinuteBtn').disabled = C.value(s, Date.now()) >= C.MAX;
    $('startBtn').textContent = s.running ? 'Ⅱ Pause' : s.finished ? '▶ Start again' : s.value > 0 && (mode === 'stopwatch' || s.value < s.duration) ? '▶ Resume' : '▶ Start';
    $('clockStatus').textContent = s.running ? (mode === 'timer' ? 'Skye’s countdown is running!' : 'Chase’s stopwatch is running!') : s.finished ? 'Mission complete! Ready to go again?' : 'Ready for a time adventure!';
    $('setupHelp').textContent = mode === 'stopwatch' && !s.goal ? 'Turn on “Stop at target” to choose a finish time.' : s.running ? 'Pause to change the time.' : 'Changing the time resets this clock.';
    $('soundBtn').textContent = sound ? '🔊 Sound on' : '🔇 Sound off';
    $('soundBtn').setAttribute('aria-pressed', String(sound));
    $('videosEnabled').checked = videosEnabled;
    $('previewCheerBtn').hidden = videosEnabled && !availableClips().length;
    $('previewCheerBtn').textContent = videosEnabled ? '🎬 Preview cheers' : '⭐ Preview animation';
    $('previewCheerBtn').disabled = clocks.timer.running || clocks.stopwatch.running;
    $('progress').parentElement.hidden = mode === 'stopwatch' && !s.goal;
    for (const name of ['stopwatch', 'timer']) {
      $(name + 'Badge').textContent = clocks[name].running ? '● Running' : clocks[name].finished ? '✓ Finished' : name === 'timer' ? 'Count down' : 'Count up';
    }
  }
  function draw(now) {
    const s = clocks[mode];
    const amount = C.value(s, now);
    const formatted = C.format(amount, mode === 'timer');
    formatted.forEach((n, i) => { if (digits[i].textContent !== n) digits[i].textContent = n; });
    $('clock').setAttribute('aria-label', `${formatted[0]} hours, ${formatted[1]} minutes, ${formatted[2]} seconds, ${formatted[3]} hundredths`);
    const ratio = s.duration ? amount / s.duration : 0;
    $('progress').style.width = Math.min(100, Math.max(0, ratio * 100)) + '%';
  }
  function selectMode(next) {
    mode = next; syncFields(); controls(); draw(Date.now()); persist();
  }
  function applyFields() {
    if ($('timeFields').disabled) return true;
    const ns = fields.map(input => Number(input.value || 0));
    const max = [99, 59, 59, 99];
    const invalid = ns.findIndex((n, i) => !Number.isInteger(n) || n < 0 || n > max[i]);
    if (invalid !== -1) {
      $('clockStatus').textContent = `Use whole numbers: hours 0–99, minutes and seconds 0–59, hundredths 0–99.`;
      fields[invalid].focus(); return false;
    }
    const amount = ns[0] * 3600000 + ns[1] * 60000 + ns[2] * 1000 + ns[3] * 10;
    if (amount !== clocks[mode].duration) C.setDuration(clocks[mode], amount);
    syncFields(); controls(); draw(Date.now()); persist(); return true;
  }
  function start() {
    const s = clocks[mode];
    unlockSound();
    if (!s.running) preloadCheerVideo();
    if (s.running) {
      const now = Date.now();
      if (C.tick(s, now)) celebrations.push(mode); else C.pause(s, now);
    }
    else {
      if (!applyFields()) return;
      if (!C.start(s, Date.now())) { $('clockStatus').textContent = 'Choose a time greater than zero first.'; return; }
    }
    controls(); draw(Date.now()); persist();
  }
  function confetti() {
    const fragment = document.createDocumentFragment();
    const colors = ['#ff66b3', '#4e9dff', '#ffc94b', '#47cfbb', '#fff'];
    for (let i = 0; i < 54; i++) {
      const piece = document.createElement('i');
      piece.style.setProperty('--left', (i * 37 % 100) + '%');
      piece.style.setProperty('--duration', (2.1 + i % 7 * .2) + 's');
      piece.style.setProperty('--delay', (i % 13 * .12) + 's');
      piece.style.setProperty('--angle', (i * 43 % 360) + 'deg');
      piece.style.setProperty('--drift', (i % 2 ? 1 : -1) * (15 + i % 60) + 'px');
      piece.style.setProperty('--color', colors[i % colors.length]);
      fragment.appendChild(piece);
    }
    $('confetti').replaceChildren(fragment);
  }
  function showNextCelebration() {
    if (dialog.open || document.hidden || !celebrations.length) return;
    previewing = false;
    setCelebrationLabels(false);
    celebrationMode = celebrations.shift();
    selectMode(celebrationMode);
    const s = clocks[celebrationMode];
    $('celebrateMessage').textContent = celebrationMode === 'timer' ? 'Your timer reached zero! Skye and Chase are cheering!' : 'You reached your time! Skye and Chase are cheering!';
    $('finishTime').textContent = C.format(s.value).join(':');
    confetti();
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
    if (!chooseCheerVideo()) cheerSound();
    $('againBtn').focus();
  }
  function setCelebrationLabels(preview) {
    $('celebrateTitle').textContent = preview ? 'Skye & Chase cheer for Tyler!' : 'PAW-some, Tyler!';
    dialog.querySelector('.party-copy .eyebrow').textContent = preview ? 'CHEER TIME!' : 'MISSION COMPLETE!';
    $('finishTime').hidden = preview;
    $('againBtn').textContent = preview ? (videosEnabled ? 'Another cheer ▶' : '↺ Replay animation') : '▶ Play again';
    $('doneBtn').textContent = preview ? 'Back to clocks' : 'All done ✓';
  }
  $('previewCheerBtn').addEventListener('click', () => {
    if (clocks.timer.running || clocks.stopwatch.running) return;
    previewing = true; celebrationMode = null;
    setCelebrationLabels(true); confetti(); unlockSound();
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
    if (!chooseCheerVideo()) cheerSound();
    $('againBtn').focus();
  });
  function closeCelebration(replay) {
    if (previewing && replay) {
      stopSound();
      if (!chooseCheerVideo()) cheerSound();
      return;
    }
    previewing = false;
    setCelebrationLabels(false);
    const completed = celebrationMode;
    stopCheerVideo(); selectedClip = null;
    if (dialog.close) dialog.close(); else dialog.removeAttribute('open');
    $('confetti').replaceChildren(); stopSound(); celebrationMode = null;
    if (replay && completed) {
      selectMode(completed); C.reset(clocks[completed]); unlockSound(); C.start(clocks[completed], Date.now());
    }
    controls(); draw(Date.now()); persist();
    $('startBtn').focus();
    showNextCelebration();
  }
  function check(now) {
    let changed = false;
    for (const name of ['stopwatch', 'timer']) {
      if (C.tick(clocks[name], now)) { celebrations.push(name); changed = true; }
    }
    if (changed) { controls(); persist(); }
    showNextCelebration();
  }
  $('startBtn').addEventListener('click', start);
  $('resetBtn').addEventListener('click', () => { C.reset(clocks[mode]); controls(); syncFields(); draw(Date.now()); persist(); });
  $('goalEnabled').addEventListener('change', () => { clocks.stopwatch.goal = $('goalEnabled').checked; C.reset(clocks.stopwatch); controls(); draw(Date.now()); persist(); });
  fields.forEach(input => input.addEventListener('change', applyFields));
  presets.forEach(button => button.addEventListener('click', () => {
    C.setDuration(clocks[mode], Number(button.dataset.seconds) * 1000); syncFields(); controls(); draw(Date.now()); persist();
  }));
  $('addMinuteBtn').addEventListener('click', () => { C.addMinute(clocks.timer, Date.now()); syncFields(); controls(); draw(Date.now()); persist(); });
  $('videosEnabled').addEventListener('change', () => {
    videosEnabled = $('videosEnabled').checked;
    if (videosEnabled) preloadCheerVideo();
    else {
      stopCheerVideo(); selectedClip = null; preparedClip = null;
      cheerVideo.removeAttribute('src'); cheerVideo.load();
    }
    controls(); persist();
  });
  $('soundBtn').addEventListener('click', () => { sound = !sound; if (sound) unlockSound(); else stopSound(); controls(); persist(); });
  tabs.forEach(tab => {
    tab.addEventListener('click', () => selectMode(tab.dataset.mode));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[1] : tabs.find(t => t !== tab);
      selectMode(next.dataset.mode); next.focus();
    });
  });
  $('againBtn').addEventListener('click', () => closeCelebration(true));
  $('doneBtn').addEventListener('click', () => closeCelebration(false));
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeCelebration(false); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { check(Date.now()); controls(); draw(Date.now()); } });
  window.addEventListener('pageshow', () => { check(Date.now()); controls(); draw(Date.now()); });
  window.addEventListener('pagehide', () => { stopSound(); stopCheerVideo(); });
  let lastFrame = 0;
  function frame(now) {
    if (!document.hidden && now - lastFrame >= 15) { const time = Date.now(); check(time); draw(time); lastFrame = now; }
    requestAnimationFrame(frame);
  }
  setInterval(() => { check(Date.now()); }, 250);
  selectMode(mode); preloadCheerVideo(); check(Date.now()); requestAnimationFrame(frame);
})();
