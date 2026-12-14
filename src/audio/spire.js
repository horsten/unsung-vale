// Cathedral resonance of the eight Tuning Spires.
//
// Inside an untuned spire's zone of silence the world's music is muffled behind a wall, so
// the tuning ritual owns the entire acoustic stage — until the final ring breaks the silence
// and Scott Buckley's 'Victor Lux' (triumph.ogg, in C major / G) floods across the court.
//
// Each of the eight spires climbs its own harmonic ladder (4 notes at the Petal Court up to
// 8 notes across three octaves at the Crown), built so that:
//   1. Raising the blade wakes a subterranean stone-pedestal fifth and a faint blade hum.
//   2. Each closing ring carries an airy converging harmonic whisper at its target pitch.
//   3. Striking a ring sounds a monumental stone-bronze-and-crystal voice AND locks that
//      note into a living, breathing chord humming inside the spire shaft, opening brighter
//      with every voice restored.
//   4. Missing a ring fractures the whisper in a sagging, hollow dissonance without losing
//      the voices already locked in.
//   5. The final strike swells the accumulated shaft chord wide open into a grand C-major /
//      G-anchored cathedral release that hands seamlessly into 'Victor Lux'.

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Exact note count per spire matches Tuning.begin: 4 + min(4, ceil(index / 2)) -> 4,5,5,6,6,7,7,8.
export const SPIRE_LADDERS = {
  // 0: Petal Court (4 notes) — pure open C major horn/cathedral chord: C3 - G3 - E4 - C5
  petal: [48, 55.02, 63.94, 72],
  // 1: Cantor's Rise (5 notes) — sacred Fmaj9 choir ascent: F3 - C4 - G4 - A4 - E5
  cantor: [53, 60.02, 67.04, 68.94, 75.96],
  // 2: The Choir (5 notes) — full inner-Vale C(add9) heart chord: C3 - G3 - D4 - E4 - G4
  choir: [48, 55.02, 62.04, 63.94, 67.02],
  // 3: Lantern Court (6 notes) — warm golden G fifths & triad: G2 - D3 - G3 - B3 - D4 - G4
  east: [43, 50.02, 55, 58.94, 62.02, 67],
  // 4: Reed Court (6 notes) — watery A minor lifting into Cmaj7: A2 - E3 - C4 - G4 - B4 - E5
  south3: [45, 52.02, 60, 67.02, 70.94, 75.94],
  // 5: Aurel Court (7 notes) — seven stacked golden Lydian fifths: F2 - C3 - G3 - D4 - A4 - E5 - G5
  aurel: [41, 48.02, 55.04, 62.06, 69.08, 76.1, 79.02],
  // 6: Orchard Court (7 notes) — pastoral C6/9 blossom: C3 - G3 - E4 - G4 - A4 - D5 - E5
  south1: [48, 55.02, 63.94, 67.02, 68.96, 74.04, 75.94],
  // 7: The Crown (8 notes) — three-octave cathedral harmonic series: C2 - G2 - C3 - G3 - D4 - E4 - G4 - C5
  crown: [36, 43.02, 48, 55.02, 62.04, 63.94, 67.02, 72],
};

const GATE_HZ = 196.5;   // trial_gate.ogg (1:3:5 harmonic chime, G3 +4c)
const PICKUP_HZ = 2795.3; // pickup_1.ogg (glockenspiel F7 +1c)
const GONG_A3_HZ = 220.0; // trial_begin.ogg low A3 partial

function noteFor(spireId, beatIdx) {
  const ladder = SPIRE_LADDERS[spireId] ?? SPIRE_LADDERS.petal;
  if (beatIdx < ladder.length) return ladder[beatIdx];
  const extra = beatIdx - ladder.length + 1;
  return ladder[ladder.length - 1] + 12 * extra;
}

