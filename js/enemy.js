/* ==========================================================================
   BLACKWATER — The Mourner: stalking enemy, navigation and animation
   ========================================================================== */

(function () {
  "use strict";

  const T = THREE;
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const rand = function (a, b) { return a + Math.random() * (b - a); };

  const GRID = 0.5;
  const AGENT_R = 0.31;

  const PATROL_HOUSE = [
    [2.4, 5.2], [6.4, 9.9], [12, 8.2], [12, 12.4], [7.0, 13.8],
    [2.2, 12.6], [12, 3.0], [16.3, 4.6], [19.2, 9.0], [21.4, 5.2], [2.4, 18.4]
  ];
  const PATROL_BASEMENT = [
    [7.0, 9.4], [12.0, 12.0], [12.8, 15.8], [18.0, 9.6], [16.0, 8.8],
    [4.6, 8.2], [5.0, 5.5], [13.5, 4.6], [15.6, 5.4]
  ];

  class Mourner {
    constructor(scene, world, callbacks) {
      this.scene = scene;
      this.world = world;
      this.cb = callbacks || {};

      this.level = "house";
      this.active = false;
      this.x = 0;
      this.z = 0;
      this.rotation = 0;
      this.targetRotation = 0;

      this.mode = "stalk"; // "stalk" (house) | "rage" (basement chase)
      this.state = "idle";
      this.stateTime = 0;
      this.spawnGrace = 0;

      this.path = null;
      this.pathIndex = 0;
      this.pathTarget = { x: 0, z: 0 };
      this.repathTimer = 0;

      this.patrolTarget = null;
      this.patrolPoints = PATROL_HOUSE;
      this.pauseTimer = 0;

      this.lastKnown = { x: 0, z: 0 };
      this.lostTimer = 0;
      this.searchDuration = 5.0;
      this.searchNext = 0;

      this.staggerTimer = 0;
      this.bigStagger = false;
      this.prevState = "patrol";
      this.hits = 0;

      this.windup = 0;
      this.attackCooldown = 0;
      this.attackAnim = 0;

      this.stepDist = 0;
      this.stepSide = 1;
      this.growlTimer = 4;

      this.cycle = 0;
      this.moveBlend = 0;
      this.speedSmoothed = 0;
      this.armBlend = 0;
      this.staggerTwitch = 0;

      this.grids = { house: null, basement: null };
      this.bounds = {
        house: { x0: 0, z0: 0, x1: 24, z1: 20 },
        basement: { x0: 2, z0: 2, x1: 22, z1: 18 }
      };
      this._ctx = null;

      this._buildMesh();
    }

    /* ------------------------------------------------------------------ */
    /* Mesh                                                               */
    /* ------------------------------------------------------------------ */

    _buildMesh() {
      const std = function (color, rough, emissive, ei) {
        return new T.MeshStandardMaterial({
          color: color,
          roughness: rough === undefined ? 0.9 : rough,
          metalness: 0.0,
          emissive: emissive === undefined ? 0x000000 : emissive,
          emissiveIntensity: ei === undefined ? 0 : ei
        });
      };
      // Kept very dark: this engine does not linearise material colours before lighting,
      // so the flashlight beam would otherwise wash a charcoal coat out to pale grey.
      const coatMat = std(0x010102, 0.96);
      const coatMat2 = std(0x020203, 0.93);
      const paleMat = std(0xd6cfbb, 0.6, 0x322b1e, 0.55);
      const handMat = std(0x8d8777, 0.75, 0x1c1812, 0.4);
      const darkMat = std(0x000000, 1);
      const clothMat = std(0x030304, 0.97);
      clothMat.side = T.DoubleSide;

      this.materials = { coatMat: coatMat, coatMat2: coatMat2, paleMat: paleMat, handMat: handMat, darkMat: darkMat };

      const group = new T.Group();
      group.name = "mourner";
      group.visible = false;
      this.scene.add(group);
      this.group = group;

      const body = new T.Group();
      group.add(body);
      this.body = body;

      const add = function (parent, geo, mat, x, y, z) {
        const m = new T.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = false;
        parent.add(m);
        return m;
      };

      // Legs (pivots at hip so they can swing)
      this.legL = new T.Group();
      this.legL.position.set(-0.13, 0.82, 0);
      body.add(this.legL);
      add(this.legL, new T.CylinderGeometry(0.07, 0.055, 0.8, 8), coatMat, 0, -0.4, 0);
      add(this.legL, new T.BoxGeometry(0.12, 0.07, 0.24), darkMat, 0, -0.79, 0.04);
      this.legR = new T.Group();
      this.legR.position.set(0.13, 0.82, 0);
      body.add(this.legR);
      add(this.legR, new T.CylinderGeometry(0.07, 0.055, 0.8, 8), coatMat, 0, -0.4, 0);
      add(this.legR, new T.BoxGeometry(0.12, 0.07, 0.24), darkMat, 0, -0.79, 0.04);

      // Long coat / skirt
      const coat = new T.Mesh(new T.CylinderGeometry(0.265, 0.47, 1.2, 12, 3, true), clothMat);
      coat.position.y = 0.84;
      coat.castShadow = true;
      body.add(coat);
      this.coat = coat;

      // Torso
      add(body, new T.CylinderGeometry(0.2, 0.275, 0.64, 10), coatMat2, 0, 1.62, 0);
      const shoulders = add(body, new T.BoxGeometry(0.6, 0.13, 0.24), coatMat2, 0, 1.92, 0);
      shoulders.castShadow = true;
      // Shirt sliver at the chest
      add(body, new T.BoxGeometry(0.09, 0.34, 0.03), std(0x0d0e12, 0.95), 0, 1.72, 0.215);
      // A few black buttons
      for (let i = 0; i < 3; i++) {
        add(body, new T.SphereGeometry(0.018, 6, 5), darkMat, 0, 1.56 - i * 0.14, 0.25 - i * 0.015);
      }

      // Neck
      add(body, new T.CylinderGeometry(0.055, 0.07, 0.16, 8), paleMat, 0, 1.99, 0.01);

      // Head (tilted, mask-like face)
      const head = new T.Group();
      head.position.set(0, 2.09, 0.02);
      head.rotation.z = 0.17;
      head.rotation.x = 0.08;
      body.add(head);
      this.head = head;
      // Hood / hair
      const hood = add(head, new T.SphereGeometry(0.185, 14, 12), darkMat, 0, 0.02, -0.035);
      hood.scale.set(1.06, 1.16, 0.95);
      add(head, new T.ConeGeometry(0.19, 0.34, 10, 1, true), coatMat2, 0, -0.04, -0.09).rotation.x = 0.18;
      // Pale mask face
      const face = add(head, new T.SphereGeometry(0.148, 16, 14), paleMat, 0, 0.0, 0.058);
      face.scale.set(0.9, 1.2, 0.64);
      // Hollow eyes
      [-1, 1].forEach(function (s) {
        const eye = add(head, new T.SphereGeometry(0.038, 10, 8), darkMat, s * 0.056, 0.032, 0.124);
        eye.scale.set(1.05, 1.42, 0.5);
        eye.castShadow = false;
        // dark tear streak
        add(head, new T.BoxGeometry(0.014, 0.09, 0.012), darkMat, s * 0.06, -0.02, 0.131).castShadow = false;
      });
      // Mouth — a long dark seam
      const mouth = add(head, new T.BoxGeometry(0.056, 0.105, 0.03), darkMat, 0, -0.074, 0.12);
      mouth.castShadow = false;
      mouth.scale.set(0.8, 1, 1);
      // Crack lines across the mask
      add(head, new T.BoxGeometry(0.008, 0.16, 0.012), darkMat, -0.035, 0.075, 0.132).rotation.z = 0.5;
      add(head, new T.BoxGeometry(0.006, 0.1, 0.012), darkMat, 0.05, -0.008, 0.133).rotation.z = -0.4;

      // Arms
      const mkArm = (side) => {
        const shoulder = new T.Group();
        shoulder.position.set(side * 0.31, 1.9, 0);
        body.add(shoulder);
        add(shoulder, new T.CylinderGeometry(0.062, 0.052, 0.54, 8), coatMat, 0, -0.27, 0);
        const elbow = new T.Group();
        elbow.position.set(0, -0.54, 0);
        shoulder.add(elbow);
        add(elbow, new T.CylinderGeometry(0.05, 0.04, 0.56, 8), coatMat, 0, -0.28, 0);
        // Rag cuff
        add(elbow, new T.CylinderGeometry(0.052, 0.06, 0.1, 8, 1, true), clothMat, 0, -0.52, 0);
        // Hand
        const hand = add(elbow, new T.SphereGeometry(0.055, 8, 7), handMat, 0, -0.59, 0.005);
        hand.scale.set(0.82, 1.15, 0.72);
        hand.castShadow = false;
        // Long fingers
        for (let i = 0; i < 4; i++) {
          const f = add(elbow, new T.CylinderGeometry(0.011, 0.006, 0.2 + (i === 1 || i === 2 ? 0.04 : 0), 5), handMat, -0.033 + i * 0.022, -0.7, 0.012);
          f.rotation.x = -0.12 - i * 0.03;
          f.rotation.z = (i - 1.5) * 0.06;
          f.castShadow = false;
        }
        return { shoulder: shoulder, elbow: elbow, hand: hand };
      };
      const armL = mkArm(-1);
      const armR = mkArm(1);
      this.armL = armL.shoulder;
      this.elbowL = armL.elbow;
      this.armR = armR.shoulder;
      this.elbowR = armR.elbow;

      // Slight hunch
      this.baseHunch = 0.1;
    }

    /* ------------------------------------------------------------------ */
    /* Navigation grid                                                    */
    /* ------------------------------------------------------------------ */

    invalidateNav() {
      this.grids.house = null;
      this.grids.basement = null;
      this.path = null;
    }

    _getGrid(level) {
      if (this.grids[level]) return this.grids[level];
      const b = this.bounds[level];
      const cols = Math.round((b.x1 - b.x0) / GRID);
      const rows = Math.round((b.z1 - b.z0) / GRID);
      const blocked = new Uint8Array(cols * rows);
      const cols_ = this.world.colliders[level];
      for (let cz = 0; cz < rows; cz++) {
        for (let cx = 0; cx < cols; cx++) {
          const wx = b.x0 + (cx + 0.5) * GRID;
          const wz = b.z0 + (cz + 0.5) * GRID;
          let blk = (wx < b.x0 + 0.38 || wx > b.x1 - 0.38 || wz < b.z0 + 0.38 || wz > b.z1 - 0.38);
          if (!blk) {
            for (let i = 0; i < cols_.length; i++) {
              const c = cols_[i];
              if (!c.enabled) continue;
              if (wx > c.minX - AGENT_R && wx < c.maxX + AGENT_R && wz > c.minZ - AGENT_R && wz < c.maxZ + AGENT_R) {
                blk = true;
                break;
              }
            }
          }
          blocked[cz * cols + cx] = blk ? 1 : 0;
        }
      }
      const g = { cols: cols, rows: rows, blocked: blocked, x0: b.x0, z0: b.z0 };
      this.grids[level] = g;
      return g;
    }

    _cellX(g, wx) { return Math.floor((wx - g.x0) / GRID); }
    _cellZ(g, wz) { return Math.floor((wz - g.z0) / GRID); }
    _cxOf(g, cx) { return g.x0 + (cx + 0.5) * GRID; }
    _czOf(g, cz) { return g.z0 + (cz + 0.5) * GRID; }

    _repath(tx, tz) {
      const level = this.level;
      const g = this._getGrid(level);
      const total = g.cols * g.rows;
      let scx = clamp(this._cellX(g, this.x), 0, g.cols - 1);
      let scz = clamp(this._cellZ(g, this.z), 0, g.rows - 1);
      let start = scz * g.cols + scx;
      // If the enemy somehow sits in a blocked cell, find the nearest free one.
      if (g.blocked[start]) {
        let best = -1, bestD = 1e9;
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = scx + dx, nz = scz + dz;
            if (nx < 0 || nz < 0 || nx >= g.cols || nz >= g.rows) continue;
            const idx = nz * g.cols + nx;
            if (g.blocked[idx]) continue;
            const d = dx * dx + dz * dz;
            if (d < bestD) { bestD = d; best = idx; }
          }
        }
        if (best < 0) { this.path = []; return; }
        start = best;
        scx = start % g.cols;
        scz = (start / g.cols) | 0;
      }
      const parent = new Int32Array(total);
      parent.fill(-1);
      const queue = new Int32Array(total);
      let qh = 0, qt = 0;
      parent[start] = start;
      queue[qt++] = start;
      while (qh < qt) {
        const cur = queue[qh++];
        const cx = cur % g.cols;
        const cz = (cur / g.cols) | 0;
        if (cx > 0) { const n = cur - 1; if (parent[n] === -1 && !g.blocked[n]) { parent[n] = cur; queue[qt++] = n; } }
        if (cx < g.cols - 1) { const n = cur + 1; if (parent[n] === -1 && !g.blocked[n]) { parent[n] = cur; queue[qt++] = n; } }
        if (cz > 0) { const n = cur - g.cols; if (parent[n] === -1 && !g.blocked[n]) { parent[n] = cur; queue[qt++] = n; } }
        if (cz < g.rows - 1) { const n = cur + g.cols; if (parent[n] === -1 && !g.blocked[n]) { parent[n] = cur; queue[qt++] = n; } }
      }
      // Pick the reachable cell closest to the requested target
      let goal = -1, goalD = 1e9;
      const tcx = clamp(Math.floor((tx - g.x0) / GRID), 0, g.cols - 1);
      const tcz = clamp(Math.floor((tz - g.z0) / GRID), 0, g.rows - 1);
      // Search a window around the target cell first; widen if necessary
      for (let searchR = 3; searchR <= 10 && goal < 0; searchR += 4) {
        for (let dz = -searchR; dz <= searchR; dz++) {
          for (let dx = -searchR; dx <= searchR; dx++) {
            const nx = tcx + dx, nz = tcz + dz;
            if (nx < 0 || nz < 0 || nx >= g.cols || nz >= g.rows) continue;
            const idx = nz * g.cols + nx;
            if (parent[idx] === -1) continue;
            const wx = this._cxOf(g, nx), wz = this._czOf(g, nz);
            const d = (wx - tx) * (wx - tx) + (wz - tz) * (wz - tz);
            if (d < goalD) { goalD = d; goal = idx; }
          }
        }
      }
      if (goal < 0) { this.path = []; return; }
      const rev = [];
      let cur = goal;
      let guard = 0;
      while (cur !== start && guard++ < total) {
        rev.push(cur);
        cur = parent[cur];
        if (cur === -1) break;
      }
      rev.reverse();
      const pts = [];
      for (let i = 0; i < rev.length; i++) {
        const idx = rev[i];
        pts.push({ x: this._cxOf(g, idx % g.cols), z: this._czOf(g, (idx / g.cols) | 0) });
      }
      // If the target itself is reachable by a straight line from the last cell, go straight to it.
      const last = pts.length ? pts[pts.length - 1] : { x: this.x, z: this.z };
      const tAligned = clamp(Math.floor((tx - g.x0) / GRID), 0, g.cols - 1) === tcx &&
        clamp(Math.floor((tz - g.z0) / GRID), 0, g.rows - 1) === tcz;
      if (this._lineClear(level, last.x, last.z, tx, tz, 0.24)) {
        pts.push({ x: tx, z: tz });
      }
      this.path = pts;
      this.pathIndex = 0;
    }

    _lineClear(level, ax, az, bx, bz, r) {
      const dx = bx - ax, dz = bz - az;
      const dist = Math.hypot(dx, dz);
      const steps = Math.max(1, Math.ceil(dist / 0.22));
      const cols = this.world.colliders[level];
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const px = ax + dx * t, pz = az + dz * t;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          if (!c.enabled) continue;
          if (px > c.minX - r && px < c.maxX + r && pz > c.minZ - r && pz < c.maxZ + r) return false;
        }
      }
      return true;
    }

    _segmentBlocked(level, ax, az, bx, bz) {
      const list = this.world.sightBlockers[level];
      const dx = bx - ax, dz = bz - az;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (!c.enabled || !c.blocksSight) continue;
        const minX = c.minX - 0.02, maxX = c.maxX + 0.02, minZ = c.minZ - 0.02, maxZ = c.maxZ + 0.02;
        let tmin = 0, tmax = 1;
        if (Math.abs(dx) < 1e-8) {
          if (ax < minX || ax > maxX) continue;
        } else {
          let t1 = (minX - ax) / dx, t2 = (maxX - ax) / dx;
          if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) continue;
        }
        if (Math.abs(dz) < 1e-8) {
          if (az < minZ || az > maxZ) continue;
        } else {
          let t1 = (minZ - az) / dz, t2 = (maxZ - az) / dz;
          if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
          tmin = Math.max(tmin, t1);
          tmax = Math.min(tmax, t2);
          if (tmin > tmax) continue;
        }
        if (tmax >= 0 && tmin <= 1) return true;
      }
      return false;
    }

    /* ------------------------------------------------------------------ */
    /* Spawning / lifecycle                                               */
    /* ------------------------------------------------------------------ */

    spawn(level, x, z, mode, state) {
      this.level = level;
      this.mode = mode || "stalk";
      this.x = x;
      this.z = z;
      this.active = true;
      this.group.visible = true;
      this.patrolPoints = level === "basement" ? PATROL_BASEMENT : PATROL_HOUSE;
      this.state = state || (this.mode === "rage" ? "chase" : "patrol");
      this.stateTime = 0;
      this.patrolTarget = null;
      this.path = null;
      this.pathIndex = 0;
      this.pauseTimer = 0;
      this.lostTimer = 0;
      this.hits = 0;
      this.windup = 0;
      this.attackCooldown = 0.8;
      this.attackAnim = 0;
      this.staggerTimer = 0;
      this.bigStagger = false;
      this.lastKnown.x = x;
      this.lastKnown.z = z;
      this.spawnGrace = mode === "rage" ? 1.35 : 0.6;
      this.spawnRise = this.spawnGrace;
      this.stepDist = 0;
      this.growlTimer = rand(2.5, 5);
      this.searchDuration = 5.0;
      this.rotation = level === "basement" ? 0 : Math.PI; // face south / down the hall by default
      this.targetRotation = this.rotation;
      this.group.rotation.y = this.rotation;
      this._syncTransform();
      this.invalidateNav();
    }

    despawn() {
      this.active = false;
      this.group.visible = false;
      this.path = null;
      this.windup = 0;
    }

    _syncTransform() {
      const baseY = this.level === "basement" ? -4 : 0;
      this.group.position.set(this.x, baseY, this.z);
    }

    /* ------------------------------------------------------------------ */
    /* Senses and stimuli                                                 */
    /* ------------------------------------------------------------------ */

    canSee(ctx) {
      if (ctx.playerLevel !== this.level) return false;
      const dx = ctx.playerPos.x - this.x, dz = ctx.playerPos.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.001) return true;
      let range = this.level === "basement" ? 15.5 : 11.5;
      if (!ctx.flashOn) range *= 0.56;
      if (ctx.crouch) range *= 0.62;
      if (this.state === "chase") range *= 1.2;
      if (dist > range) return false;
      const fx = Math.sin(this.rotation), fz = Math.cos(this.rotation);
      const facing = (dx * fx + dz * fz) / dist;
      const minFacing = dist < 2.4 ? -0.4 : (ctx.flashOn ? 0.18 : 0.42);
      if (facing < minFacing) return false;
      if (this._segmentBlocked(this.level, this.x, this.z, ctx.playerPos.x, ctx.playerPos.z)) return false;
      return true;
    }

    hearNoise(level, x, z, radius, opts) {
      if (!this.active || level !== this.level) return;
      if (this.state === "stagger" || this.windup > 0) return;
      const dist = Math.hypot(x - this.x, z - this.z);
      if (dist > radius) return;
      if (this.mode === "rage" || this.state === "chase") return;
      this.lastKnown.x = x;
      this.lastKnown.z = z;
      if (opts && opts.gunshot) {
        // A gunshot is unmistakable — it comes looking for you.
        this._enterChase(x, z);
        return;
      }
      if (this.state === "patrol" || this.state === "idle" || this.state === "search") {
        this.state = "alert";
        this.stateTime = 0;
        this.path = null;
        this.pathIndex = 0;
        this.repathTimer = 0;
        this.patrolTarget = null;
        if (this.cb.onAlert) this.cb.onAlert(this);
      }
    }

    alertTo(x, z) {
      if (!this.active) return;
      this.lastKnown.x = x;
      this.lastKnown.z = z;
      if (this.mode === "rage" || this.state === "chase") return;
      this._enterChase(x, z);
    }

    _enterChase(kx, kz) {
      if (this.state !== "chase") {
        this.prevState = this.state;
        this.state = "chase";
        this.stateTime = 0;
        this.lostTimer = 0;
        this.path = null;
        this.pathIndex = 0;
        this.repathTimer = 0;
        this.pauseTimer = 0;
        if (kx !== undefined) { this.lastKnown.x = kx; this.lastKnown.z = kz; }
        if (this.cb.onSpotted) this.cb.onSpotted(this);
      }
    }

    registerHit(fromX, fromZ) {
      if (!this.active) return false;
      this.hits++;
      if (this._ctx) {
        this.lastKnown.x = this._ctx.playerPos.x;
        this.lastKnown.z = this._ctx.playerPos.z;
      }
      // Being shot always gets its attention
      this._stagger(this.hits >= 4 ? 5.4 : 0.5, this.hits >= 4);
      if (this.hits >= 4) this.hits = 0;
      if (this.cb.onHit) this.cb.onHit(this, this.bigStagger);
      return true;
    }

    _stagger(dur, big) {
      if (this.state !== "stagger") this.prevState = this.state;
      this.state = "stagger";
      this.staggerTimer = dur;
      this.bigStagger = big;
      this.staggerMax = dur;
      this.windup = 0;
      this.attackAnim = 0;
      this.path = null;
      this.pathIndex = 0;
      this.stateTime = 0;
      if (big && this.cb.onStagger) this.cb.onStagger(this);
    }

    _endStagger() {
      if (this.bigStagger) {
        this.bigStagger = false;
        this.state = "search";
        this.stateTime = 0;
        this.searchDuration = 4.2;
        this.pauseTimer = 0;
        this.searchNext = 0;
        this.lostTimer = 0;
      } else {
        this.state = "chase";
        this.stateTime = 0;
        this.lostTimer = 0;
        this.repathTimer = 0;
      }
      this.path = null;
      this.pathIndex = 0;
    }

    /* ------------------------------------------------------------------ */
    /* Movement                                                           */
    /* ------------------------------------------------------------------ */

    _blockedAt(level, x, z) {
      const b = this.bounds[level];
      if (x < b.x0 + 0.2 || x > b.x1 - 0.2 || z < b.z0 + 0.2 || z > b.z1 - 0.2) return true;
      const cols = this.world.colliders[level];
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (!c.enabled) continue;
        if (x > c.minX - AGENT_R && x < c.maxX + AGENT_R && z > c.minZ - AGENT_R && z < c.maxZ + AGENT_R) return true;
      }
      return false;
    }

    _tryMove(dx, dz) {
      const ox = this.x, oz = this.z;
      const level = this.level;
      let nx = this.x + dx, nz = this.z;
      if (!this._blockedAt(level, nx, nz)) this.x = nx;
      nx = this.x; nz = this.z + dz;
      if (!this._blockedAt(level, nx, nz)) this.z = nz;
      // Don't walk through the player
      const ctx = this._ctx;
      if (ctx && ctx.playerLevel === level) {
        const d = Math.hypot(this.x - ctx.playerPos.x, this.z - ctx.playerPos.z);
        if (d < 0.78) { this.x = ox; this.z = oz; }
      }
      return Math.hypot(this.x - ox, this.z - oz);
    }

    _moveTo(dt, tx, tz, speed) {
      this.repathTimer -= dt;
      const targetMoved = Math.hypot(tx - this.pathTarget.x, tz - this.pathTarget.z) > 0.4;
      if (!this.path || this.repathTimer <= 0 || targetMoved) {
        this._repath(tx, tz);
        this.pathTarget.x = tx;
        this.pathTarget.z = tz;
        this.repathTimer = this.state === "chase" ? 0.28 : 0.85;
      }
      if (!this.path || this.pathIndex >= this.path.length) return 0;
      // Skip ahead when the way beyond is a clear straight line
      let guard = 0;
      while (this.pathIndex + 1 < this.path.length && guard++ < 6 &&
        this._lineClear(this.level, this.x, this.z, this.path[this.pathIndex + 1].x, this.path[this.pathIndex + 1].z, 0.27)) {
        this.pathIndex++;
      }
      let wp = this.path[this.pathIndex];
      let dx = wp.x - this.x, dz = wp.z - this.z;
      let d = Math.hypot(dx, dz);
      if (d < 0.16) {
        this.pathIndex++;
        if (this.pathIndex >= this.path.length) return 0;
        wp = this.path[this.pathIndex];
        dx = wp.x - this.x; dz = wp.z - this.z;
        d = Math.hypot(dx, dz) || 0.0001;
      }
      const step = Math.min(d, speed * dt);
      const ox = this.x, oz = this.z;
      const moved = this._tryMove((dx / d) * step, (dz / d) * step);
      const adx = this.x - ox, adz = this.z - oz;
      const realDist = Math.hypot(adx, adz);
      if (realDist > 0.0005) {
        this.targetRotation = Math.atan2(adx, adz);
      }
      if (moved < step * 0.25 && step > 0.004) {
        this.repathTimer = 0;
      }
      // Heavy dragging footsteps
      this.stepDist += realDist;
      if (this.stepDist > 0.68) {
        this.stepDist = 0;
        this.stepSide = -this.stepSide;
        if (this.cb.onStep) this.cb.onStep(this.x, this.z, this.stepSide, this.level);
      }
      return dt > 0 ? realDist / dt : 0;
    }

    _faceTowards(x, z, dt, rate) {
      const desired = Math.atan2(x - this.x, z - this.z);
      const diff = this._angleDiff(desired, this.rotation);
      this.rotation += diff * Math.min(1, rate * dt);
      this.targetRotation = this.rotation;
    }

    _angleDiff(a, b) {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    _pickPatrolPoint(ctx) {
      const pts = this.patrolPoints;
      let best = null;
      for (let tries = 0; tries < 8; tries++) {
        const p = pts[Math.floor(Math.random() * pts.length)];
        if (ctx && ctx.playerLevel === this.level) {
          const dp = Math.hypot(p[0] - ctx.playerPos.x, p[1] - ctx.playerPos.z);
          if (dp < 5.5 && tries < 6) continue;
        }
        // Make sure a path exists
        this._repath(p[0], p[1]);
        if (this.path && this.path.length > 0) { best = { x: p[0], z: p[1] }; break; }
      }
      this.patrolTarget = best;
      this.path = null;
      this.repathTimer = 0;
      return best;
    }

    _pickNearbySearchPoint() {
      const b = this.bounds[this.level];
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.5 + Math.random() * 3.5;
        const x = clamp(this.lastKnown.x + Math.cos(a) * r, b.x0 + 0.8, b.x1 - 0.8);
        const z = clamp(this.lastKnown.z + Math.sin(a) * r, b.z0 + 0.8, b.z1 - 0.8);
        if (this._blockedAt(this.level, x, z)) continue;
        this._repath(x, z);
        if (this.path && this.path.length > 0) {
          this.searchPoint = { x: x, z: z };
          this.path = null;
          this.repathTimer = 0;
          return;
        }
      }
      this.searchPoint = null;
    }

    /* ------------------------------------------------------------------ */
    /* Update                                                             */
    /* ------------------------------------------------------------------ */

    update(dt, time, ctx) {
      this._ctx = ctx;
      if (!this.active) return;

      this.stateTime += dt;
      if (this.attackCooldown > 0) this.attackCooldown -= dt;
      if (this.attackAnim > 0) this.attackAnim -= dt;
      if (this.spawnGrace > 0) this.spawnGrace -= dt;

      const sameLevel = ctx.playerLevel === this.level;
      const dxp = ctx.playerPos.x - this.x;
      const dzp = ctx.playerPos.z - this.z;
      const distPlayer = Math.hypot(dxp, dzp);

      /* --- Staggered ------------------------------------------------- */
      if (this.state === "stagger") {
        this.staggerTimer -= dt;
        if (this.bigStagger) {
          // The house itself seems to recoil with it
          this.targetRotation = Math.atan2(dxp, dzp);
        }
        if (this.staggerTimer <= 0 && this.spawnGrace <= 0) {
          this._endStagger();
        }
        this._animate(dt, time, 0);
        return;
      }

      /* --- Attack windup --------------------------------------------- */
      if (this.windup > 0) {
        this.windup -= dt;
        if (sameLevel) this._faceTowards(ctx.playerPos.x, ctx.playerPos.z, dt, 8);
        if (this.windup <= 0) {
          this.attackCooldown = 1.4;
          this.attackAnim = 0.34;
          if (sameLevel && distPlayer < 1.95 && this.cb.onAttack) {
            this.cb.onAttack(26, this);
          }
        }
        this._animate(dt, time, 0);
        this._integrateRotation(dt);
        return;
      }

      /* --- Senses ----------------------------------------------------- */
      const sees = sameLevel && this.spawnGrace <= 0 && this.canSee(ctx);
      const aware = this.mode === "rage" ? sameLevel : sees;
      if (aware) {
        this.lastKnown.x = ctx.playerPos.x;
        this.lastKnown.z = ctx.playerPos.z;
        this.lostTimer = 0;
      } else {
        this.lostTimer += dt;
      }
      if (sees && this.state !== "chase" && this.spawnGrace <= 0) {
        this._enterChase(ctx.playerPos.x, ctx.playerPos.z);
      }

      let speedTarget = 0;
      let moving = false;

      /* --- State machine ---------------------------------------------- */
      if (this.state === "chase") {
        const target = aware ? ctx.playerPos : this.lastKnown;
        if (!aware && this.mode !== "rage" && this.lostTimer > 5.5 && this.spawnGrace <= 0) {
          this.state = "search";
          this.stateTime = 0;
          this.searchDuration = 5.0;
          this.searchNext = 0;
          this.path = null;
          this.repathTimer = 0;
        } else {
          speedTarget = this.mode === "rage" ? 2.48 : 2.22;
          if (aware && sameLevel && distPlayer < 1.38 && this.attackCooldown <= 0 && this.spawnGrace <= 0) {
            this.windup = 0.44;
            this.path = null;
            if (this.cb.onWindup) this.cb.onWindup(this);
          } else {
            const spd = this.mode === "rage" ? 2.48 : (aware ? 2.22 : 1.7);
            speedTarget = spd;
            this._moveTo(dt, target.x, target.z, spd);
            moving = true;
          }
        }
      } else if (this.state === "alert") {
        speedTarget = 1.6;
        if (this.stateTime > 14) {
          this.state = "patrol";
          this.stateTime = 0;
          this.patrolTarget = null;
        } else if (Math.hypot(this.lastKnown.x - this.x, this.lastKnown.z - this.z) > 0.7) {
          this._moveTo(dt, this.lastKnown.x, this.lastKnown.z, 1.6);
          moving = true;
        } else {
          // Look around, puzzled
          this.targetRotation += dt * 0.9;
          if (this.stateTime > 2.3) {
            this.state = "search";
            this.stateTime = 0;
            this.searchDuration = 3.2;
            this.searchNext = 0;
          }
        }
      } else if (this.state === "search") {
        if (this.stateTime > this.searchDuration) {
          this.state = "patrol";
          this.stateTime = 0;
          this.patrolTarget = null;
          this.pauseTimer = 0;
        } else {
          if (this.stateTime > this.searchNext) {
            this.searchNext = this.stateTime + rand(1.4, 2.4);
            this._pickNearbySearchPoint();
          }
          const sp = this.searchPoint || this.lastKnown;
          if (Math.hypot(sp.x - this.x, sp.z - this.z) > 0.5) {
            this._moveTo(dt, sp.x, sp.z, 1.35);
            moving = true;
            speedTarget = 1.35;
          } else {
            this.targetRotation += dt * 1.2;
          }
        }
      } else {
        // patrol / idle
        if (this.pauseTimer > 0) {
          this.pauseTimer -= dt;
          this.targetRotation += dt * 0.55;
          if (this.pauseTimer <= 0) this.patrolTarget = null;
        } else {
          if (!this.patrolTarget) this._pickPatrolPoint(ctx);
          if (this.patrolTarget) {
            const dx = this.patrolTarget.x - this.x, dz = this.patrolTarget.z - this.z;
            if (Math.hypot(dx, dz) < 0.55 || (this.path && this.pathIndex >= this.path.length)) {
              this.pauseTimer = rand(1.8, 4.2);
            } else {
              this._moveTo(dt, this.patrolTarget.x, this.patrolTarget.z, 1.02);
              moving = true;
              speedTarget = 1.02;
            }
          }
        }
      }

      /* --- Ambient vocalisations -------------------------------------- */
      this.growlTimer -= dt;
      if (this.growlTimer <= 0 && this.spawnGrace <= 0) {
        this.growlTimer = this.state === "chase" ? rand(2.2, 4.2) : rand(5, 10);
        if (this.cb.onGrowl) this.cb.onGrowl(this, this.state === "chase");
      }

      this._integrateRotation(dt);
      this._animate(dt, time, moving ? Math.max(speedTarget, 0.4) : 0);
    }

    _integrateRotation(dt) {
      const diff = this._angleDiff(this.targetRotation, this.rotation);
      this.rotation += diff * Math.min(1, 7.5 * dt);
      this.group.rotation.y = this.rotation;
    }

    /* ------------------------------------------------------------------ */
    /* Procedural animation                                               */
    /* ------------------------------------------------------------------ */

    _animate(dt, time, targetSpeed) {
      // Smooth the motion cues
      const tgtBlend = targetSpeed > 0.05 ? 1 : 0;
      this.moveBlend += (tgtBlend - this.moveBlend) * Math.min(1, dt * 6);
      this.speedSmoothed += (targetSpeed - this.speedSmoothed) * Math.min(1, dt * 4);
      const reachTarget = this.state === "chase" || this.windup > 0 || (this.state === "stagger" && this.bigStagger) ? 1 : (this.state === "alert" ? 0.55 : 0.12);
      this.armBlend += (reachTarget - this.armBlend) * Math.min(1, dt * 4.5);

      const cadence = 1.4 + this.speedSmoothed * 2.1;
      if (this.moveBlend > 0.02) this.cycle += dt * cadence;
      const c = this.cycle;
      const mb = this.moveBlend;

      const body = this.body;
      let bob = Math.abs(Math.sin(c)) * 0.05 * mb;
      let bodyPitch = this.baseHunch + 0.05 * mb + (this.state === "chase" ? 0.16 : 0) + this.armBlend * 0.06;
      let bodyRoll = Math.sin(c) * 0.05 * mb;
      let bodyY = bob;
      let headPitch = 0.08;
      let headRoll = 0.17 + Math.sin(time * 0.8) * 0.06;
      let armLx = -0.08 + Math.sin(c) * 0.3 * mb;
      let armRx = -0.08 - Math.sin(c) * 0.3 * mb;
      let armLz = -0.07;
      let armRz = 0.07;
      let elbowLx = -0.12;
      let elbowRx = -0.12;
      let legSwing = 0.62 * mb;

      // Reaching pose (chase)
      const reach = this.armBlend;
      armLx = armLx * (1 - reach) + (-1.32 + Math.sin(c * 0.5) * 0.1) * reach;
      armRx = armRx * (1 - reach) + (-1.32 - Math.sin(c * 0.5) * 0.1) * reach;
      armLz = armLz * (1 - reach) + (-0.16) * reach;
      armRz = armRz * (1 - reach) + (0.16) * reach;
      elbowLx = elbowLx * (1 - reach) + (-0.34 - Math.sin(c * 0.5 + 1) * 0.1) * reach;
      elbowRx = elbowRx * (1 - reach) + (-0.34 + Math.sin(c * 0.5 + 1) * 0.1) * reach;

      // Head twitches
      if (Math.sin(time * 1.7 + 3.1) > 0.985) headRoll += 0.28;
      if (Math.sin(time * 0.9 + 1.3) > 0.992) headPitch += 0.24;

      // Attack windup and swing
      if (this.windup > 0) {
        const w = clamp(1 - this.windup / 0.44, 0, 1);
        bodyPitch -= 0.18 * w;
        armRx = -0.95 - w * 1.9;
        elbowRx = -0.25 - w * 0.55;
        armRz = 0.28;
        armLx = -1.15;
        headRoll += 0.12 * w;
        bodyY += w * 0.04;
      } else if (this.attackAnim > 0) {
        const a = clamp(this.attackAnim / 0.34, 0, 1);
        const swing = Math.sin((1 - a) * Math.PI);
        armRx = -2.65 + (1 - a) * 2.2;
        elbowRx = -0.75 + a * 0.6;
        bodyPitch += 0.32 * swing;
        bodyY -= 0.06 * swing;
      }

      // Stagger poses
      if (this.state === "stagger") {
        const st = clamp(this.staggerTimer / (this.staggerMax || 1), 0, 1);
        if (this.bigStagger) {
          // Doubled over, going down on one knee
          const drop = clamp((1 - st) * 6, 0, 1); // drops fast, recovers at the end
          const recover = clamp(st * 6, 0, 1);
          const k = drop * (0.35 + 0.65 * recover);
          bodyY = -0.42 * k;
          bodyPitch = 0.68 * k;
          bodyRoll = Math.sin(time * 28) * 0.035 * k;
          armLx = -0.95 * k + (-0.08) * (1 - k);
          armRx = -0.8 * k + (-0.08) * (1 - k);
          elbowLx = -0.85 * k - 0.12;
          elbowRx = -0.7 * k - 0.12;
          armLz = -0.22 * k - 0.07;
          armRz = 0.22 * k + 0.07;
          headPitch = 0.55 * k + 0.08;
          headRoll = 0.05 + Math.sin(time * 22) * 0.07 * k;
          legSwing = 0;
          // left leg folds forward (kneeling)
          this.legL.rotation.x = 1.1 * k;
          this.legR.rotation.x = -0.35 * k;
        } else {
          const k = clamp(this.staggerTimer / 0.5, 0, 1);
          const jolt = Math.sin((1 - k) * Math.PI * 2.5) * (1 - k);
          bodyPitch = -0.28 * jolt;
          bodyRoll += 0.16 * jolt;
          bodyY += 0.03 * jolt;
          armLx = -0.65 * (1 - k) - 0.08;
          armRx = -0.45 * (1 - k) - 0.08;
          armLz = -0.35 * jolt - 0.07;
          armRz = 0.4 * jolt + 0.07;
          elbowLx = -0.6 * (1 - k) - 0.12;
          elbowRx = -0.5 * (1 - k) - 0.12;
          headRoll += 0.4 * jolt;
          headPitch -= 0.25 * jolt;
          legSwing = 0;
          this.legL.rotation.x = 0;
          this.legR.rotation.x = 0;
        }
      } else if (this.windup <= 0 && this.attackAnim <= 0) {
        // Leg swing while walking (blended)
        this.legL.rotation.x = Math.sin(c) * legSwing;
        this.legR.rotation.x = -Math.sin(c) * legSwing;
      }

      // Spawn rise
      let riseY = 0;
      if (this.spawnGrace > 0 && this.spawnRise > 0) {
        const r = clamp(this.spawnGrace / this.spawnRise, 0, 1);
        riseY = -r * r * 1.9;
      }

      body.position.y += (bodyY + riseY - body.position.y) * Math.min(1, dt * 14);
      body.rotation.x += (bodyPitch - body.rotation.x) * Math.min(1, dt * 10);
      body.rotation.z += (bodyRoll - body.rotation.z) * Math.min(1, dt * 10);
      this.coat.rotation.x = Math.sin(c * 2) * 0.03 * mb - this.armBlend * 0.04;

      this.head.rotation.x += (headPitch - this.head.rotation.x) * Math.min(1, dt * 8);
      this.head.rotation.z += (headRoll - this.head.rotation.z) * Math.min(1, dt * 6);

      this.armL.rotation.x += (armLx - this.armL.rotation.x) * Math.min(1, dt * 16);
      this.armR.rotation.x += (armRx - this.armR.rotation.x) * Math.min(1, dt * 16);
      this.armL.rotation.z += (armLz - this.armL.rotation.z) * Math.min(1, dt * 12);
      this.armR.rotation.z += (armRz - this.armR.rotation.z) * Math.min(1, dt * 12);
      this.elbowL.rotation.x += (elbowLx - this.elbowL.rotation.x) * Math.min(1, dt * 14);
      this.elbowR.rotation.x += (elbowRx - this.elbowR.rotation.x) * Math.min(1, dt * 14);

      this.group.rotation.y = this.rotation;
      const baseY = this.level === "basement" ? -4 : 0;
      this.group.position.set(this.x, baseY, this.z);
    }

    // Rough hit spheres for bullet tests (world space)
    getHitSpheres() {
      if (!this.active) return [];
      const baseY = this.level === "basement" ? -4 : 0;
      const hunch = this.body ? -this.body.position.y : 0;
      return [
        { x: this.x, y: baseY + 1.25 - hunch * 0.5, z: this.z, r: 0.42 },  // torso / coat
        { x: this.x + Math.sin(this.rotation) * 0.05, y: baseY + 2.02 - hunch, z: this.z + Math.cos(this.rotation) * 0.05, r: 0.24 } // head
      ];
    }
  }

  window.Mourner = Mourner;
})();
