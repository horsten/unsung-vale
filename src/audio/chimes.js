// Voices and triumphant answering compositions of the seven field-chime stands.
//
// Each stand hangs three bronze bells (low, middle, high) in one of the Vale's courts.
// Their voicings are tuned to the regional score so they never fight the music under them:
//   - Inner Vale ('Echoes of Home', C major / F Lydian): Petal Court, Cantor's Rise
//   - Outer Mesas ('Amberlight', D major / A Mixolydian): Lantern, Reed, Aurel, Orchard, Crown
//
// Rung in order, each bell wakes sympathetic resonance in the bells already lit beneath it,
// building from a single bronze voice to a hanging dyad to a full three-part chord. When all
// three have been struck right, the bells pause a breath and then perform their court's own
// two-part harmonic phrase — a contrapuntal carillon call culminating in a micro-strummed
// full-chord tutti statement and a high overtone glint. Rung out of order, active resonance
// quenches downward and the struck bell clangs with a soured, beating bronze clash.

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Shared timing skeleton (in seconds after the third strike) used by both the sample-accurate
// Web Audio scheduler and the 3D bell/spark choreographer in src/game/chimes.js so every bell
// kick, flare, converging ring, and spark burst lands on the exact musical beat.
export const FINALE_TIMING = {
  motif: [
    { at: 0.42, bells: [0], arcTo: 1 },
    { at: 0.58, bells: [1], arcTo: 2 },
    { at: 0.74, bells: [2], arcTo: null },
    { at: 0.94, bells: [0, 2], arcTo: null },
    { at: 1.18, bells: [1], arcTo: null },
  ],
  gatherAt: 1.12,
  tuttiAt: 1.52,
  sparkleAt: 1.92,
};

