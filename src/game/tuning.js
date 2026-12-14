// Tuning a spire. No longer a held key: the hero raises his blade to the spire and rings of
// light close on its shaft, one after another, each higher than the last. Strike the note
// (E, or the sword) as a ring meets the shaft and that part of the spire lights; miss and the
// ring breaks and comes again. When the last note is struck, light races up the shaft to ignite
// the apex crystal, and the camera pulls back and rises round the spire while it opens: the
// strands climb, the beam goes up, colour runs back out over the land.
import * as THREE from 'three';

const ease = (t) => t * t * (3 - 2 * t), clamp01 = (x) => Math.max(0, Math.min(1, x));
export const NOTE = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2];
const GOLD = [3.0, 2.2, 1.0];
const ASCEND_DUR = 0.85;
const _p = new THREE.Vector3(), _l = new THREE.Vector3(), _q = new THREE.Quaternion(), _d = new THREE.Vector3(), _r = new THREE.Vector3();

export class Tuning {
  constructor(game) { this.g = game; this.active = false; }

  begin(s) {
    const g = this.g, p = g.player, cam = g.pipe.camera;
    this.s = s; this.active = true; this.phase = 'approach'; this.t = 0; this.beat = 0; this.bt = -0.4; this.ring = false; this.humT = 0; this.apexCrowned = false;
    this.total = 4 + Math.min(4, Math.ceil(s.index / 2));  // four notes at the first spire, eight at the last
    this.base = Math.max(0.86, 1.25 - 0.06 * s.index);
    this.rhythm = s.index < 3 ? [1] : s.index < 6 ? [1, 0.74, 1, 0.74, 1.12] : [1, 0.7, 0.7, 1.1, 0.7, 1];
    this.period = this.base;
    this.h = s.h ?? 24;
    p.invulnerable = 1e6; p.vel.x = p.vel.z = 0; p.lockTarget = null;
    p.yaw = Math.atan2(s.x - p.pos.x, s.z - p.pos.z);
    if (g.hero) { g.hero.tunePulse = 0.45; g.hero.tuneMiss = 0; }
    this.from = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov };
    g.emit('tuning', { phase: 'begin', spireId: s.id, total: this.total });
  }

  // The view for the notes: behind the hero and off to one side, looking up the shaft.
  _beatView(outPos, outLook, climb = 0) {
    const s = this.s, p = this.g.player.pos;
    _d.set(p.x - s.x, 0, p.z - s.z).normalize(); _r.set(_d.z, 0, -_d.x);
    outPos.copy(p).addScaledVector(_d, 8.5 + 1.8 * climb).addScaledVector(_r, 3.4 * (1 - 0.18 * climb));
    outPos.y += 2.9 - 0.35 * climb;
    const floor = this.g.world.groundHeight(outPos.x, outPos.z) + 0.6; if (outPos.y < floor) outPos.y = floor;
    // Hero low in the frame, the shaft rising through it; during `ascend`, tilt up to the apex crystal.
    const beatLift = s.base + 3.2 + this.h * 0.2 * (this.beat / this.total);
    const apexLook = (s.y ?? (s.base + this.h)) - 1.5;
    outLook.set(s.x, beatLift + (apexLook - beatLift) * climb, s.z);
  }
  _set(pos, look, fov) {
    const cam = this.g.pipe.camera;
    cam.position.copy(pos); cam.lookAt(look);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  _nodeY(idx = this.beat) { return this.s.base + 1.4 + this.h * 0.5 * (idx / Math.max(1, this.total - 1)); }
  _ringY() { return this._nodeY(this.beat); }

  update(dt) {
    const g = this.g, s = this.s, p = g.player, cam = g.pipe.camera;
    this.t += dt;
    if (this.phase === 'approach') {
      const k = ease(clamp01(this.t / 0.9));
      this._beatView(_p, _l);
      this._set(_p, _l, 64);
      cam.position.lerpVectors(this.from.pos, _p, k); cam.quaternion.copy(_q.copy(this.from.quat).slerp(cam.quaternion, k));
      if (this.t >= 0.9) { this.phase = 'beats'; this.t = 0; }
    } else if (this.phase === 'beats') {
      this._beatView(_p, _l);
      // The view breathes in a little with every note struck.
      this._set(_p, _l, 64 - 1.2 * this.beat);
      this.bt += dt;

      // Voices already locked into the spire hum visibly along its lower shaft while waiting.
      if (this.beat > 0) {
        const topY = this._nodeY(this.beat - 1);
        if (Math.random() < dt * (8 + this.beat * 5)) {
          const an = Math.random() * 6.283, r = 1.35 + Math.random() * 0.45;
          const my = s.base + 1.1 + Math.random() * Math.max(0.6, topY - s.base - 0.9);
          g.particles.spawn(s.x + Math.cos(an) * r, my, s.z + Math.sin(an) * r, {
            vel: [-Math.cos(an) * 0.35, 2.2 + Math.random() * 2.6, -Math.sin(an) * 0.35],
            life: 0.95 + Math.random() * 0.5, size: 0.055, color: [3.6, 2.7, 1.2], drag: 0.8, streak: 0.06,
          });
        }
        this.humT += dt;
        if (this.humT >= 0.82) {
          this.humT = 0;
          const idx = Math.floor(Math.random() * this.beat);
          g.vfx.wave(s.x, this._nodeY(idx), s.z, { r0: 1.45, r1: 2.7 + 0.22 * this.beat, life: 0.65, strength: 0.36, width: 0.09, color: [2.5, 1.85, 0.85] });
        }
      }

      const y = this._ringY(), rs = 1.5;
      if (!this.ring && this.bt >= 0) {
        this.ring = true; this.bt = 0;
        this.period = this.base * this.rhythm[this.beat % this.rhythm.length];
        g.vfx.wave(s.x, y, s.z, { r0: 11, r1: rs, life: this.period, linear: true, rise: true, strength: 0.55, width: 0.036, color: GOLD });
        g.vfx.wave(s.x, y, s.z, { r0: rs + 0.02, r1: rs, life: this.period + 0.25, linear: true, rise: true, strength: 0.22, width: 0.2, color: [1.3, 0.98, 0.45] });
        g.emit('tuning', { phase: 'beat', spireId: s.id, beat: this.beat, total: this.total, period: this.period });
      }
      if (this.ring) {
        const err = this.bt - this.period, pressed = g.input.pressed.has('interact') || g.input.pressed.has('attack');
        if (pressed && Math.abs(err) < 0.18) this._hit(y, Math.abs(err) < 0.075);
        else if (pressed && this.bt > 0.25) this._miss(y);
        else if (err > 0.24) this._miss(y);
      }
    } else if (this.phase === 'ascend') {
      // Culmination bridge (0.85s): hold the hero-and-spire framing while tilting up to watch
      // the locked notes race as a golden fuse up the shaft into the apex crystal before eruption.
      const u = clamp01(this.t / ASCEND_DUR), e = ease(u);
      this._beatView(_p, _l, e);
      this._set(_p, _l, (64 - 1.2 * this.total) + 4.5 * e);

      const apexY = s.y ?? (s.base + this.h);
      const fy = s.base + 1.4 + (apexY - s.base - 1.4) * e;
      s.tuning = 1.5 + 0.35 * u;
      s.power = Math.max(s.power, 0.76 + 0.24 * e);

      // Streaked golden sparks spiralling up the shaft at the leading edge of the fuse.
      const nSparks = Math.min(6, Math.max(2, Math.round(dt * 210)));
      for (let k = 0; k < nSparks; k++) {
        const an = this.t * 14 + k * 2.1 + Math.random() * 0.6, r = 1.15 + Math.random() * 0.55;
        g.particles.spawn(s.x + Math.cos(an) * r, fy + (Math.random() - 0.5) * 0.8, s.z + Math.sin(an) * r, {
          vel: [-Math.sin(an) * 3.5, 9 + Math.random() * 7, Math.cos(an) * 3.5],
          life: 0.55 + Math.random() * 0.35, size: 0.072, color: [5.0, 3.8, 1.8], drag: 1.1, streak: 0.16,
        });
      }
      if (this.t >= ASCEND_DUR) this._finale();
    } else if (this.phase === 'finale') {
      // Back and up, a slow quarter turn round the spire as it opens.
      const k = clamp01(this.t / 6.2), e = ease(k);
      const a = this.a0 + 1.1 * e, rad = 9 + 22 * e;
      _p.set(s.x + Math.sin(a) * rad, s.base + 3 + (this.h * 0.75 + 6) * e, s.z + Math.cos(a) * rad);
      const floor = g.world.groundHeight(_p.x, _p.z) + 1.5; if (_p.y < floor) _p.y = floor;
      _l.set(s.x, s.base + this.h * (0.35 + 0.3 * e), s.z);
      this._set(_p, _l, 56 + 6 * e);
      if (this.t < 1.1) { const w = ease(this.t / 1.1); cam.position.lerpVectors(this.from.pos, _p, w); cam.quaternion.copy(_q.copy(this.from.quat).slerp(cam.quaternion, w)); }

      // Track Vfx.helix as the four golden strands climb the shaft over the first 3.2s, shedding
      // streaked sparks off their rising heads so the ritual's spark aesthetic flows into the beam.
      if (this.t < 3.25) {
        const hRise = clamp01(this.t / 3.2);
        const hy = s.base + 0.8 + this.h * 1.02 * hRise;
        const hRad = 3.2 * (1 - 0.65 * ease(clamp01(hRise / 0.45)));
        if (Math.random() < dt * 95) {
          const strand = Math.floor(Math.random() * 4);
          const ph = strand * 1.5708 + hRise * 5.0 * 6.2832;
          g.particles.spawn(s.x + Math.cos(ph) * hRad, hy, s.z + Math.sin(ph) * hRad, {
            vel: [-Math.sin(ph) * 2.8, 6 + Math.random() * 6, Math.cos(ph) * 2.8],
            life: 0.75 + Math.random() * 0.45, size: 0.075, color: [4.8, 3.6, 1.65], drag: 0.9, streak: 0.14,
          });
        }
      }

      // At t = 3.18s the climbing helices meet the apex crystal and full sky-beam: crown the top.
      if (!this.apexCrowned && this.t >= 3.18) {
        this.apexCrowned = true;
        const ay = (s.y ?? (s.base + this.h)) + 0.4;
        g.vfx.wave(s.x, ay, s.z, { kind: 1, r0: 0.6, r1: 12, life: 0.95, strength: 1.2, width: 0.08, color: [4.8, 3.7, 1.75] });
        for (let i = 0; i < 30; i++) {
          const an = (i / 30) * 6.283, sp = 2.2 + Math.random() * 3.8;
          g.particles.spawn(s.x + Math.cos(an) * 0.9, ay, s.z + Math.sin(an) * 0.9, {
            vel: [Math.cos(an) * sp, 11 + Math.random() * 14, Math.sin(an) * sp],
            life: 1.1 + Math.random() * 0.6, size: 0.085, color: [5.2, 4.0, 1.9], drag: 0.55, streak: 0.18,
          });
        }
        g.flash = Math.max(g.flash, 0.32);
      }

      // Motes pour up the shaft and taper smoothly toward the return glide rather than cutting off.
      const moteRate = 60 * (1 - 0.55 * clamp01((this.t - 3.8) / 2.4));
      if (Math.random() < dt * moteRate) {
        const an = Math.random() * 6.283, r = 1.5 + Math.random() * 3;
        g.particles.spawn(s.x + Math.cos(an) * r, s.base + Math.random() * 2.5, s.z + Math.sin(an) * r, {
          vel: [-Math.cos(an) * 0.8, 7 + Math.random() * 9, -Math.sin(an) * 0.8],
          life: 1.6, size: 0.08, color: [3.4, 2.5, 1.15], drag: 0.5, streak: 0.07,
        });
      }
      if (this.t >= 6.2) { this.phase = 'return'; this.t = 0; this.from = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov }; g.rig.snap(p); g.rig.yaw = p.yaw; g.rig.pitch = -0.16; }
    } else if (this.phase === 'return') {
      const k = ease(clamp01(this.t / 1.3));
      g.rig.update(0, p, { look: { x: 0, y: 0 }, zoom: 0 });
      cam.position.lerpVectors(this.from.pos, cam.position, k); cam.quaternion.copy(_q.copy(this.from.quat).slerp(cam.quaternion, k));
      // Gentle residual motes drifting off the awakened dais as the camera settles behind the hero.
      if (Math.random() < dt * 22 * (1 - k)) {
        const an = Math.random() * 6.283, r = 1.6 + Math.random() * 2.8;
        g.particles.spawn(s.x + Math.cos(an) * r, s.base + 0.5 + Math.random() * 2, s.z + Math.sin(an) * r, {
          vel: [-Math.cos(an) * 0.4, 4 + Math.random() * 5, -Math.sin(an) * 0.4],
          life: 1.4, size: 0.065, color: [3.2, 2.4, 1.1], drag: 0.5, streak: 0.05,
        });
      }
      if (this.t >= 1.3) { this.active = false; p.invulnerable = 0.5; g.emit('tuning', { phase: 'end', spireId: s.id }); }
    }
  }

  _hit(y, perfect) {
    const g = this.g, s = this.s, p = g.player;
    if (g.hero) { g.hero.tunePulse = perfect ? 1.15 : 0.92; g.hero.tuneMiss = 0; }

    // The note leaps from the hero's raised blade straight into the spire shaft at height y.
    const tip = g.hero?.tip;
    const tx = tip?.x ?? (p.pos.x + Math.sin(p.yaw) * 0.35);
    const ty = tip?.y ?? (p.pos.y + 1.95);
    const tz = tip?.z ?? (p.pos.z + Math.cos(p.yaw) * 0.35);
    const col = perfect ? [5.0, 3.8, 1.85] : [3.8, 2.8, 1.25];
    g.vfx.wave(tx, ty, tz, { kind: 1, r0: 0.08, r1: perfect ? 1.45 : 1.05, life: 0.32, strength: 0.95, width: 0.1, color: col });

    const dx = s.x - tx, dy = y - ty, dz = s.z - tz;
    for (let k = 0; k < 20; k++) {
      const u = k / 20, sp = 3.6 + Math.random() * 1.4;
      g.particles.spawn(tx + dx * u * 0.35 + (Math.random() - 0.5) * 0.14, ty + dy * u * 0.35 + (Math.random() - 0.5) * 0.14, tz + dz * u * 0.35 + (Math.random() - 0.5) * 0.14, {
        vel: [dx * sp + (Math.random() - 0.5) * 1.6, dy * sp + 1.4 + Math.random() * 1.8, dz * sp + (Math.random() - 0.5) * 1.6],
        life: 0.28 + Math.random() * 0.18, size: perfect ? 0.062 : 0.05, color: col, drag: 1.8, streak: 0.17,
      });
    }

    // The band flares on the shaft, light runs up from it, and sparks leave the ring.
    g.vfx.wave(s.x, y, s.z, { r0: 1.5, r1: perfect ? 10 : 6.5, life: 0.55, strength: perfect ? 1.35 : 1.15, width: 0.07, color: perfect ? [4.6, 3.5, 1.75] : GOLD });
    g.vfx.wave(s.x, y, s.z, { kind: 1, r0: 0.6, r1: perfect ? 4.8 : 3.8, life: 0.42, strength: 1.05, width: 0.1, color: col });
    const nSparks = perfect ? 34 : 26;
    for (let k = 0; k < nSparks; k++) {
      const a = (k / nSparks) * 6.283, sp = (perfect ? 6.2 : 5.0) * (0.75 + 0.5 * Math.random());
      g.particles.spawn(s.x + Math.cos(a) * 1.5, y, s.z + Math.sin(a) * 1.5, {
        vel: [Math.cos(a) * sp, 4.2 + Math.random() * 7.5, Math.sin(a) * sp],
        life: 0.85, size: perfect ? 0.078 : 0.068, color: perfect ? [5.0, 3.8, 1.8] : [4.2, 3.1, 1.4], drag: 1.4, streak: 0.13,
      });
    }
    g.flash = Math.max(g.flash, perfect ? 0.34 : 0.2);
    g.rig.addShake?.(perfect ? 0.16 : 0.09);
    this.beat++;
    s.tuning = (this.beat / this.total) * 1.5; s.power = Math.max(s.power, 0.22 + 0.55 * (this.beat / this.total));
    g.emit('tuning', { phase: 'result', spireId: s.id, ok: true, perfect, beat: this.beat, total: this.total, pitch: NOTE[Math.min(NOTE.length - 1, this.beat - 1)] });
    this.ring = false; this.bt = -0.32;
    if (this.beat >= this.total) this._beginAscend();
  }

  _miss(y) {
    const g = this.g, s = this.s;
    if (g.hero) { g.hero.tuneMiss = 1; g.hero.tunePulse = 0; }
    g.rig.addShake?.(0.06);
    g.vfx.wave(s.x, y, s.z, { r0: 1.5, r1: 3.4, life: 0.38, strength: 0.6, width: 0.18, color: [0.65, 0.62, 0.72] });
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 6.283 + Math.random() * 0.25, sp = 2.0 + Math.random() * 2.2;
      g.particles.spawn(s.x + Math.cos(a) * 1.6, y, s.z + Math.sin(a) * 1.6, {
        vel: [Math.cos(a) * sp, -0.5 + Math.random() * 1.6, Math.sin(a) * sp],
        life: 0.45 + Math.random() * 0.25, size: 0.048, color: [1.1, 0.95, 0.9], gravity: 6.5, drag: 1.6, streak: 0.1,
      });
    }
    g.emit('tuning', { phase: 'result', spireId: s.id, ok: false, beat: this.beat, total: this.total });
    this.ring = false; this.bt = -0.55;
  }

  _beginAscend() {
    const g = this.g, s = this.s;
    this.phase = 'ascend'; this.t = 0;
    if (g.hero) { g.hero.tunePulse = 1.25; g.hero.tuneMiss = 0; }
    // Sequential golden rings climb every locked band up into the apex crystal over ASCEND_DUR.
    const steps = this.total + 2, apexY = s.y ?? (s.base + this.h);
    for (let i = 0; i < steps; i++) {
      const frac = i / Math.max(1, steps - 1);
      const wy = s.base + 1.4 + (apexY - s.base - 1.4) * frac;
      g.vfx.wave(s.x, wy, s.z, {
        r0: 1.35, r1: 6.5 + i * 0.75, life: 0.7, delay: frac * (ASCEND_DUR * 0.82),
        strength: 0.95 + 0.25 * frac, width: 0.065, color: [4.4, 3.3, 1.55],
      });
    }
    g.emit('tuning', { phase: 'ascend', spireId: s.id });
  }

  _finale() {
    const g = this.g, s = this.s, cam = g.pipe.camera;
    this.phase = 'finale'; this.t = 0; this.apexCrowned = false;
    this.from = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov };
    this.a0 = Math.atan2(cam.position.x - s.x, cam.position.z - s.z);

    // Apex crystal ignition starburst as the ascending shaft fuse reaches the top of the spire.
    const ay = s.y ?? (s.base + this.h);
    g.vfx.wave(s.x, ay, s.z, { kind: 1, r0: 0.5, r1: 14, life: 1.0, strength: 1.4, width: 0.075, color: [5.0, 3.8, 1.8] });
    for (let k = 0; k < 38; k++) {
      const a = Math.random() * 6.283, e = (Math.random() - 0.3) * 1.5, sp = 5 + Math.random() * 9;
      g.particles.spawn(s.x + Math.cos(a) * 0.8, ay, s.z + Math.sin(a) * 0.8, {
        vel: [Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + 4, Math.sin(a) * Math.cos(e) * sp],
        life: 1.1 + Math.random() * 0.6, size: 0.09, color: [5.2, 4.0, 1.85], gravity: 3.5, drag: 1.1, streak: 0.16,
      });
    }

    g._tune(s);                                   // the rules and the great effects: rings, strands, beam, colour
    g.emit('tuning', { phase: 'finale', spireId: s.id });
  }
}
