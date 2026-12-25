// Game sound from recorded effects (ElevenLabs SFX via fal, see docs/ASSETS.md). The engine is three
// steady loops (idle 800, mid 3000, high 5500 rpm), each pitched by the real rpm and cross-faded, then
// shaped by torque and exhaust. Ground, water, mud and wind loops follow the driving. A loop is fetched the
// first time it is needed, so a car without nitrous or a big turbo never even loads those clips (L030).
// Every clip is levelled by its own loudness when loaded.
import { drivingMix, smoothLoop } from './mix.js';

const ENGINE = [{ name: 'engine-idle', rpm: 800 }, { name: 'engine-mid', rpm: 3000 }, { name: 'engine-high', rpm: 5500 }];
const FIRST = [...ENGINE.map((e) => e.name), 'start', 'land', 'tire-roll', 'wind'];
const ONE_SHOTS = ['start', 'land', 'turbo', 'engine-blow', 'tire-burst', 'plunge'];
const TARGET_RMS = 0.12;
const AUDIBLE = 0.01;

// Every loop the drive can ask for: its clip and which bus it plays on.
const LOOPS = {
  'sand-roost': { clip: 'sand-roost', bus: 'pan' }, 'tire-roll': { clip: 'tire-roll' }, wind: { clip: 'wind' },
  scrub: { clip: 'tire-roll', bus: 'rubber' }, gravel: { clip: 'gravel' }, water: { clip: 'water', bus: 'pan' }, mud: { clip: 'mud', bus: 'mudTone' },
  stream: { clip: 'stream' }, winch: { clip: 'winch' }, boil: { clip: 'boil' }, 'rim-scrape': { clip: 'rim-scrape' },
  airdown: { clip: 'airdown', bus: 'air' }, // only the pressure buttons and a tyre emptying: this hiss sounds like nitrous
  nitro: { clip: 'nitro' }, spool: { clip: 'wind', bus: 'whistle' },
};

