/* Procedural Web Audio natural soundscape (zero external audio dependencies). */
(() => {
  'use strict';
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let master = null;
  let windFilter = null;
  let windGain = null;
  let rainFilter = null;
  let rainGain = null;
  let pulseTimer = null;
  let enabled = false;
  let latestState = { weather: { rain: 0, snow: 0 }, timeOfDay: 'day', position: 8 };

  function buildNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      b3 = 0.850 * b3 + white * 0.070;
      data[i] = (b0 + b1 + b2 + b3 + white * 0.04) * 0.16;
    }
    return buffer;
  }

  function ensureGraph() {
    if (!AudioCtx) return false;
    if (!ctx) {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      const buffer = buildNoiseBuffer(ctx);

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buffer;
      windSrc.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 0.8;
      windGain = ctx.createGain();
      windGain.gain.value = 0.25;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = buffer;
      rainSrc.loop = true;
      rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1450;
      rainFilter.Q.value = 0.65;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();
    }
    return true;
  }

  function playTone(freq, duration = 0.5, volume = 0.04, type = 'sine') {
    if (!ctx || !master || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function scheduleAmbience() {
    clearTimeout(pulseTimer);
    if (!enabled) return;
    const delay = 1400 + Math.random() * 2200;
    pulseTimer = setTimeout(() => {
      if (!enabled || document.hidden) return;
      const { weather, timeOfDay, position } = latestState;
      if (weather.rain > 0.15) {
        // Gentle water drop ping
        const dropFreq = 520 + Math.random() * 680;
        playTone(dropFreq, 0.16, 0.024 * Math.min(1, weather.rain + 0.3), 'sine');
      } else if (timeOfDay === 'night') {
        // Soft pentatonic night bell / summer cricket pulse
        if (position >= 8 && position <= 14 && Math.random() > 0.45) {
          playTone(3400 + Math.random() * 300, 0.12, 0.009, 'triangle');
        } else {
          const pentatonic = [293.66, 329.63, 392.0, 440.0, 523.25];
          playTone(pentatonic[Math.floor(Math.random() * pentatonic.length)], 1.2, 0.018, 'sine');
        }
      } else if (weather.snow < 0.1) {
        // Daytime soft wind chime over rice fields
        const notes = [392.0, 440.0, 523.25, 587.33];
        if (Math.random() > 0.4) {
          playTone(notes[Math.floor(Math.random() * notes.length)], 0.9, 0.014, 'sine');
        }
      }
      scheduleAmbience();
    }, delay);
  }

  function applyState() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const { weather, timeOfDay, position } = latestState;
    const snow = weather.snow || 0;
    const rain = weather.rain || 0;
    const windFreq = snow > 0.1 ? 520 : timeOfDay === 'night' ? 250 : 320 + (position / 23) * 140;
    const windLevel = snow > 0.1 ? 0.16 : 0.24 + (1 - Math.abs(position - 12) / 14) * 0.08;
    windFilter.frequency.setTargetAtTime(windFreq, now, 0.35);
    windGain.gain.setTargetAtTime(windLevel, now, 0.35);
    rainGain.gain.setTargetAtTime(rain * 0.42, now, 0.35);
  }

  function setEnabled(next) {
    if (!ensureGraph()) return false;
    enabled = Boolean(next);
    if (enabled) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      master.gain.setTargetAtTime(0.45, ctx.currentTime, 0.25);
      applyState();
      scheduleAmbience();
    } else {
      clearTimeout(pulseTimer);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.18);
    }
    return enabled;
  }

  function update(state) {
    latestState = { ...latestState, ...state };
    if (enabled) applyState();
  }

  function playActionCue(phase) {
    if (!enabled || !ctx) return;
    const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 329.63];
    const base = scale[phase % scale.length];
    playTone(base, 0.35, 0.045, 'sine');
    setTimeout(() => playTone(base * 1.5, 0.55, 0.032, 'sine'), 110);
  }

  window.FarmSoundscape = {
    isSupported: () => Boolean(AudioCtx),
    isEnabled: () => enabled,
    toggle: () => setEnabled(!enabled),
    setEnabled,
    update,
    playActionCue
  };
})();