// Slight just-intonation sweetening (-0.06 semitone on major thirds, +0.02 on fifths) keeps
// sustained triads luminous while remaining locked to the 12-TET orchestral score.
export const COURT_CHIMES = {
  // Inner Vale — C major / F Lydian ('Echoes of Home')
  petal: {
    // C major open tenth -> buoyant I - I6 - Cadd9 carillon phrase -> 5-voice C(add9) tutti
    voices: [60, 67.02, 75.94],
    motif: [
      { notes: [[60, 0, 1.0], [48, 0, 0.45]] },          // C4 (+ warm C3 sub-bell)
      { notes: [[67.02, 1, 0.95]] },                     // G4
      { notes: [[75.94, 2, 1.0]] },                      // E5
      { notes: [[79.02, 2, 1.0], [63.94, 0, 0.65]] },    // G5 over E4 sixth lift
      { notes: [[74.04, 1, 0.92]] },                     // D5 ninth leaning into cadence
    ],
    tutti: [48, 60, 67.02, 74.04, 75.94],                // [C3, C4, G4, D5, E5]
    sparkle: 79.02,                                      // G5 high crown glint
  },
  cantor: {
    // F major open tenth -> sacred Fmaj9 choir phrase -> 5-voice Fmaj9 tutti
    voices: [53, 60.02, 68.94],
    motif: [
      { notes: [[53, 0, 1.0]] },                         // F3
      { notes: [[60.02, 1, 0.95]] },                     // C4
      { notes: [[68.94, 2, 1.0]] },                      // A4
      { notes: [[75.96, 2, 1.0], [67.04, 1, 0.65]] },    // E5 (maj7) + G4 (9th)
      { notes: [[72.02, 1, 0.92]] },                     // C5 herald fifth
    ],
    tutti: [53, 60.02, 67.04, 68.94, 75.96],             // [F3, C4, G4, A4, E5]
    sparkle: 77.0,                                       // F5 tonic crown
  },

  // Outer Mesas — D major / A Mixolydian ('Amberlight')
  east: {
    // Lantern Court — warm D major triad -> octave lantern lift -> open D(add9) tutti
    voices: [62, 65.94, 69.02],
    motif: [
      { notes: [[62, 0, 1.0], [50, 0, 0.45]] },          // D4 (+ D3 warm hum)
      { notes: [[65.94, 1, 0.95]] },                     // F#4
      { notes: [[69.02, 2, 1.0]] },                      // A4
      { notes: [[74.0, 2, 1.0], [65.94, 0, 0.65]] },     // D5 + F#4
      { notes: [[76.04, 1, 0.94]] },                     // E5 golden ninth suspension
    ],
    tutti: [50, 62, 69.02, 76.04, 77.94],                // [D3, D4, A4, E5, F#5]
    sparkle: 81.02,                                      // A5
  },
  south3: {
    // Reed Court — B Dorian minor tenth -> wistful Bm11 turn -> shimmering Bm9 tutti
    voices: [59, 66.02, 74.1],
    motif: [
      { notes: [[59, 0, 1.0]] },                         // B3
      { notes: [[66.02, 1, 0.95]] },                     // F#4
      { notes: [[74.1, 2, 1.0]] },                       // D5
      { notes: [[78.02, 2, 1.0], [69.0, 0, 0.65]] },     // F#5 + A4 (Bm7)
      { notes: [[76.04, 1, 0.92]] },                     // E5 (11th yearning step)
    ],
    tutti: [47, 59, 66.02, 73.04, 74.1, 78.02],          // [B2, B3, F#4, C#5, D5, F#5]
    sparkle: 83.0,                                       // B5
  },
  aurel: {
    // Aurel Court — G major open tenth -> liquid-gold Gmaj9/13 phrase -> golden Gmaj9 tutti
    voices: [55, 62.02, 70.94],
    motif: [
      { notes: [[55, 0, 1.0]] },                         // G3
      { notes: [[62.02, 1, 0.95]] },                     // D4
      { notes: [[70.94, 2, 1.0]] },                      // B4
      { notes: [[77.96, 2, 1.0], [69.04, 1, 0.65]] },    // F#5 (maj7) + A4 (9th)
      { notes: [[76.02, 1, 0.92]] },                     // E5 warm sixth
    ],
    tutti: [55, 62.02, 69.04, 70.94, 77.96],             // [G3, D4, A4, B4, F#5]
    sparkle: 79.0,                                       // G5
  },
  south1: {
    // Orchard Court — pastoral A major tenth -> open horn-fifth call -> A(add9) tutti
    voices: [57, 64.02, 72.94],
    motif: [
      { notes: [[57, 0, 1.0]] },                         // A3
      { notes: [[64.02, 1, 0.95]] },                     // E4
      { notes: [[72.94, 2, 1.0]] },                      // C#5
      { notes: [[76.02, 2, 1.0], [69.0, 0, 0.65]] },     // E5 + A4 open fifth
      { notes: [[71.04, 1, 0.94]] },                     // B4 pastoral ninth
    ],
    tutti: [45, 57, 64.02, 71.04, 72.94, 76.02],         // [A2, A3, E4, B4, C#5, E5]
    sparkle: 81.0,                                       // A5
  },
  crown: {
    // The Crown — stacked fifths Dsus2 -> soaring maj7 + 4-3 cathedral suspension -> 6-voice Dmaj7/9 tutti
    voices: [62, 69.02, 76.04],
    motif: [
      { notes: [[62, 0, 1.0], [50, 0, 0.5]] },           // D4 (+ deep D3 bourdon)
      { notes: [[69.02, 1, 0.95]] },                     // A4
      { notes: [[76.04, 2, 1.0]] },                      // E5
      { notes: [[81.02, 2, 1.0], [72.94, 0, 0.7]] },     // A5 + C#5 sky-opening lift
      { notes: [[79.0, 1, 0.95]] },                      // G5 sus4 leaning into F#5!
    ],
    tutti: [50, 62, 69.02, 72.94, 77.94, 81.02],         // [D3, D4, A4, C#5, F#5, A5]
    sparkle: 86.0,                                       // D6 crystalline crown bell
  },
};