export function createSound(context = null) {
  let ctx = null, engFilter, lastBlowoff = -10, lastPlunge = -10, lastScrape = -10;
  const bus = {}, buf = {}, level = {}, loops = {}, starts = {}, asked = {};

  function load(name) {
    return asked[name] ||= (async () => {
      const res = await fetch(`assets/audio/${name}.mp3`);
      const data = await ctx.decodeAudioData(await res.arrayBuffer());
      const ch = data.getChannelData(0);
      let sum = 0;
      for (let i = 0; i < ch.length; i += 4) sum += ch[i] * ch[i];
      level[name] = Math.min(4, TARGET_RMS / Math.max(1e-4, Math.sqrt(sum / (ch.length / 4))));
      if (!ONE_SHOTS.includes(name)) starts[name] = smoothLoop(data);
      buf[name] = data;
    })();
  }

  function loop(clip, out, key = clip) {
    const src = ctx.createBufferSource();
    src.buffer = buf[clip]; src.loop = true;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(g).connect(out);
    src.loopStart = starts[clip];
    src.start(0, src.loopStart + Math.random() * (buf[clip].duration - src.loopStart));
    loops[key] = { src, g };
    level[key] = level[clip];
  }

  // One-shot; cut: low-pass in Hz, so nothing sharp and hissing comes through.
  function play(name, vol = 1, rate = 1, cut = 0, len = 0) { // len: seconds of the clip to use
    if (!ctx) return;
    if (!buf[name]) { load(name).catch(() => {}); return; } // ready for the next time
    const src = ctx.createBufferSource();
    src.buffer = buf[name]; src.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = vol * level[name];
    let out = src;
    if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; out = src.connect(f); }
    out.connect(g).connect(bus.master);
    src.start();
    if (len) { g.gain.setTargetAtTime(0, ctx.currentTime + len, len / 3); src.stop(ctx.currentTime + len * 3); }
  }

  function filter(type, freq, q, to) {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    f.connect(to);
    return f;
  }

  async function start() {
    if (ctx) { ctx.resume?.(); return; }
    const AC = globalThis.window?.AudioContext || globalThis.window?.webkitAudioContext;
    if (!AC && !context) return;
    ctx = context ?? new AC();
    const comp = ctx.createDynamicsCompressor(); // keeps loud moments from clipping on phone speakers
    const output = ctx.createGain();
    output.gain.value = 0.72; // reserve headroom for simultaneous landing, exhaust and water
    comp.connect(output).connect(ctx.destination);
    bus.master = ctx.createGain(); bus.master.gain.value = 0.9;
    bus.master.connect(comp);
    engFilter = filter('lowpass', 2000, 0.7, bus.master);
    bus.tone = filter('peaking', 150, 0.9, engFilter);
    bus.engine = ctx.createGain(); bus.engine.gain.value = 0;
    bus.engine.connect(bus.tone);
    bus.pan = ctx.createStereoPanner();
    bus.pan.connect(bus.master);
    bus.rubber = filter('bandpass', 900, 11, bus.pan); // resonance of slipping rubber
    bus.mudTone = filter('lowpass', 1500, 0.7, bus.pan);
    bus.air = filter('lowpass', 2600, 0.7, bus.master);
    bus.whistle = filter('bandpass', 1800, 6, bus.master);
    try {
      await Promise.all(FIRST.map(load));
    } catch (e) {
      console.warn('sound load failed', e);
      return;
    }
    for (const n of ['tire-burst', 'rim-scrape']) load(n).catch(() => {}); // layers of a crash, ready before the first one
    for (const e of ENGINE) loop(e.name, bus.engine);
    play('start', 0.9);
    bus.engine.gain.setTargetAtTime(1, ctx.currentTime + 1.2, 0.3);
  }

  const set = (param, v, k = 0.06) => param.setTargetAtTime(v, ctx.currentTime, k);
  // Loudness of a loop now; the first time it should be heard, its clip is fetched and started.
  function vol(name, v, k, rate) {
    const l = loops[name];
    if (!l) {
      const d = LOOPS[name];
      if (v > AUDIBLE && !asked[`loop:${name}`]) asked[`loop:${name}`] = load(d.clip).then(() => loop(d.clip, bus[d.bus || 'master'], name)).catch(() => {});
      return;
    }
    set(l.g.gain, v * level[name], k);
    if (rate) set(l.src.playbackRate, rate, 0.1);
  }

  return {
    start,
    suspend() { ctx?.suspend(); },
    resume() { ctx?.resume(); },
    // info: { paused, volume, airing (pressure buttons in use), stream (0..1, how near running water is) }
    update(state, spec, info) {
      if (!ctx || !loops['engine-idle']) return;
      const rpm = state.rpm;
      const mix = drivingMix(state, spec);
      set(bus.master.gain, (info.paused ? 0.12 : 0.9) * (info.volume ?? 1), 0.12);
      set(bus.tone.frequency, 115 + rpm * 0.045);
      set(bus.tone.gain, mix.resonance);
      set(bus.pan.pan, mix.pan);
      // Cross-fade the three engine loops by rpm (equal power) and pitch each to the real rpm; a V6 sings
      // higher and a big V8 lower (engine.tone).
      const off = state.engineDead || state.engineOn === false; // blown or stalled: silent
      for (let i = 0; i < ENGINE.length; i++) {
        const e = ENGINE[i], lo = ENGINE[i - 1]?.rpm, hi = ENGINE[i + 1]?.rpm;
        let w = 1;
        if (lo !== undefined && rpm < e.rpm) w = Math.max(0, (rpm - lo) / (e.rpm - lo));
        if (hi !== undefined && rpm > e.rpm) w = Math.max(0, (hi - rpm) / (hi - e.rpm));
        vol(e.name, Math.sin((w * Math.PI) / 2) * mix.engine * (off ? 0 : 1), off ? 0.4 : 0.05);
        set(loops[e.name].src.playbackRate, Math.min(1.7, Math.max(0.6, (rpm / e.rpm) * (spec.engine.tone || 1))), 0.04);
      }
      set(engFilter.frequency, mix.cutoff, 0.08);
      set(bus.rubber.frequency, 780 + mix.scrub * 620);
      set(bus.whistle.frequency, mix.spoolHz, 0.1);
      vol('spool', mix.spool, 0.15);
      vol('scrub', mix.scrub * 1.6);
      vol('sand-roost', mix.roost, 0.08, 0.72 + 0.3 * mix.roost);
      vol('tire-roll', mix.roll, 0.1, mix.rollRate);
      vol('gravel', mix.gravel, 0.1, 0.8 + 0.35 * mix.gravel);
      vol('mud', mix.mud, 0.1, 0.75 + 0.3 * mix.mud);
      vol('water', mix.splash, 0.12, 0.8 + 0.35 * mix.splash);
      vol('wind', mix.wind, 0.25);
      vol('stream', info.stream || 0, 0.5);
      vol('winch', state.winching ? 0.55 : 0, 0.08, 1 - 0.2 * (state.winchLoad || 0));
      vol('nitro', state.nitroOn ? 0.8 : 0, 0.05);
      vol('boil', state.steam * 0.5, 0.2);
      const emptying = state.wheels.some((w) => w.burst && w.flat < 1);
      vol('airdown', emptying ? 0.7 : info.airing ? 0.45 : 0, 0.05);
      let rim = 0;
      for (const w of state.wheels) if (w.rim && w.grounded) rim = Math.max(rim, Math.min(1, Math.abs(w.omega * w.radius) / 8));
      vol('rim-scrape', rim * (state.surface ? 0.9 : 0.35), 0.06, 0.8 + rim * 0.4);
    },
    event(name, strength = 1, spec = null) {
      if (!ctx) return;
      // No gear-change sound: the owner found it annoying (L008); the rpm drop is the cue.
      // The boost release is a dull breath, and only the big turbo has one: a sharp one sounds like nitrous (L030).
      if (name === 'blowoff' && spec?.build?.turbo === 'big' && ctx.currentTime - lastBlowoff > 6) { lastBlowoff = ctx.currentTime; play('turbo', 0.16, 0.6, 1100); }
      if (name === 'landed') play('land', 0.2 + 0.85 * strength, 1.16 - 0.38 * strength);
      // A crash is a deep thump, a bang and a crunch of steel, all from the recordings and all without hiss (L030).
      if (name === 'crash') { const s = Math.min(1, strength); play('land', 0.6 + 0.6 * s, 0.85 - 0.25 * s, 1800); play('tire-burst', 0.25 + 0.75 * s, 0.62 - 0.12 * s, 1900, 0.35); play('rim-scrape', 0.3 + 0.7 * s, 0.7, 2200, 0.16 + 0.3 * s); }
      if (name === 'thud') play('land', 0.4 + 0.6 * Math.min(1, strength), 0.72, 1500);
      if (name === 'scrape' && ctx.currentTime - lastScrape > 0.3) { lastScrape = ctx.currentTime; play('rim-scrape', 0.35, 0.8, 2000, 0.2); }
      if (name === 'plunge' && ctx.currentTime - lastPlunge > 2) { lastPlunge = ctx.currentTime; play('plunge', 0.3 + 0.7 * strength, 1.1 - 0.25 * strength); }
      if (name === 'engine-blown') play('engine-blow', 1.2);
      if (name.startsWith('burst:')) play('tire-burst', 1.1);
    },
  };
}
