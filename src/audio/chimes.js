// Voices of the seven field-chime stands.
//
// Each stand hangs three bronze bells (low, middle, high) in one of the Vale's courts.
// Their voicings are tuned to the regional score so they never fight the music under them:
//   - Inner Vale ('Echoes of Home', C major / F Lydian): Petal Court, Cantor's Rise
//   - Outer Mesas ('Amberlight', D major / A Mixolydian): Lantern, Reed, Aurel, Orchard, Crown
//
// Rung in order, each bell wakes sympathetic resonance in the bells already lit beneath it,
// building from a single bronze voice to a hanging dyad to a full three-part chord, then
// blooming into the court's full cadence when the set answers. Rung out of order, active
// resonance quenches downward and the struck bell clangs with a soured, beating bronze clash.

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Slight just-intonation sweetening (-0.06 semitone on major thirds, +0.02 on fifths) keeps
// sustained triads luminous while remaining locked to the 12-TET orchestral score.
export const COURT_CHIMES = {
  // Inner Vale — C major / F Lydian
  petal: {
    // C major open tenth -> C(add9) bloom: [C4, G4, E5] -> [C4, G4, D5, E5, G5]
    voices: [60, 67.02, 75.94],
    bloom: [60, 67.02, 74.04, 75.94, 79.02],
  },
  cantor: {
    // F major open tenth -> Fmaj9 bloom: [F3, C4, A4] -> [F3, C4, G4, A4, E5]
    voices: [53, 60.02, 68.94],
    bloom: [53, 60.02, 67.04, 68.94, 75.96],
  },
  // Outer Mesas — D major / A Mixolydian
  east: {
    // Lantern Court — warm close D major triad -> D(add9) bloom: [D4, F#4, A4]
    voices: [62, 65.94, 69.02],
    bloom: [62, 65.94, 69.02, 76.04, 77.94],
  },
  south3: {
    // Reed Court — B minor open tenth -> Bm9 watery bloom: [B3, F#4, D5]
    voices: [59, 66.02, 74.1],
    bloom: [59, 66.02, 73.04, 74.1, 81.02],
  },
  aurel: {
    // Aurel Court — G major open tenth -> golden Gmaj9 bloom: [G3, D4, B4]
    voices: [55, 62.02, 70.94],
    bloom: [55, 62.02, 70.94, 77.96, 81.04],
  },
  south1: {
    // Orchard Court — pastoral A major open tenth -> A(add9) bloom: [A3, E4, C#5]
    voices: [57, 64.02, 72.94],
    bloom: [57, 64.02, 71.04, 72.94, 76.02],
  },
  crown: {
    // The Crown — soaring stacked fifths Dsus2 -> six-voice Dmaj9 cathedral bloom: [D4, A4, E5]
    voices: [62, 69.02, 76.04],
    bloom: [62, 69.02, 72.94, 76.04, 77.94, 81.02],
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
  const pendingTimers = new Map();

  function trackVoice(standId, handle) {
    if (!standId) return;
    let set = activeByStand.get(standId);
    if (!set) { set = new Set(); activeByStand.set(standId, set); }
    set.add(handle);
    handle.onDone = () => set.delete(handle);
  }

  function clearStandTimers(standId) {
    const list = pendingTimers.get(standId);
    if (!list) return;
    for (const id of list) clearTimeout(id);
    pendingTimers.delete(standId);
  }

  function quenchStand(standId, sagCents = -42, fadeSec = 0.16) {
    clearStandTimers(standId);
    const set = activeByStand.get(standId);
    if (!set || !audio.ready) return;
    const now = audio.ctx.currentTime;
    for (const h of set) h.quench(now, sagCents, fadeSec);
    set.clear();
  }

  function spatialFor(pos, y, cam, right, range = 22) {
    if (!pos || !cam || !right) return { atten: 1, pan: 0, wet: 0.62 };
    const dx = pos.x - cam.x, dy = (y ?? cam.y) - cam.y, dz = pos.z - cam.z;
    const d = Math.hypot(dx, dy, dz);
    const atten = 1 / (1 + (d / range) ** 2);
    const pan = d > 0.35 ? Math.max(-0.78, Math.min(0.78, ((dx * right.x + dz * right.z) / d) * 0.78)) : 0;
    const wet = Math.min(0.78, 0.56 + d * 0.01);
    return { atten, pan, wet };
  }

  // Rings a single consonant bronze voice (either directly struck or sympathetically woken).
  function ringVoice(freq, opts = {}) {
    if (!audio.ready || audio.ctx.state !== 'running') return null;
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
    tone.frequency.value = sympathetic ? Math.min(3400, freq * 5.2) : Math.min(7200, freq * 11);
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

    out.connect(audio.sfxBus);
    let wetGain = null;
    const wetAmt = opts.wet ?? 0.64;
    if (wetAmt > 0 && audio.reverbSend) {
      wetGain = c.createGain();
      wetGain.gain.value = wetAmt;
      out.connect(wetGain);
      wetGain.connect(audio.reverbSend);
    }

    const oscs = [];
    const nyquistGuard = c.sampleRate * 0.44;
    let maxStop = t0 + 0.5;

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
      const sizeScale = Math.pow(330 / Math.max(140, freq), 0.24);
      const tau = m.tau * sustain * sizeScale;
      const tPeak = t0 + atk;
      const stopAt = tPeak + Math.min(7.5, tau * 6.4);
      const tFade = stopAt - 0.04;
      if (stopAt > maxStop) maxStop = stopAt;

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

    // Crisp clapper-on-bronze transient on direct blade strikes.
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

      // Layer subtle recorded CC0 chime air directly through `quench`, pitch-matched to exact Hz,
      // so an out-of-order strike quenches both the modal bronze voice and recorded shimmer.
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
      attachSample('trial_gate', GATE_HZ, 1, 0.62, 0.45, 3.6);
      attachSample('pickup', PICKUP_HZ, 4, 0.26, 0.42, 1.85);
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

    out.connect(audio.sfxBus);
    let wetGain = null;
    const wetAmt = Math.min(0.30, (opts.wet ?? 0.3) * 0.5);
    if (wetAmt > 0 && audio.reverbSend) {
      wetGain = c.createGain();
      wetGain.gain.value = wetAmt;
      out.connect(wetGain);
      wetGain.connect(audio.reverbSend);
    }

    // Dissonant bronze cluster: prime (1.0), sharp minor-second clash (1.062), loud tritone
    // (sqrt(2) = 1.414 + beating twin 1.432), sharp-octave minor-ninth (2.118), and metallic
    // clapper clatter, all sagging noticeably flat ("souring") as they decay.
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

    // Muted Tibetan bell thud from the CC0 library for physical damped-bronze weight.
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
          sustain: d.solved ? 0.92 : 1.05,
          atten: sp.atten,
          pan: sp.pan,
          wet: sp.wet,
          strike: 1,
        });

        // Progressive sympathetic chord building:
        // - During solving (step 2 or 3), any lower bells already lit wake sympathetically
        //   at their own positions along the stone beam, forming a dyad on Bell 2 and a full
        //   three-bell triad on Bell 3.
        // - On an already-solved stand, the two sibling bells hum softly underneath so the
        //   stand stays playable as a tuned three-bell instrument.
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
              volume: d.step >= 3 ? 0.15 : 0.135,
              sustain: d.step >= 3 ? 1.15 : 1.0,
              delay: 0.025 + (voiceIdx - b.voice) * 0.015,
              atten: bSp.atten,
              pan: bSp.pan,
              wet: Math.min(0.82, bSp.wet + 0.08),
            });
          }
        }
      }

      if (d.phase === 'done') {
        // The set answers together: an ascending golden cascade through the court's full
        // bloom voicing across the three bells, followed by a warm sustained chord halo.
        clearStandTimers(standId);
        const bells = (d.bells ?? []).slice().sort((a, b) => a.voice - b.voice);
        const timers = [];
        pendingTimers.set(standId, timers);

        court.bloom.forEach((midi, i) => {
          const anchor = bells[Math.min(bells.length - 1, i % Math.max(1, bells.length))];
          const id = setTimeout(() => {
            const sp = spatialFor(anchor, d.y, cam, right, 28);
            const isTop = i === court.bloom.length - 1;
            ringVoice(midiHz(midi), {
              standId,
              volume: isTop ? 0.20 : 0.165,
              sustain: isTop ? 1.35 : 1.15,
              strike: i < 3 ? 0.65 : 0.45,
              atten: sp.atten,
              pan: sp.pan * (i >= 3 ? 0.55 : 1),
              wet: Math.min(0.85, sp.wet + 0.12),
            });
          }, 380 + i * 135);
          timers.push(id);
        });

        // Soft unison chord swell after the cascade settles so the whole court hangs in song.
        const swellId = setTimeout(() => {
          for (let v = 0; v < 3; v++) {
            const anchor = bells[v];
            const sp = spatialFor(anchor, d.y, cam, right, 28);
            ringVoice(midiHz(court.voices[v]), {
              standId,
              sympathetic: true,
              volume: 0.11,
              sustain: 1.25,
              atten: sp.atten,
              pan: sp.pan,
              wet: 0.82,
            });
          }
        }, 380 + court.bloom.length * 135 + 80);
        timers.push(swellId);
      }
    },
  };
}