const FALLBACK_COURT = COURT_CHIMES.petal;
// Measured fundamentals of CC0 chime recordings in public/audio/sfx/:
// trial_gate.ogg ('4-tone chime UP', 1:3:5 harmonic chime) = 196.5 Hz (G3 +4c)
// pickup_1.ogg ('Glockenspiel_46_f4_04') = 2795.3 Hz (F7 +1c)
const GATE_HZ = 196.5;
const PICKUP_HZ = 2795.3;

// Modal profile of a harmonically tuned cast-bronze chime.
// Note: `tau` is the exponential time constant (RT60 = 6.91 * tau), so tau = 0.65 s gives a
// natural ~4.5 s -60 dB bronze ring-out without droning after the player walks on.
const BELL_MODES = [
  { ratio: 0.5, amp: 0.24, attack: 0.014, tau: 0.76, symp: 0.34 },
  { ratio: 1.0, amp: 0.52, attack: 0.004, tau: 0.64, symp: 0.58 },
  { ratio: 1.0, amp: 0.18, attack: 0.022, tau: 0.58, symp: 0.24, beat: true },
  { ratio: 2.0, amp: 0.25, attack: 0.003, tau: 0.42, symp: 0.22 },
  { ratio: 2.997, amp: 0.11, attack: 0.003, tau: 0.28, symp: 0.08 },
  { ratio: 4.003, amp: 0.05, attack: 0.002, tau: 0.18, symp: 0.03 },
  { ratio: 2.756, amp: 0.085, attack: 0.002, tau: 0.085, symp: 0 },
  { ratio: 4.16, amp: 0.045, attack: 0.002, tau: 0.05, symp: 0 },
];