export function createSpirePlayer(audio) {
  let dryBus = null, wetBus = null;
  let session = null;

  function ensureBuses() {
    if (dryBus || !audio.ready) return;
    const c = audio.ctx;
    const makeLim = (threshold, gainOut) => {
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = threshold;
      comp.knee.value = 12;
      comp.ratio.value = 5;
      comp.attack.value = 0.003;
      comp.release.value = 0.22;
      const post = c.createGain();
      post.gain.value = gainOut;
      comp.connect(post);
      return { in: comp, out: post };
    };
    const d = makeLim(-7.5, 0.72);
    d.out.connect(audio.sfxBus);
    dryBus = d.in;
    if (audio.reverbSend) {
      const w = makeLim(-9.5, 0.58);
      w.out.connect(audio.reverbSend);
      wetBus = w.in;
    }
  }

  function stopWhisper(s, fadeSec = 0.035) {
    if (!s?.whisper || !audio.ready) return;
    const w = s.whisper;
    s.whisper = null;
    const now = audio.ctx.currentTime;
    try {
      w.gain.gain.cancelScheduledValues(now);
      w.gain.gain.setValueAtTime(Math.max(0.0001, w.gain.gain.value), now);
      w.gain.gain.linearRampToValueAtTime(0, now + fadeSec);
      for (const o of w.oscs) o.stop(now + fadeSec + 0.02);
    } catch { /* already stopped */ }
  }

  function closeSession(fadeSec = 0.5) {
    if (!session) return;
    const s = session;
    session = null;
    stopWhisper(s, 0.04);
    for (const id of s.timers) clearTimeout(id);
    if (!audio.ready) return;
    const now = audio.ctx.currentTime;
    try {
      s.droneGain.gain.cancelScheduledValues(now);
      s.droneGain.gain.setValueAtTime(Math.max(0.0001, s.droneGain.gain.value), now);
      s.droneGain.gain.exponentialRampToValueAtTime(0.0005, now + fadeSec);
      s.droneGain.gain.linearRampToValueAtTime(0, now + fadeSec + 0.05);
    } catch { /* ok */ }
    setTimeout(() => {
      for (const o of s.oscs) { try { o.stop(); } catch { /* ok */ } }
      try { s.droneOut.disconnect(); s.droneWet?.disconnect(); } catch { /* ok */ }
    }, (fadeSec + 0.15) * 1000);
  }

  // Starts the deep pedestal breath + faint tuning-fork blade shimmer when the hero raises his sword.
  function beginSession(spireId, total) {
    closeSession(0.2);
    if (!audio.ready || audio.ctx.state !== 'running') return;
    ensureBuses();
    const c = audio.ctx, now = c.currentTime;

    const droneFilter = c.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(240, now);
    droneFilter.Q.value = 0.85;

    const droneGain = c.createGain();
    droneGain.gain.setValueAtTime(0.0001, now);
    droneGain.gain.linearRampToValueAtTime(0.11, now + 0.75);

    const droneOut = c.createGain();
    droneOut.gain.value = 1.0;

    droneFilter.connect(droneGain);
    droneGain.connect(droneOut);
    droneOut.connect(dryBus ?? audio.sfxBus);

    let droneWet = null;
    if (wetBus || audio.reverbSend) {
      droneWet = c.createGain();
      droneWet.gain.value = 0.62;
      droneOut.connect(droneWet);
      droneWet.connect(wetBus ?? audio.reverbSend);
    }

    const s = {
      spireId,
      total: total ?? 4,
      locked: 0,
      droneFilter,
      droneGain,
      droneOut,
      droneWet,
      oscs: [],
      timers: [],
      whisper: null,
    };
    session = s;

    // Subterranean pedestal fifth anchored to this spire's root (clamped in deep C2..C3 register).
    const firstMidi = noteFor(spireId, 0);
    const subMidi = firstMidi >= 48 ? firstMidi - 12 : firstMidi;
    const subHz = midiHz(subMidi);
    for (const [ratio, amp, type, detuneHz] of [
      [1.0, 0.42, 'sine', 0],
      [1.0, 0.16, 'triangle', 0.32],
      [1.498, 0.22, 'sine', -0.25],
      [2.0, 0.14, 'triangle', 0.45],
    ]) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(subHz * ratio + detuneHz, now);
      const g = c.createGain();
      g.gain.value = amp;
      o.connect(g);
      g.connect(droneFilter);
      o.start(now);
      s.oscs.push(o);
    }

    // Subtle crystalline hum as the hero raises the last note on his blade.
    const bladeHz = midiHz(firstMidi < 52 ? firstMidi + 24 : firstMidi + 12);
    strikePartialBurst(bladeHz, { volume: 0.085, attack: 0.16, tau: 0.55, wet: 0.72, pure: true });
  }

  function addLockedVoice(s, midi, beat, total) {
    if (!s || !audio.ready || audio.ctx.state !== 'running') return;
    const c = audio.ctx, now = c.currentTime;
    const freq = midiHz(midi);
    s.locked = beat;
    const progress = Math.min(1, beat / Math.max(1, total));

    // Keep total drone level balanced while widening richness as voices stack up the shaft.
    const voiceScale = 0.30 / Math.pow(1 + beat * 0.55, 0.48);
    for (const [ratio, amp, type, beatHz] of [
      [1.0, 0.52 * voiceScale, 'sine', 0],
      [1.0, 0.24 * voiceScale, 'triangle', 0.42],
      [2.0, 0.16 * voiceScale, 'sine', -0.35],
    ]) {
      const f = freq * ratio + beatHz;
      if (f >= c.sampleRate * 0.44) continue;
      const o = c.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, now);
      const g = c.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.18);
      o.connect(g);
      g.connect(s.droneFilter);
      o.start(now);
      s.oscs.push(o);
    }

    // Open the shaft filter higher and lift presence with every locked ring.
    const cutoff = 320 * Math.pow(7.8, progress); // 320 Hz -> ~2500 Hz
    s.droneFilter.frequency.cancelScheduledValues(now);
    s.droneFilter.frequency.setTargetAtTime(cutoff, now, 0.18);
    s.droneGain.gain.cancelScheduledValues(now);
    s.droneGain.gain.setTargetAtTime(0.13 + 0.13 * progress, now, 0.16);
  }

  // Airy converging shimmer while a golden ring closes inward toward the spire shaft.
  function startRingWhisper(s, midi, period) {
    if (!s || !audio.ready || audio.ctx.state !== 'running') return;
    stopWhisper(s, 0.025);
    const c = audio.ctx, now = c.currentTime;
    const freq = midiHz(midi < 48 ? midi + 12 : midi);
    const dur = Math.max(0.45, period ?? 1.0);

    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq * 1.6, now);
    bp.frequency.exponentialRampToValueAtTime(Math.min(6000, freq * 3.2), now + dur);
    bp.Q.value = 3.2;

    const wg = c.createGain();
    wg.gain.setValueAtTime(0.0001, now);
    wg.gain.linearRampToValueAtTime(0.032, now + dur * 0.65);
    wg.gain.linearRampToValueAtTime(0.072, now + dur);
    wg.gain.linearRampToValueAtTime(0, now + dur + 0.22);

    bp.connect(wg);
    wg.connect(dryBus ?? audio.sfxBus);
    if (wetBus || audio.reverbSend) {
      const ww = c.createGain();
      ww.gain.value = 0.65;
      wg.connect(ww);
      ww.connect(wetBus ?? audio.reverbSend);
    }

    const oscs = [];
    for (const [ratio, type, det] of [[1.0, 'sine', 0], [2.0, 'triangle', 0.9], [3.0, 'sine', -0.7]]) {
      const f = freq * ratio + det;
      if (f >= c.sampleRate * 0.44) continue;
      const o = c.createOscillator();
      o.type = type;
      // Subtle inward pitch focus (+18c -> 0c) that locks into tune right as the ring meets the shaft.
      o.frequency.setValueAtTime(f * 1.0105, now);
      o.frequency.exponentialRampToValueAtTime(f, now + dur);
      o.connect(bp);
      o.start(now);
      o.stop(now + dur + 0.25);
      oscs.push(o);
    }
    s.whisper = { gain: wg, oscs };
  }

  function strikePartialBurst(freq, opts = {}) {
    if (!audio.ready || audio.ctx.state !== 'running') return;
    ensureBuses();
    const c = audio.ctx, t0 = c.currentTime + (opts.delay ?? 0);
    const level = opts.volume ?? 0.24;
    if (level < 0.002) return;

    const out = c.createGain();
    out.gain.value = level;

    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(9000, freq * (opts.perfect ? 16 : 12));
    lp.Q.value = 0.75;

    if (opts.pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = opts.pan;
      lp.connect(p);
      p.connect(out);
    } else {
      lp.connect(out);
    }

    out.connect(dryBus ?? audio.sfxBus);
    let wetGain = null;
    const wetAmt = opts.wet ?? 0.65;
    if (wetAmt > 0 && (wetBus || audio.reverbSend)) {
      wetGain = c.createGain();
      wetGain.gain.value = wetAmt;
      out.connect(wetGain);
      wetGain.connect(wetBus ?? audio.reverbSend);
    }

    // Monumental stone-bronze-and-crystal spire partial profile:
    // deeper architectural pedestal weight (0.5x + 1.0x sine/triangle choir) + pure fifth (1.498x)
    // + singing crystal upper partials (2x, 3x, 4x, plus 5x/6x radiance on perfect hits).
    const modes = opts.pure
      ? [
          { r: 1.0, a: 0.55, tau: opts.tau ?? 0.6, type: 'sine', beat: 0 },
          { r: 2.0, a: 0.25, tau: (opts.tau ?? 0.6) * 0.75, type: 'sine', beat: 0.5 },
          { r: 3.0, a: 0.12, tau: (opts.tau ?? 0.6) * 0.5, type: 'sine', beat: 0 },
        ]
      : [
          { r: 0.5, a: 0.30, tau: 0.92, type: 'sine', beat: 0 },
          { r: 1.0, a: 0.54, tau: 1.05, type: 'sine', beat: 0 },
          { r: 1.0, a: 0.22, tau: 0.95, type: 'triangle', beat: 0.48 },
          { r: 1.498, a: 0.18, tau: 0.74, type: 'sine', beat: 0 },
          { r: 2.0, a: 0.28, tau: 0.72, type: 'sine', beat: -0.6 },
          { r: 2.997, a: 0.14, tau: 0.48, type: 'sine', beat: 0 },
          { r: 4.0, a: 0.08, tau: 0.34, type: 'sine', beat: 0 },
          ...(opts.perfect
            ? [
                { r: 4.99, a: 0.085, tau: 0.42, type: 'sine', beat: 0.8 },
                { r: 6.0, a: 0.06, tau: 0.32, type: 'sine', beat: 0 },
              ]
            : []),
        ];

    const atk = opts.attack ?? 0.005;
    const sustain = opts.sustain ?? 1.0;
    const nyquist = c.sampleRate * 0.44;
    let longest = null, maxStop = 0;

    for (const m of modes) {
      const f = freq * m.r + m.beat;
      if (f >= nyquist) continue;
      const o = c.createOscillator();
      o.type = m.type;
      o.frequency.setValueAtTime(f, t0);

      const tau = m.tau * sustain;
      const tPeak = t0 + atk;
      const stopAt = tPeak + Math.min(7.5, tau * 6.2);
      const tFade = stopAt - 0.04;

      const g = c.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(m.a, tPeak);
      g.gain.setTargetAtTime(0, tPeak, tau);
      g.gain.setValueAtTime(m.a * Math.exp(-(tFade - tPeak) / tau), tFade);
      g.gain.linearRampToValueAtTime(0, stopAt);

      o.connect(g);
      g.connect(lp);
      o.start(t0);
      o.stop(stopAt);
      if (stopAt > maxStop) { maxStop = stopAt; longest = o; }
    }

    // Tactile blade-meets-spire crystalline ring transient + pitch-locked CC0 chime/gong layers.
    if (!opts.pure) {
      for (const [ratio, pk, dur] of [[5.12, 0.085, 0.05], [7.45, 0.05, 0.03]]) {
        const f = freq * ratio;
        if (f >= nyquist) continue;
        const o = c.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t0);
        const g = c.createGain();
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(pk, t0 + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        g.gain.linearRampToValueAtTime(0, t0 + dur + 0.008);
        o.connect(g);
        g.connect(lp);
        o.start(t0);
        o.stop(t0 + dur + 0.01);
      }

      const playSample = (key, baseHz, mult, gainVal, minR, maxR) => {
        const rate = (freq * mult) / baseHz;
        const entry = audio.manifest?.sfx?.[key];
        if (!entry || rate < minR || rate > maxR) return;
        const file = Array.isArray(entry) ? entry[0] : entry;
        const run = (buf) => {
          if (!buf) return;
          const ts = Math.max(t0, c.currentTime);
          const src = c.createBufferSource();
          src.buffer = buf;
          src.playbackRate.setValueAtTime(rate, ts);
          const sg = c.createGain();
          sg.gain.setValueAtTime(0, ts);
          sg.gain.linearRampToValueAtTime(gainVal, ts + 0.003);
          src.connect(sg);
          sg.connect(lp);
          src.start(ts);
        };
        const cached = audio.buffers?.get(file);
        if (cached) run(cached);
        else audio._load(file).then(run);
      };

      const octaveUp = freq < 120 ? 2 : 1;
      playSample('trial_gate', GATE_HZ, octaveUp, 0.55, 0.48, 3.5);
      if (freq <= 300) playSample('trial_begin', GONG_A3_HZ, octaveUp, 0.22, 0.5, 1.6);
      if (opts.perfect) playSample('pickup', PICKUP_HZ, 4 * octaveUp, 0.28, 0.42, 2.0);
    }

    if (longest) {
      longest.onended = () => {
        try { out.disconnect(); wetGain?.disconnect(); } catch { /* ok */ }
      };
    }
  }

  // Hollow fractured ring break on a missed beat; dims the shaft drone briefly without wiping it.
  function strikeMiss(s, midi) {
    if (!audio.ready || audio.ctx.state !== 'running') return;
    ensureBuses();
    stopWhisper(s, 0.015);
    const c = audio.ctx, t0 = c.currentTime;
    const freq = midiHz(midi < 48 ? midi + 12 : midi);

    if (s) {
      const curCut = s.droneFilter.frequency.value;
      s.droneFilter.frequency.cancelScheduledValues(t0);
      s.droneFilter.frequency.setTargetAtTime(190, t0, 0.05);
      s.droneFilter.frequency.setTargetAtTime(Math.max(240, curCut), t0 + 0.35, 0.25);
    }

    const out = c.createGain();
    out.gain.value = 0.23;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, t0);
    lp.frequency.exponentialRampToValueAtTime(520, t0 + 0.55);
    lp.connect(out);
    out.connect(dryBus ?? audio.sfxBus);

    let wetGain = null;
    if (wetBus || audio.reverbSend) {
      wetGain = c.createGain();
      wetGain.gain.value = 0.28;
      out.connect(wetGain);
      wetGain.connect(wetBus ?? audio.reverbSend);
    }

    let first = null;
    for (const [r, amp, tau, sag, type] of [
      [0.97, 0.38, 0.26, 0.91, 'sine'],
      [1.035, 0.32, 0.23, 0.89, 'triangle'],
      [1.39, 0.30, 0.20, 0.88, 'sine'],
      [2.08, 0.18, 0.12, 0.86, 'triangle'],
    ]) {
      const f = freq * r;
      if (f >= c.sampleRate * 0.44) continue;
      const o = c.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, t0);
      o.frequency.exponentialRampToValueAtTime(f * sag, t0 + 0.5);
      const tPeak = t0 + 0.003, stopAt = tPeak + tau * 5.0, tFade = stopAt - 0.025;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(amp, tPeak);
      g.gain.setTargetAtTime(0, tPeak, tau);
      g.gain.setValueAtTime(amp * Math.exp(-(tFade - tPeak) / tau), tFade);
      g.gain.linearRampToValueAtTime(0, stopAt);
      o.connect(g);
      g.connect(lp);
      o.start(t0);
      o.stop(stopAt);
      if (!first) first = o;
    }
    if (first) first.onended = () => { try { out.disconnect(); wetGain?.disconnect(); } catch { /* ok */ } };

    if (audio.manifest?.sfx?.trial_fail) {
      audio.sfx('trial_fail', { volume: 0.22, pitch: Math.max(0.65, Math.min(1.15, freq / 320)), spread: 0.02, wet: 0.22 });
    }
  }

  // 0.85s culmination bridge after the final ring is struck: the accumulated shaft chord
  // surges upward in brightness and volume while shimmering harmonics race up the column to
  // ignite the apex crystal.
  function triggerAscend(spireId) {
    if (!audio.ready || audio.ctx.state !== 'running') return;
    ensureBuses();
    const c = audio.ctx, now = c.currentTime;

    if (session) {
      stopWhisper(session, 0.015);
      try {
        session.droneFilter.frequency.cancelScheduledValues(now);
        session.droneFilter.frequency.setTargetAtTime(7200, now, 0.24);
        session.droneGain.gain.cancelScheduledValues(now);
        session.droneGain.gain.setValueAtTime(Math.max(0.14, session.droneGain.gain.value), now);
        session.droneGain.gain.linearRampToValueAtTime(0.36, now + 0.82);
      } catch { /* ok */ }
    }

    // Rapid harmonic fuse racing up the spire faces toward the apex crystal (0.08s .. 0.72s).
    const ladder = SPIRE_LADDERS[spireId] ?? SPIRE_LADDERS.petal;
    const steps = Math.min(6, ladder.length);
    for (let i = 0; i < steps; i++) {
      const midi = ladder[ladder.length - steps + i];
      const frac = i / Math.max(1, steps - 1);
      strikePartialBurst(midiHz(midi < 48 ? midi + 12 : midi), {
        delay: 0.08 + frac * 0.62,
        volume: 0.11 + 0.06 * frac,
        pan: (i % 2 ? 1 : -1) * (0.28 - 0.14 * frac),
        attack: 0.018,
        tau: 0.55,
        wet: 0.74,
        pure: true,
      });
    }
  }

  // Grand cathedral chord release when the fuse ignites the apex crystal and g._tune(s) opens
  // the spire: accompanies the 3.2s helix climb to the sky-beam, crowns the apex at 3.2s, and
  // sustains a warm C-major aura all the way across the 6.2s flight + 1.3s return into Victor Lux.
  function triggerFinale() {
    if (!audio.ready || audio.ctx.state !== 'running') return;
    ensureBuses();
    const c = audio.ctx, now = c.currentTime;

    if (session) {
      const s = session;
      session = null;
      stopWhisper(s, 0.02);
      try {
        // Hold warm cathedral body under the camera ascent, then cross-fade gradually over the
        // entire 7.5s finale + return shot so there is never an abrupt drop before gameplay resumes.
        s.droneFilter.frequency.cancelScheduledValues(now);
        s.droneFilter.frequency.setValueAtTime(Math.max(1800, s.droneFilter.frequency.value), now);
        s.droneFilter.frequency.setTargetAtTime(4200, now, 0.35);
        s.droneFilter.frequency.setTargetAtTime(1400, now + 3.4, 1.8);

        const g0 = Math.max(0.24, s.droneGain.gain.value);
        s.droneGain.gain.cancelScheduledValues(now);
        s.droneGain.gain.setValueAtTime(g0, now);
        s.droneGain.gain.linearRampToValueAtTime(0.30, now + 0.35);
        s.droneGain.gain.exponentialRampToValueAtTime(0.15, now + 3.4);
        s.droneGain.gain.exponentialRampToValueAtTime(0.045, now + 6.2);
        s.droneGain.gain.exponentialRampToValueAtTime(0.002, now + 7.9);
        s.droneGain.gain.linearRampToValueAtTime(0, now + 8.2);
      } catch { /* ok */ }
      setTimeout(() => {
        for (const o of s.oscs) { try { o.stop(); } catch { /* ok */ } }
        try { s.droneOut.disconnect(); s.droneWet?.disconnect(); } catch { /* ok */ }
      }, 8500);
    }

    // Micro-rolled C-major / G-anchored cathedral tutti across stereo as the spire opens:
    // [C2, G2, C3, G3, E4, G4, D5, E5, G5]
    const RELEASE = [
      [36, 0.19, 0.0, 2.2],
      [43.02, 0.17, -0.25, 2.1],
      [48, 0.19, 0.25, 2.1],
      [55.02, 0.17, -0.45, 2.0],
      [63.94, 0.18, 0.45, 2.0],
      [67.02, 0.18, -0.3, 2.05],
      [74.04, 0.15, 0.35, 1.9],
      [75.94, 0.19, -0.2, 2.1],
      [79.02, 0.20, 0.2, 2.25],
    ];
    RELEASE.forEach(([midi, vol, pan, sus], i) => {
      strikePartialBurst(midiHz(midi), {
        delay: i * 0.022,
        volume: vol,
        pan,
        sustain: sus,
        wet: 0.78,
        perfect: i >= 6,
      });
    });

    // Shimmering harmonic glints climbing in lockstep with Vfx.helix (0 -> 3.2s up the shaft),
    // culminating in a bright C-major apex sky-beam coronation chord at t = 3.15s, followed by
    // gentle high echoes at 4.4s and 5.6s as the camera orbits high above the restored court.
    for (const [delay, midi, vol, tau, pan] of [
      [0.70, 67.02, 0.10, 0.85, -0.38],
      [1.35, 72, 0.11, 0.90, 0.38],
      [2.00, 75.94, 0.115, 0.95, -0.32],
      [2.60, 79.02, 0.125, 1.05, 0.30],
      // t = 3.18s: helices reach the apex crystal and full sky-beam
      [3.18, 72, 0.13, 1.45, -0.35],
      [3.20, 79.02, 0.14, 1.50, 0.35],
      [3.22, 84, 0.15, 1.60, 0.0],
      // Gentle high cathedral echoes tapering through the upper vista into the return glide
      [4.45, 79.02, 0.095, 1.35, -0.22],
      [5.55, 75.94, 0.08, 1.40, 0.22],
    ]) {
      strikePartialBurst(midiHz(midi), {
        delay,
        volume: vol,
        pan,
        attack: 0.045,
        tau,
        wet: 0.85,
        pure: true,
      });
    }
  }

  return {
    onTuning(d, spireId) {
      const id = d.spireId ?? spireId ?? session?.spireId ?? 'petal';
      if (d.phase === 'begin') {
        beginSession(id, d.total);
      } else if (d.phase === 'beat') {
        if (!session) beginSession(id, d.total);
        startRingWhisper(session, noteFor(id, d.beat ?? 0), d.period);
      } else if (d.phase === 'result') {
        const beatIdx = d.ok ? Math.max(0, (d.beat ?? 1) - 1) : (d.beat ?? 0);
        const midi = noteFor(id, beatIdx);
        if (d.ok) {
          stopWhisper(session, 0.02);
          const progress = (d.beat ?? 1) / Math.max(1, d.total ?? 4);
          strikePartialBurst(midiHz(midi), {
            volume: (d.perfect ? 0.28 : 0.24) + 0.05 * progress,
            sustain: 1.05 + 0.3 * progress,
            perfect: !!d.perfect,
            wet: 0.66 + 0.14 * progress,
          });
          addLockedVoice(session, midi, d.beat ?? 1, d.total ?? 4);
        } else {
          strikeMiss(session, midi);
        }
      } else if (d.phase === 'ascend') {
        triggerAscend(id);
      } else if (d.phase === 'finale') {
        triggerFinale();
      } else if (d.phase === 'end') {
        closeSession(0.8);
      }
    },
  };
}
