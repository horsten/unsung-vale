// Chimes. Here and there on the mesas three small bells hang side by side on a step of
// stone, one large, one middling, one small. Struck with the blade each gives its voice.
// Rung from the lowest voice to the highest they answer together, and whatever of the song
// was caught in them comes loose: resonance, breath back, and a line of the Vale's memory.
import * as THREE from 'three';
import { MeshBuilder, M, column } from '../world/arch/builder.js';
import { settle } from './reliquaries.js';
import { FINALE_TIMING } from '../audio/chimes.js';

const VERT = /* glsl */ `
out vec3 vWorld;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = /* glsl */ `
uniform float uTime; uniform float uPower;
in vec3 vWorld;
void main() {
  vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld))), V = normalize(cameraPosition - vWorld);
  float f = pow(1.0 - abs(dot(N, V)), 2.2), sun = 0.55 + 0.45 * clamp(dot(N, normalize(vec3(0.5, 0.45, 0.74))), 0.0, 1.0);
  vec3 bronze = vec3(0.24, 0.18, 0.09) * sun + vec3(0.34, 0.27, 0.15) * f;
  vec3 lit = vec3(1.0, 0.74, 0.34) * (0.7 + 2.2 * f) * (0.88 + 0.12 * sin(uTime * 3.0));
  float flare = max(0.0, uPower - 1.0);
  vec3 glow = lit + vec3(1.4, 1.15, 0.72) * flare * (0.8 + 1.8 * f);
  gl_FragColor = vec4(mix(bronze, glow, clamp(uPower, 0.0, 1.0)), 1.0);
}`;

// Where they hang: [id, x, z]. Each settles on the nearest level, empty ground.
const PLACES = [['petal', -436, -366], ['cantor', -3, -498], ['east', 629, -458], ['south3', 568, 458], ['aurel', 81, 546], ['south1', -350, 435], ['crown', -954, -147]];
// What comes loose when a set is rung right.
const LINES = [
  'Children learnt their scales on the field chimes before they were let near a spire.',
  'Three voices, low to high: the first thing any singer of the Vale was taught.',
  'Shepherds rang them at dusk to say which way the flock had gone.',
  'A chime rung wrong was said to sour the milk. Nobody believed it. Everybody rang them right.',
  'The smallest chime was always cast last, from what was left in the crucible.',
  'On feast days they hung ribbons from the clappers, one colour for each court.',
  'Whoever rang the three in one breath could ask a wish of the wind. It mostly said no.',
];
const PITCH = [0.75, 1.0, 1.335], SIZE = [1.0, 0.8, 0.62];
// Secret Cow Level sequence on the Aurel chimes (once Aurel sings & chimes are solved): S-M-L-S-M-L-L-L-S.
const COW_SEQ = [2, 1, 0, 2, 1, 0, 0, 0, 2];

export class Chimes {
  constructor(game, pipe) {
    this.g = game; this.pipe = pipe; this.list = [];
    const W = game.world, time = pipe.globals.uTime, done = game.chimesDone ?? [];
    const taken = [...(game.bells?.list ?? []), ...(game.reliquaries?.list ?? []), ...game.spires].map((q) => [q.x, q.z]);
    const bell = new THREE.LatheGeometry([[0.02, 0], [0.11, -0.03], [0.17, -0.2], [0.2, -0.46], [0.28, -0.66], [0.32, -0.72], [0.3, -0.74]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
    const frames = new MeshBuilder();
    PLACES.forEach(([id, x0, z0], n) => {
      W.stream(x0, z0, 6);
      let [x, z] = settle(W, x0, z0, 14);
      // Not on top of anything else that was set out.
      if (taken.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 9)) [x, z] = settle(W, x0 + 16, z0 + 10, 10);
      const y = W.floorBelow(x, W.groundHeight(x, z) + 3, z, 8), s = game.spires.find((q) => q.id === id), yaw = Math.atan2(s.x - x, s.z - z);
      // Which place holds which voice differs from set to set.
      const order = [[0, 1, 2], [1, 0, 2], [2, 0, 1], [0, 2, 1], [1, 2, 0], [2, 1, 0], [1, 0, 2]][n % 7];
      const bells = order.map((voice, k) => {
        const lx = (k - 1) * 1.15, wx = x + Math.cos(yaw) * lx, wz = z - Math.sin(yaw) * lx;
        const m = new THREE.Mesh(bell, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: time, uPower: { value: 0 } }, side: THREE.DoubleSide }));
        m.frustumCulled = false; m.scale.setScalar(SIZE[voice] * 1.25); m.position.set(wx, y + 2.34, wz); m.rotation.y = yaw; m.updateMatrixWorld();
        pipe.scene.add(m);
        return { voice, x: wx, z: wz, mesh: m, swing: 0, flare: 0, t: Math.random() * 6 };
      });
      frames.at(x, y, z, yaw, (q) => {
        q.mat_(M.MARBLE).lathe([[2.3, -1.6], [2.3, 0.1], [1.95, 0.1], [1.95, 0.2], [0, 0.2]], 20);
        q.mat_(M.GOLD).lathe([[1.8, 0.205], [1.72, 0.21]], 20);
        for (const sx of [-1.75, 1.75]) q.at(sx, 0.2, 0, 0, (g) => column(g, 0.11, 2.3, { sides: 10 }));
        q.mat_(M.MARBLE).box(-2.05, 2.5, -0.16, 4.1, 0.16, 0.32);
        q.mat_(M.GOLD).box(-2.05, 2.66, -0.16, 4.1, 0.04, 0.32, '-y');
        for (const lx of [-1.15, 0, 1.15]) q.mat_(M.GOLD).box(lx - 0.02, 2.34, -0.02, 0.04, 0.16, 0.04);
      });
      this.list.push({ id, n, x, y, z, yaw, bells, next: 0, done: done.includes(id), glow: done.includes(id) ? 1 : 0, finale: null });
    });
    game.addProp(frames);
    if (game.player) {
      game.player.chimeAssist = (cx, cz, hasWish, lunge) => this._assistSwing(game.player, cx, cz, hasWish, lunge);
    }
  }

  get doneCount() { return this.list.filter((c) => c.done).length; }

  // When standing right before a chime stand with no enemy targeted, let a stationary swing follow
  // the camera's aim and stop at comfortable blade reach rather than lunging past into a neighbour.
  _assistSwing(p, camX, camZ, hasWish, lunge) {
    let stand = null, sd = 3.6;
    for (const c of this.list) {
      if (Math.abs(p.pos.y - c.y) > 1.5) continue;
      const d = Math.hypot(p.pos.x - c.x, p.pos.z - c.z);
      if (d < sd) { sd = d; stand = c; }
    }
    if (!stand) return null;
    if (!hasWish) {
      const canSeeBell = stand.bells.some((b) => {
        const dx = b.x - p.pos.x, dz = b.z - p.pos.z;
        const along = dx * camX + dz * camZ, perp = Math.abs(dx * camZ - dz * camX);
        return along > 0.05 && along < 2.7 && perp < 1.35;
      });
      if (canSeeBell) p.yaw = Math.atan2(camX, camZ);
    }
    const f = p.facing;
    let bestAlong = Infinity;
    for (const b of stand.bells) {
      const dx = b.x - p.pos.x, dz = b.z - p.pos.z;
      const along = dx * f.x + dz * f.z, perp = Math.abs(dx * f.z - dz * f.x);
      if (along > -0.05 && along < 2.5 && perp < 1.05 && along < bestAlong) bestAlong = along;
    }
    if (!Number.isFinite(bestAlong)) return null;
    return Math.min(lunge, Math.max(0.25, (bestAlong - 0.9) * 6.0));
  }

  _ring(c, b) {
    const g = this.g;
    b.swing = 1;
    if (c.done) {
      b.flare = Math.max(b.flare ?? 0, 0.65);
      const canCow = c.id === 'aurel' && !g.cine && !g.cows?.active && g.spires?.find((s) => s.id === 'aurel')?.tuned;
      if (canCow) {
        const step = c.cowStep ?? 0;
        if (b.voice === COW_SEQ[step]) {
          c.cowStep = step + 1;
          if (c.cowStep >= 3) {
            b.flare = Math.max(b.flare ?? 0, 0.85);
            g.vfx.wave(b.x, c.y + 1.9, b.z, { kind: 1, r0: 0.15, r1: 1.8 + 0.4 * (2 - b.voice), life: 0.55, strength: 1.0, width: 0.09, color: [3.6, 2.5, 1.3] });
            g.particles.burst(b.x, c.y + 1.8, b.z, 14, { speed: 3.1, life: 0.65, size: 0.05, color: [4.4, 3.3, 2.0], gravity: 2.0, drag: 1.4, streak: 0.09 });
            g.emit('cow', { phase: 'chimeMoo', id: c.id, voice: b.voice, step: c.cowStep, pos: b, y: c.y + 2.1 });
            if (c.cowStep >= COW_SEQ.length) {
              c.cowStep = 0;
              g.cows?.begin();
            }
            return;
          }
        } else {
          c.cowStep = 0;
        }
      } else if (c.id === 'aurel') {
        c.cowStep = 0;
      }
      g.vfx.wave(b.x, c.y + 1.9, b.z, { kind: 1, r0: 0.15, r1: 1.6 + 0.5 * (2 - b.voice), life: 0.5, strength: 0.9, width: 0.08, color: [3.4, 2.5, 1.1] });
      g.particles.burst(b.x, c.y + 1.8, b.z, 10, { speed: 2.8, life: 0.6, size: 0.045, color: [4.2, 3.1, 1.4], gravity: 2.2, drag: 1.5, streak: 0.09 });
      g.emit('chime', { phase: 'ring', id: c.id, n: c.n, voice: b.voice, solved: true, pos: b, y: c.y + 2.1, bells: c.bells, pitch: PITCH[b.voice] });
      return;
    }
    if (b.voice === c.next) {
      c.next++; b.lit = true;
      b.flare = Math.max(b.flare ?? 0, 0.65);
      for (const q of c.bells) if (q !== b && q.lit) { q.swing = Math.max(q.swing, 0.24); q.flare = Math.max(q.flare ?? 0, 0.25); }
      g.vfx.wave(b.x, c.y + 1.9, b.z, { kind: 1, r0: 0.15, r1: 1.6 + 0.5 * (2 - b.voice), life: 0.5, strength: 0.9, width: 0.08, color: [3.4, 2.5, 1.1] });
      g.particles.burst(b.x, c.y + 1.8, b.z, 8 + c.next * 4, { speed: 2.8, life: 0.6, size: 0.045, color: [4.4, 3.2, 1.5], gravity: 2.2, drag: 1.5, streak: 0.09 });
      g.emit('chime', { phase: 'ring', id: c.id, n: c.n, voice: b.voice, step: c.next, right: true, pos: b, y: c.y + 2.1, bells: c.bells, pitch: PITCH[b.voice] });
      if (c.next >= 3) this._solve(c);
    } else {
      // Out of order: the chord sours, lit bells quench, and the sequence begins anew.
      for (const q of c.bells) {
        if (q.lit && q !== b) q.swing = Math.max(q.swing, 0.16);
        q.lit = false; q.flare = 0;
      }
      c.next = 0;
      g.vfx.wave(b.x, c.y + 1.9, b.z, { kind: 1, r0: 0.15, r1: 1.25, life: 0.36, strength: 0.65, width: 0.11, color: [1.15, 0.72, 0.58] });
      g.particles.burst(b.x, c.y + 1.8, b.z, 5, { speed: 1.8, life: 0.4, size: 0.035, color: [1.3, 0.85, 0.6], gravity: 3.2, drag: 2.0 });
      g.emit('chime', { phase: 'ring', id: c.id, n: c.n, voice: b.voice, step: 0, wrong: true, pos: b, y: c.y + 2.1, bells: c.bells, pitch: PITCH[b.voice] });
    }
  }

  _solve(c) {
    const g = this.g;
    c.done = true;
    (g.chimesDone ??= []).push(c.id);
    for (const q of c.bells) q.swing = Math.max(q.swing, 0.5);
    g.vfx.wave(c.x, c.y + 0.25, c.z, { r0: 0.5, r1: 6.5, life: 0.9, strength: 0.85, width: 0.05, color: [3.2, 2.3, 1.0] });
    for (let k = 0; k < 18; k++) {
      const a = Math.random() * 6.283;
      g.particles.spawn(c.x + Math.cos(a) * 1.1, c.y + 1.9, c.z + Math.sin(a) * 1.1, {
        vel: [Math.cos(a) * 1.4, 1.8 + Math.random() * 2.8, Math.sin(a) * 1.4],
        life: 0.9 + Math.random() * 0.5, size: 0.045, color: [4.2, 3.1, 1.4], drag: 1.1, gravity: 1.5, streak: 0.08,
      });
    }

    // Build the beat-locked visual choreography matching src/audio/chimes.js FINALE_TIMING.
    const byVoice = (v) => c.bells.find((q) => q.voice === v);
    const cues = [];
    FINALE_TIMING.motif.forEach((slot, idx) => {
      cues.push({
        at: slot.at,
        run: () => this._beatFx(c, slot.bells.map(byVoice).filter(Boolean), slot.arcTo !== null ? byVoice(slot.arcTo) : null, idx),
      });
    });
    cues.push({
      at: FINALE_TIMING.gatherAt,
      run: () => {
        // An inward ring of light draws the air together onto the crossbar right as the tutti lands.
        g.vfx.wave(c.x, c.y + 1.95, c.z, {
          kind: 1, r0: 3.3, r1: 0.32, life: Math.max(0.2, FINALE_TIMING.tuttiAt - FINALE_TIMING.gatherAt),
          linear: true, rise: true, strength: 0.95, width: 0.065, color: [4.2, 3.1, 1.4],
        });
      },
    });
    cues.push({ at: FINALE_TIMING.tuttiAt, run: () => this._tuttiFx(c) });
    cues.push({
      at: FINALE_TIMING.sparkleAt,
      run: () => {
        const top = byVoice(2) ?? c.bells[0];
        if (!top) return;
        top.swing = Math.max(top.swing, 0.7);
        top.flare = Math.max(top.flare ?? 0, 1.0);
        g.vfx.wave(top.x, c.y + 1.95, top.z, { kind: 1, r0: 0.12, r1: 2.2, life: 0.48, strength: 0.8, width: 0.07, color: [4.8, 3.7, 1.8] });
        for (let k = 0; k < 16; k++) {
          const a = Math.random() * 6.283, sp = 1.2 + Math.random() * 2.4;
          g.particles.spawn(top.x, c.y + 1.95, top.z, {
            vel: [Math.cos(a) * sp, 1.5 + Math.random() * 3.0, Math.sin(a) * sp],
            life: 0.9 + Math.random() * 0.6, size: 0.044, color: [5.6, 4.4, 2.2], gravity: -0.4, drag: 1.6, streak: 0.1,
          });
        }
      },
    });
    cues.sort((a, b) => a.at - b.at);
    c.finale = { t: 0, cues };

    const xp = 60;
    g.xp += xp; g.emit('xp', { amount: xp, total: g.xp });
    g.rest(); g.flash = Math.max(g.flash, 0.16);
    g.emit('chime', { phase: 'done', id: c.id, n: c.n, y: c.y + 2.1, bells: c.bells, line: LINES[c.n % LINES.length], xp, count: this.doneCount, total: this.list.length });
    g.save();
  }

  _beatFx(c, activeBells, arcTarget, idx) {
    const g = this.g, y = c.y + 1.82;
    for (const b of activeBells) {
      b.swing = Math.max(b.swing, 0.92);
      b.flare = Math.max(b.flare ?? 0, 1.0);
      g.vfx.wave(b.x, y + 0.08, b.z, { kind: 1, r0: 0.14, r1: 1.45 + idx * 0.22, life: 0.42, strength: 0.85, width: 0.085, color: [3.9, 2.9, 1.35] });
      g.particles.burst(b.x, y, b.z, 14, {
        speed: 3.6, up: 1.2, life: 0.62, size: 0.05,
        color: idx % 2 ? [5.0, 3.8, 1.7] : [4.3, 3.1, 1.3], gravity: 3.6, drag: 1.4, streak: 0.13,
      });
      if (arcTarget && arcTarget !== b) {
        const dx = arcTarget.x - b.x, dz = arcTarget.z - b.z;
        for (let k = 0; k < 9; k++) {
          const j = 0.75 + Math.random() * 0.5;
          g.particles.spawn(b.x + (Math.random() - 0.5) * 0.15, y + 0.12, b.z + (Math.random() - 0.5) * 0.15, {
            vel: [dx * 3.8 * j, 2.1 + Math.random() * 1.6, dz * 3.8 * j],
            life: 0.34 + Math.random() * 0.16, size: 0.048, color: [5.2, 4.0, 1.85], gravity: 6.5, drag: 0.8, streak: 0.16,
          });
        }
      }
    }
    // When outer bells answer together as a dyad, cross-arc sparks along the stone beam.
    if (activeBells.length >= 2) {
      const [b0, b1] = activeBells, dx = b1.x - b0.x, dz = b1.z - b0.z;
      for (let k = 0; k < 10; k++) {
        const sgn = k < 5 ? 1 : -1, src = k < 5 ? b0 : b1;
        g.particles.spawn(src.x, y + 0.15, src.z, {
          vel: [dx * 2.4 * sgn, 2.4 + Math.random() * 1.5, dz * 2.4 * sgn],
          life: 0.42 + Math.random() * 0.18, size: 0.05, color: [5.2, 4.0, 1.85], gravity: 5.5, drag: 0.9, streak: 0.15,
        });
      }
    }
  }

  _tuttiFx(c) {
    const g = this.g, y = c.y + 1.85;
    g.flash = Math.max(g.flash, 0.28);
    // All three bells swing hard together on the triumphant chord downbeat and flare white-gold.
    for (const b of c.bells) {
      b.swing = 1.25;
      b.flare = 1.4;
      for (let k = 0; k < 22; k++) {
        const a = Math.random() * 6.283, e = (Math.random() - 0.25) * 1.4, sp = 3.2 + Math.random() * 4.6;
        const hot = k % 3 !== 0;
        g.particles.spawn(b.x + (Math.random() - 0.5) * 0.2, y + (Math.random() - 0.5) * 0.2, b.z + (Math.random() - 0.5) * 0.2, {
          vel: [Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + 2.8, Math.sin(a) * Math.cos(e) * sp],
          life: 0.85 + Math.random() * 0.75, size: hot ? 0.062 : 0.05,
          color: hot ? [5.5, 4.2, 2.0] : [4.2, 2.8, 1.1], gravity: 4.2, drag: 1.15, streak: 0.16,
        });
      }
    }
    g.vfx.wave(c.x, y + 0.1, c.z, { kind: 1, r0: 0.35, r1: 4.9, life: 0.72, strength: 1.25, width: 0.1, color: [4.4, 3.3, 1.5] });
    for (const [dl, r] of [[0, 9.5], [0.22, 15.5]]) {
      g.vfx.wave(c.x, c.y + 0.25, c.z, { r0: 0.5, r1: r, life: 1.15, strength: 1.05, width: 0.055, color: [3.6, 2.6, 1.15], delay: dl });
    }
    // Whatever of the song was caught in them comes loose: a stream of sparks toward the court's spire,
    // and motes of resonance curving back into the hero.
    const s = g.spires?.find((q) => q.id === c.id);
    if (s) {
      const dx = s.x - c.x, dz = s.z - c.z, dist = Math.hypot(dx, dz) || 1;
      for (let k = 0; k < 32; k++) {
        const t = k / 32;
        g.particles.spawn(c.x + (dx / dist) * t * 3.5, y + 0.3 + 2.2 * Math.sin(Math.PI * t * 0.5), c.z + (dz / dist) * t * 3.5, {
          vel: [(dx / dist) * (11 + Math.random() * 5), 1.8 + Math.random() * 1.6, (dz / dist) * (11 + Math.random() * 5)],
          life: 0.95 + t * 0.7, size: 0.062, color: [4.8, 3.6, 1.6], drag: 0.35, streak: 0.15,
        });
      }
    }
    if (!g.cine) {
      for (let k = 0; k < 8; k++) {
        const src = c.bells[k % c.bells.length] ?? c, a = Math.random() * 6.283;
        (g.motes ??= []).push({
          x: src.x, y, z: src.z,
          vx: Math.cos(a) * 2.2, vy: 2.8 + Math.random() * 2.6, vz: Math.sin(a) * 2.2,
          t: -k * 0.045, first: k === 0,
        });
      }
    }
  }

  update(dt, playing) {
    const g = this.g, p = g.player, show = !g.cine;
    for (const c of this.list) {
      if (!c.done && c.finale) c.finale = null;
      if (c.finale) {
        c.finale.t += dt;
        while (c.finale.cues.length && c.finale.t >= c.finale.cues[0].at) c.finale.cues.shift().run();
        if (!c.finale.cues.length) c.finale = null;
      }
      const d = Math.hypot(p.pos.x - c.x, p.pos.z - c.z), near = d < 240;
      c.glow += ((c.done ? 1 : 0) - c.glow) * Math.min(1, dt * 2);
      for (const b of c.bells) {
        b.mesh.visible = show && near;
        if (!near) continue;
        b.t += dt; b.swing *= Math.exp(-dt * 1.4);
        b.flare = (b.flare ?? 0) * Math.exp(-dt * 4.5);
        const u = b.mesh.material.uniforms.uPower, want = (c.done ? 0.85 : b.lit ? 1 : 0) + b.flare;
        u.value += (want - u.value) * Math.min(1, dt * (b.flare > 0.05 ? 18 : 5));
        const sw = (b.swing * 0.55 + 0.02) * Math.sin(b.t * (5.5 - b.voice * 0.9));
        b.mesh.rotation.set(sw * Math.sin(c.yaw + 1.57), c.yaw, sw * Math.cos(c.yaw + 1.57)); b.mesh.updateMatrixWorld();
      }
      if (!playing || d > 6) continue;
      if (!c.done && !this.hinted && d < 5) { this.hinted = true; g.emit('hint', { title: 'Chimes', text: 'Three voices hang here. Strike them with the blade, from the lowest voice to the highest.' }); }
      // A swing that passes through a chime rings only the single bell with the greatest
      // blade-to-bell hitbox overlap, masking the other two for the rest of the swing.
      if (!p.attackActive) continue;
      if (p.hitDone.has(c) || Math.abs(p.pos.y - c.y) > 1.5) continue;
      const ox = p.swingStart ? (p.swingStart.x + p.pos.x) * 0.5 : p.pos.x;
      const oz = p.swingStart ? (p.swingStart.z + p.pos.z) * 0.5 : p.pos.z;
      const fx = p.facing.x, fz = p.facing.z;
      const bladeR = 0.43;
      let best = null, bestOverlap = 0;
      for (const b of c.bells) {
        const dx = b.x - ox, dz = b.z - oz;
        const along = dx * fx + dz * fz;
        if (along < -0.05 || along > 2.35) continue;
        const perp = Math.abs(dx * fz - dz * fx);
        const clamped = Math.max(0.15, Math.min(1.55, along));
        const segDist = Math.hypot(along - clamped, perp);
        const bellR = 0.33 + 0.08 * SIZE[b.voice];
        const pen = bladeR + bellR - segDist;
        if (pen <= 0) continue;
        const overlap = pen / (1 + 0.65 * perp);
        if (overlap > bestOverlap) { bestOverlap = overlap; best = b; }
      }
      if (best) {
        p.hitDone.add(c);
        p.noteHit?.(true);
        this._ring(c, best);
      }
    }
  }
}