export function createChimePlayer(audio) {
  // Active ringing voices per stand id, so an out-of-order strike can quench them cleanly.
  const activeByStand = new Map();
  let dryBus = null, wetBus = null;

  function ensureBuses() {
    if (dryBus || !audio.ready) return;
    const c = audio.ctx;
    // Transparent soft-knee safety limiter so multi-voice carillon phrases and rapid post-solve
    // strikes never overdrive sfxBus or accumulate excessive gain in the stone-court convolver.
    const makeLim = (threshold, gainOut) => {
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = threshold;
      comp.knee.value = 12;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;
      const post = c.createGain();
      post.gain.value = gainOut;
      comp.connect(post);
      return { in: comp, out: post };
    };
    const d = makeLim(-7, 1.0);
    d.out.connect(audio.sfxBus);
    dryBus = d.in;
    if (audio.reverbSend) {
      const w = makeLim(-9, 0.85);
      w.out.connect(audio.reverbSend);
      wetBus = w.in;
    }
  }

  function trackVoice(standId, handle) {
    if (!standId) return;
    let set = activeByStand.get(standId);
    if (!set) { set = new Set(); activeByStand.set(standId, set); }
    set.add(handle);
    handle.onDone = () => set.delete(handle);
  }

  function quenchStand(standId, sagCents = -42, fadeSec = 0.16) {
    const set = activeByStand.get(standId);
    if (!set || !audio.ready) return;
    const now = audio.ctx.currentTime;
    for (const h of set) h.quench(now, sagCents, fadeSec);
    set.clear();
  }

  function spatialFor(pos, y, cam, right, range = 24) {
    if (!pos || !cam || !right) return { atten: 1, pan: 0, wet: 0.52 };
    const dx = pos.x - cam.x, dy = (y ?? cam.y) - cam.y, dz = pos.z - cam.z;
    const d = Math.hypot(dx, dy, dz);
    const atten = 1 / (1 + (d / range) ** 2);
    const pan = d > 0.35 ? Math.max(-0.78, Math.min(0.78, ((dx * right.x + dz * right.z) / d) * 0.78)) : 0;
    const wet = Math.min(0.68, 0.46 + d * 0.01);
    return { atten, pan, wet };
  }

  // Rings a single consonant bronze voice (either directly struck or sympathetically woken).
  function ringVoice(freq, opts = {}) {
    if (!audio.ready || audio.ctx.state !== 'running') return null;
    ensureBuses();
    const c = audio.ctx;
    const t0 = c.currentTime + (opts.delay ?? 0);
    const sympathetic = !!opts.sympathetic;
    const sustain = opts.sustain ?? 1.0;
    const level = (opts.volume ?? 0.22) * (opts.atten ?? 1);
    if (level < 0.003) return null;

    const out = c.createGain();
    out.gain.value = level;

    const quench = c.createGain();
    quench.gain.value = 1;

    // Gentle high-frequency rolloff so close strikes stay warm and bronze rather than glassy.
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = sympathetic ? Math.min(3400, freq * 5.2) : Math.min(7600, freq * 11.5);
    tone.Q.value = 0.7;

    tone.connect(quench);
    if (opts.pan && c.createStereoPanner) {
      const panner = c.createStereoPanner();
      panner.pan.value = opts.pan;
      quench.connect(panner);
      panner.connect(out);
    } else {
      quench.connect(out);
    }

    out.connect(dryBus ?? audio.sfxBus);
    let wetGain = null;
    const wetAmt = opts.wet ?? 0.54;
    if (wetAmt > 0 && (wetBus || audio.reverbSend)) {
      wetGain = c.createGain();
      wetGain.gain.value = wetAmt;
      out.connect(wetGain);
      wetGain.connect(wetBus ?? audio.reverbSend);
    }

    const oscs = [];
    const nyquistGuard = c.sampleRate * 0.44;

    for (const m of BELL_MODES) {
      const amp = sympathetic ? m.symp : m.amp;
      if (amp <= 0) continue;
      let f = freq * m.ratio;
      if (m.beat) f += 0.55 + freq * 0.0013;
      if (f >= nyquistGuard) continue;

      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);

      const g = c.createGain();
      const atk = sympathetic ? Math.max(0.065, m.attack * 4) : m.attack;
      // Higher bells naturally decay slightly quicker than large low bells, as real bronze does.
      const sizeScale = Math.pow(330 / Math.max(120, freq), 0.24);
      const tau = m.tau * sustain * sizeScale;
      const tPeak = t0 + atk;
      const stopAt = tPeak + Math.min(7.5, tau * 6.4);
      const tFade = stopAt - 0.04;

      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(amp, tPeak);
      g.gain.setTargetAtTime(0, tPeak, tau);
      g.gain.setValueAtTime(amp * Math.exp(-(tFade - tPeak) / tau), tFade);
      g.gain.linearRampToValueAtTime(0, stopAt);

      osc.connect(g);
      g.connect(tone);
      osc.start(t0);
      osc.stop(stopAt);
      oscs.push(osc);
    }

    // Crisp clapper-on-bronze transient on direct strikes.
    const srcs = [];
    if (!sympathetic && (opts.strike ?? 1) > 0) {
      const st = opts.strike ?? 1;
      for (const [ratio, peak, dur] of [[5.41, 0.075 * st, 0.045], [7.13, 0.045 * st, 0.028]]) {
        const f = freq * ratio;
        if (f >= nyquistGuard) continue;
        const osc = c.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t0);
        const g = c.createGain();
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + 0.0018);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        g.gain.linearRampToValueAtTime(0, t0 + dur + 0.008);
        osc.connect(g);
        g.connect(tone);
        osc.start(t0);
        osc.stop(t0 + dur + 0.01);
        oscs.push(osc);
      }

      // Layer subtle recorded CC0 chime air directly through `quench`, pitch-matched to exact Hz.
      const attachSample = (sfxKey, baseHz, mult, gainScale, minRate, maxRate) => {
        const rate = (freq * mult) / baseHz;
        const entry = audio.manifest?.sfx?.[sfxKey];
        if (!entry || rate < minRate || rate > maxRate) return;
        const file = Array.isArray(entry) ? entry[0] : entry;
        const playBuf = (buf) => {
          if (!buf || quench.gain.value < 0.05) return;
          const ts = Math.max(t0, c.currentTime);
          const s = c.createBufferSource();
          s.buffer = buf;
          s.playbackRate.setValueAtTime(rate, ts);
          const sg = c.createGain();
          sg.gain.setValueAtTime(0, ts);
          sg.gain.linearRampToValueAtTime(gainScale * st, ts + 0.003);
          s.connect(sg);
          sg.connect(quench);
          s.start(ts);
          srcs.push(s);
        };
        const cached = audio.buffers?.get(file);
        if (cached) playBuf(cached);
        else audio._load(file).then(playBuf);
      };
      attachSample('trial_gate', GATE_HZ, 1, 0.58, 0.45, 3.6);
      attachSample('pickup', PICKUP_HZ, 4, 0.25, 0.42, 2.0);
    }

    const handle = {
      onDone: null,
      quench(now, sagCents = -42, fadeSec = 0.16) {
        const t = Math.max(now, t0);
        try {
          quench.gain.cancelScheduledValues(t);
          quench.gain.setValueAtTime(Math.max(0.0008, quench.gain.value), t);
          quench.gain.exponentialRampToValueAtTime(0.0008, t + fadeSec);
          quench.gain.linearRampToValueAtTime(0, t + fadeSec + 0.02);
          for (const o of oscs) {
            o.detune.setValueAtTime(0, t);
            o.detune.linearRampToValueAtTime(sagCents, t + fadeSec);
          }
          for (const s of srcs) {
            if (s.detune) {
              s.detune.setValueAtTime(0, t);
              s.detune.linearRampToValueAtTime(sagCents, t + fadeSec);
            }
          }
        } catch { /* voice already ended */ }
      },
    };

    const longest = oscs[0];
    if (longest) {
      longest.onended = () => {
        handle.onDone?.();
        try { out.disconnect(); wetGain?.disconnect(); } catch { /* ok */ }
      };
    }
    trackVoice(opts.standId, handle);
    return handle;
  }

  // Rings an out-of-order "soured" dissonant bronze cluster: narrow-semitone + tritone +
  // major-seventh clash across the stand with audible acoustic beating and downward pitch sag,
  // while quenching any consonant resonance still hanging on the stand.
  function ringSour(freq, opts = {}) {
    if (!audio.ready || audio.ctx.state !== 'running') return;
    ensureBuses();
    if (opts.standId) quenchStand(opts.standId, -55, 0.12);

    const c = audio.ctx;
    const t0 = c.currentTime + (opts.delay ?? 0);
    const level = (opts.volume ?? 0.25) * (opts.atten ?? 1);
    if (level < 0.003) return;

    const out = c.createGain();
    out.gain.value = level;

    const bp = c.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(Math.min(6200, freq * 10), t0);
    bp.frequency.exponentialRampToValueAtTime(Math.max(950, freq * 3.6), t0 + 0.85);
    bp.Q.value = 1.1;

    if (opts.pan && c.createStereoPanner) {
      const panner = c.createStereoPanner();
      panner.pan.value = opts.pan;
      bp.connect(panner);
      panner.connect(out);
    } else {
      bp.connect(out);
    }

    out.connect(dryBus ?? audio.sfxBus);
    let wetGain = null;
    const wetAmt = Math.min(0.28, (opts.wet ?? 0.3) * 0.5);
    if (wetAmt > 0 && (wetBus || audio.reverbSend)) {
      wetGain = c.createGain();
      wetGain.gain.value = wetAmt;
      out.connect(wetGain);
      wetGain.connect(wetBus ?? audio.reverbSend);
    }

    const SOUR_MODES = [
      { ratio: 0.535, amp: 0.16, tau: 0.28, sag: 0.968, type: 'sine' },
      { ratio: 1.0, amp: 0.36, tau: 0.42, sag: 0.976, type: 'sine' },
      { ratio: 1.062, amp: 0.34, tau: 0.40, sag: 0.966, type: 'sine' },
      { ratio: 1.414, amp: 0.38, tau: 0.44, sag: 0.968, type: 'sine' },
      { ratio: 1.434, amp: 0.20, tau: 0.38, sag: 0.962, type: 'triangle' },
      { ratio: 1.888, amp: 0.22, tau: 0.30, sag: 0.965, type: 'sine' },
      { ratio: 2.118, amp: 0.20, tau: 0.22, sag: 0.960, type: 'triangle' },
      { ratio: 2.828, amp: 0.13, tau: 0.11, sag: 0.955, type: 'sine' },
      { ratio: 4.33, amp: 0.08, tau: 0.05, sag: 0.950, type: 'triangle' },
    ];

    const nyquistGuard = c.sampleRate * 0.44;
    let first = null;
    for (const m of SOUR_MODES) {
      const f = freq * m.ratio;
      if (f >= nyquistGuard) continue;
      const osc = c.createOscillator();
      osc.type = m.type;
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * m.sag, t0 + 0.7);

      const g = c.createGain();
      const tPeak = t0 + 0.003;
      const stopAt = tPeak + m.tau * 5.0;
      const tFade = stopAt - 0.025;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(m.amp, tPeak);
      g.gain.setTargetAtTime(0, tPeak, m.tau);
      g.gain.setValueAtTime(m.amp * Math.exp(-(tFade - tPeak) / m.tau), tFade);
      g.gain.linearRampToValueAtTime(0, stopAt);

      osc.connect(g);
      g.connect(bp);
      osc.start(t0);
      osc.stop(stopAt);
      if (!first) first = osc;
    }

    if (first) {
      first.onended = () => {
        try { out.disconnect(); wetGain?.disconnect(); } catch { /* ok */ }
      };
    }

    if (!opts.jangle && audio.manifest?.sfx?.trial_fail) {
      const rate = Math.max(0.68, Math.min(1.18, freq / 310));
      audio.sfx('trial_fail', { volume: Math.min(0.22, level * 0.8), pitch: rate, spread: 0.02, pan: opts.pan ?? 0, wet: 0.18 });
    }
  }

  return {
    onEvent(d, cam, right) {
      const court = COURT_CHIMES[d.id] ?? FALLBACK_COURT;
      const standId = d.id ?? 'petal';

      if (d.phase === 'ring') {
        const voiceIdx = Math.max(0, Math.min(2, d.voice ?? 0));
        const freq = midiHz(court.voices[voiceIdx]);
        const sp = spatialFor(d.pos, d.y, cam, right);

        if (d.wrong) {
          ringSour(freq, { standId, volume: 0.27, atten: sp.atten, pan: sp.pan, wet: sp.wet });
          const adj = (d.bells ?? []).find((b) => b.voice !== voiceIdx);
          if (adj) {
            const aSp = spatialFor(adj, d.y, cam, right);
            ringSour(freq * 0.7071, {
              standId: null,
              jangle: true,
              delay: 0.032,
              volume: 0.115,
              atten: aSp.atten,
              pan: aSp.pan,
              wet: aSp.wet,
            });
          }
          return;
        }

        // Direct strike on this bell.
        ringVoice(freq, {
          standId,
          volume: d.solved ? 0.22 : 0.25,
          sustain: d.solved ? 0.92 : d.step >= 3 ? 0.85 : 1.05,
          atten: sp.atten,
          pan: sp.pan,
          wet: sp.wet,
          strike: 1,
        });

        const bells = d.bells ?? [];
        if (d.solved) {
          for (const b of bells) {
            if (b.voice === voiceIdx) continue;
            const bSp = spatialFor(b, d.y, cam, right);
            ringVoice(midiHz(court.voices[b.voice]), {
              standId,
              sympathetic: true,
              volume: 0.09,
              sustain: 0.85,
              delay: 0.035 + Math.abs(b.voice - voiceIdx) * 0.02,
              atten: bSp.atten,
              pan: bSp.pan,
              wet: Math.min(0.8, bSp.wet + 0.08),
            });
          }
        } else if (d.right && (d.step ?? 0) >= 2) {
          for (const b of bells) {
            if (b.voice >= voiceIdx) continue;
            const bSp = spatialFor(b, d.y, cam, right);
            ringVoice(midiHz(court.voices[b.voice]), {
              standId,
              sympathetic: true,
              volume: d.step >= 3 ? 0.135 : 0.135,
              sustain: d.step >= 3 ? 0.85 : 1.0,
              delay: 0.025 + (voiceIdx - b.voice) * 0.015,
              atten: bSp.atten,
              pan: bSp.pan,
              wet: Math.min(0.82, bSp.wet + 0.08),
            });
          }
        }
      }

      if (d.phase === 'done') {
        // Sample-accurate carillon answer scheduled directly on AudioContext.currentTime:
        // 1) 5-beat contrapuntal court motif (0.42s .. 1.18s)
        // 2) Micro-strummed full-chord triumphant tutti repetition at 1.52s
        // 3) High crystalline crown sparkle bell echoing into the stone court at 1.92s
        const bellsByVoice = (d.bells ?? []).slice().sort((a, b) => a.voice - b.voice);
        const bellSp = [0, 1, 2].map((v) => spatialFor(bellsByVoice[v] ?? d.bells?.[0], d.y, cam, right, 30));

        FINALE_TIMING.motif.forEach((slot, idx) => {
          const entry = court.motif[idx];
          if (!entry) return;
          for (const [midi, bellVoice, weight] of entry.notes) {
            const sp = bellSp[Math.max(0, Math.min(2, bellVoice))] ?? bellSp[0];
            ringVoice(midiHz(midi), {
              standId,
              delay: slot.at,
              volume: 0.165 * weight,
              sustain: 0.78,
              strike: 0.75 * weight,
              atten: sp.atten,
              pan: sp.pan,
              wet: Math.min(0.6, sp.wet),
            });
          }
        });

        // Triumphant tutti chord statement: 18 ms upward carillon micro-roll across the stand
        // so every clapper attack speaks distinctly across stereo while building a bold climax.
        const nTutti = court.tutti.length;
        court.tutti.forEach((midi, i) => {
          const bellSlot = i === 0 ? 0 : i >= nTutti - 1 ? 2 : (i % 3);
          const sp = bellSp[bellSlot] ?? bellSp[1] ?? bellSp[0];
          const isTop = i === nTutti - 1;
          const isBass = i === 0 && midi < 55;
          ringVoice(midiHz(midi), {
            standId,
            delay: FINALE_TIMING.tuttiAt + i * 0.018,
            volume: isTop ? 0.225 : isBass ? 0.18 : 0.175,
            sustain: isTop ? 1.55 : isBass ? 1.45 : 1.38,
            strike: isBass ? 0.65 : isTop ? 1.0 : 0.85,
            atten: sp.atten,
            pan: sp.pan * (isBass ? 0.35 : 0.92),
            wet: Math.min(0.74, sp.wet + 0.12),
          });
        });

        // High overtone glint answering from the smallest bell in the reverb tail.
        if (court.sparkle) {
          const sp = bellSp[2] ?? bellSp[0];
          ringVoice(midiHz(court.sparkle), {
            standId,
            delay: FINALE_TIMING.sparkleAt,
            volume: 0.145,
            sustain: 1.3,
            strike: 0.72,
            atten: sp.atten,
            pan: sp.pan * 0.85,
            wet: 0.78,
          });
        }
      }
    },
  };
}
