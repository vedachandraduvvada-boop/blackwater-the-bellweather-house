/* ==========================================================================
   BLACKWATER — the cellar, the ritual room, and the storm hatch
   ========================================================================== */

(function () {
  "use strict";

  const T = THREE;

  function addBasement(world) {
    const P = world.positions;
    const V = function (x, y, z) { return new T.Vector3(x, y, z); };
    const M = world.mats;
    const base = world.groups.basement;
    const B = world.builders;
    const FLOOR = -4;
    const CEIL = -0.8;

    /* ------------------------------------------------------------------ */
    /* Shell                                                              */
    /* ------------------------------------------------------------------ */

    world.addFloor("basement", 2, 2, 22, 18, M.concreteBase, 5, 4, FLOOR);
    world.addCeiling("basement", 2, 2, 22, 18, M.concreteBase, 5, 4, CEIL);

    const wallOpts = { baseY: FLOOR, height: 3.2, trim: false, baseMat: M.stoneBase };
    world.addWall("basement", 2, 2, 2, 18, wallOpts);
    world.addWall("basement", 22, 2, 22, 18, wallOpts);
    world.addWall("basement", 2, 2, 22, 2, wallOpts);
    world.addWall("basement", 2, 18, 12, 18, wallOpts);
    world.addWall("basement", 13.4, 18, 22, 18, wallOpts);

    // Partition at z = 7 with two openings (storage x 4..6, ritual x 15..17)
    world.addWall("basement", 14.6, 7, 14.6, 2, wallOpts);
    world.addWall("basement", 10, 7, 10, 2, wallOpts);
    world.addWall("basement", 2, 7, 4, 7, wallOpts);
    world.addWall("basement", 6, 7, 15, 7, wallOpts);
    world.addWall("basement", 17, 7, 22, 7, wallOpts);
    world.addHeader("basement", 4, 7, 6, 7, -1.75, CEIL, { baseMat: M.stoneBase });
    world.addHeader("basement", 15, 7, 17, 7, -1.75, CEIL, { baseMat: M.stoneBase });
    world.addHeader("basement", 12, 18, 13.4, 18, -1.8, CEIL, { baseMat: M.stoneBase });

    // Back door (sealed behind you)
    world.addDoor({
      name: "cellarBack", level: "basement", x: 12.7, z: 18, y: FLOOR, baseY: FLOOR, width: 1.4, height: 2.2,
      rotY: Math.PI, hinge: -1, angle: 0, openAngle: 1.6, collider: true,
      headerBase: M.stoneBase, frameMat: M.metalRust, panelMat: M.woodDark, insetMat: M.woodMid, knobMat: M.metal
    });
    // The back door sits in a gap 12..13.4; adjust wall segment above
    world.addBox(base, 0.35, 3.2, 0.2, M.stoneBase, 12.2, -2.4, 18.0, { cast: false });
    world.addBox(base, 0.1, 2.2, 0.16, M.woodDark, 13.38, -2.9, 17.9, { cast: false });
    P.cellarBackDoor = V(12.7, -2.6, 17.6);

    // Ceiling beams and pipes
    [9.2, 11.8, 14.4, 16.4].forEach(function (bz, i) {
      world.addBox(base, 20, 0.22, 0.28, M.woodDark, 12, -0.96, bz, { cast: false });
    });
    world.addBox(base, 0.28, 0.22, 10.8, M.woodDark, 9.6, -0.96, 12.45, { cast: false });
    world.addCylinder(base, 0.07, 0.07, 19.6, M.metalRust, 12, -1.12, 8.2, { rotZ: Math.PI / 2, seg: 8, cast: false });
    world.addCylinder(base, 0.045, 0.045, 19.6, M.metal, 12, -1.2, 8.35, { rotZ: Math.PI / 2, seg: 8, cast: false });
    world.addCylinder(base, 0.06, 0.06, 10.8, M.metalRust, 2.3, -1.35, 12.4, { rotX: Math.PI / 2, seg: 8, cast: false });

    // Pillars
    [[6.2, 10.4], [11.0, 10.4], [15.8, 10.4], [19.6, 12.6]].forEach(function (p) {
      world.addBox(base, 0.62, 3.2, 0.62, M.stoneDark, p[0], -2.4, p[1]);
      world.addBox(base, 0.82, 0.22, 0.82, M.stoneDark, p[0], -3.86, p[1]);
      world.addBox(base, 0.82, 0.22, 0.82, M.stoneDark, p[0], -0.96, p[1]);
      world.addCollider("basement", p[0] - 0.34, p[1] - 0.34, p[0] + 0.34, p[1] + 0.34, { name: "cellar pillar" });
    });

    // Puddles
    [[8.2, 13.0, 2.6, 1.6, 0.3], [15.6, 9.3, 3.2, 1.8, -0.2], [11.6, 16.3, 1.8, 1.2, 0.1], [6.6, 5.6, 2.0, 1.4, -0.4], [18.4, 12.0, 1.8, 1.3, 0.5]].forEach(function (q) {
      const p = new T.Mesh(new T.PlaneGeometry(q[2], q[3]), M.water);
      p.rotation.x = -Math.PI / 2;
      p.rotation.z = q[4];
      p.position.set(q[0], FLOOR + 0.012, q[1]);
      base.add(p);
    });

    // Hanging chains
    [[8.9, 9.0, 1.25], [14.1, 14.9, 1.0], [19.0, 8.8, 1.4], [6.4, 15.8, 0.95]].forEach(function (c) {
      const g = new T.Group();
      g.position.set(c[0], CEIL, c[1]);
      base.add(g);
      for (let i = 0; i < 6; i++) {
        const link = world.addTorus(g, 0.07, 0.018, M.metalRust, 0, -0.12 - i * 0.15, 0, { rotX: Math.PI / 2, rotY: i % 2 === 0 ? 0 : Math.PI / 2, seg: 10, cast: false });
        link.scale.set(1, 1.35, 1);
      }
      world.addTorus(g, 0.13, 0.022, M.metalRust, 0, -c[2], 0, { rotX: 0, seg: 14, cast: false });
      world.addTorus(g, 0.13, 0.022, M.metalRust, 0, -c[2], 0, { rotY: Math.PI / 2, seg: 14, cast: false });
    });

    /* ------------------------------------------------------------------ */
    /* Hanging basement lights                                            */
    /* ------------------------------------------------------------------ */

    function basementBulb(x, z, color, intensity, distance, opts) {
      const o = opts || {};
      const bulbY = o.y || -1.32;
      const g = new T.Group();
      g.position.set(x, 0, z);
      base.add(g);
      world.addCylinder(g, 0.012, 0.012, CEIL - bulbY, M.metalDark, 0, (CEIL + bulbY) / 2, 0, { seg: 6, cast: false });
      const bm = new T.MeshStandardMaterial({ color: o.bulbColor || 0xffd8a0, emissive: color, emissiveIntensity: 1.3, roughness: 0.5 });
      world.addSphere(g, 0.06, bm, 0, bulbY - 0.03, 0, { seg: 10, rings: 8, cast: false });
      world.addCylinder(g, 0.04, 0.04, 0.08, M.metalDark, 0, bulbY + 0.02, 0, { seg: 8, cast: false });
      const caged = o.cage !== false;
      if (caged) {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          world.addCylinder(g, 0.006, 0.006, 0.25, M.metalDark, Math.cos(a) * 0.095, bulbY - 0.05, Math.sin(a) * 0.095, { seg: 5, cast: false });
        }
        world.addTorus(g, 0.1, 0.008, M.metalDark, 0, bulbY + 0.075, 0, { rotX: Math.PI / 2, seg: 12, cast: false });
        world.addTorus(g, 0.1, 0.008, M.metalDark, 0, bulbY - 0.175, 0, { rotX: Math.PI / 2, seg: 12, cast: false });
      }
      const entry = world.addPointLight(color, intensity, distance, x, bulbY - 0.05, z, {
        style: "flicker", speed: o.speed || 11, min: o.min === undefined ? 0.15 : o.min, max: o.max === undefined ? 0.95 : o.max, phase: o.phase || 0
      });
      return { group: g, bulbMat: bm, entry: entry };
    }

    world.props.basementBulbs = [
      basementBulb(8.0, 13.6, 0xffd09a, 0.62, 8.0, { speed: 9.5, min: 0.12, max: 0.85, phase: 1.3 }),
      basementBulb(16.4, 11.6, 0xffc88a, 0.52, 7.5, { speed: 13, min: 0.08, max: 0.8, phase: 4.1 }),
      basementBulb(6.2, 5.2, 0xffb070, 0.42, 6.5, { speed: 8.2, min: 0.1, max: 0.78, phase: 2.4 }),
      basementBulb(13.4, 3.8, 0xffb070, 0.3, 5.5, { speed: 7.0, min: 0.1, max: 0.7, phase: 0.5 })
    ];

    /* ------------------------------------------------------------------ */
    /* Storage room (x 2..10, z 2..7) + storm hatch                       */
    /* ------------------------------------------------------------------ */

    // Workbench on the north wall
    (function () {
      world.addBox(base, 4.0, 0.1, 0.75, M.woodDark, 5.1, -3.15, 2.48);
      [[3.2, 2.2], [7.0, 2.2], [3.2, 2.78], [7.0, 2.78]].forEach(function (l) {
        world.addBox(base, 0.12, 0.85, 0.12, M.woodDark, l[0], -3.6, l[1]);
      });
      world.addBox(base, 3.7, 0.07, 0.6, M.woodDark, 5.1, -3.55, 2.5, { cast: false });
      world.addBox(base, 3.8, 1.75, 0.28, M.woodDark, 5.1, -2.25, 2.2, { cast: false });
      // Shelf clutter: jars and boxes
      const jarMat = new T.MeshStandardMaterial({ color: 0x3b3d2c, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.82 });
      for (let i = 0; i < 7; i++) {
        const jx = 3.5 + i * 0.5;
        world.addCylinder(base, 0.075, 0.08, 0.18 + (i % 3) * 0.05, i % 3 === 0 ? M.ceramic : jarMat, jx, -1.29, 2.21, { seg: 10, cast: false });
        world.addCylinder(base, 0.085, 0.085, 0.025, M.metalRust, jx, -1.18 + (i % 3) * 0.025, 2.21, { seg: 10, cast: false });
      }
      world.addBox(base, 0.5, 0.28, 0.32, M.woodMid, 6.6, -1.02, 2.22, { rotY: 0.08, cast: false });
      // Tools on the bench
      world.addBox(base, 0.5, 0.025, 0.05, M.metalRust, 5.8, -3.09, 2.5, { rotY: 0.3 });
      world.addBox(base, 0.3, 0.05, 0.02, M.metal, 5.72, -3.085, 2.48, { rotY: 0.3 });
      world.addCylinder(base, 0.07, 0.09, 0.2, M.ceramic, 3.55, -3.0, 2.58, { seg: 12 });
      world.addCollider("basement", 3.0, 2.1, 7.2, 2.9, { blocksSight: false, name: "storage bench" });
      P.cutters = V(4.45, -3.05, 2.64);
      P.firstaidBasement = V(6.35, -3.05, 2.6);
    })();

    // Metal shelf on the storage's east side
    (function () {
      [3.2, 5.8].forEach(function (sz) {
        [-0.38, 0.38].forEach(function (dx) {
          world.addBox(base, 0.05, 1.95, 0.05, M.metalRust, 9.66 + dx, -3.02, sz);
        });
      });
      [4.05, 4.95, 5.85].forEach(function (sy) {
        world.addBox(base, 0.82, 0.04, 2.7, M.woodDark, 9.66, sy, 4.5);
      });
      // Crates and jars on shelves
      world.addBox(base, 0.55, 0.4, 0.65, M.woodMid, 9.64, 4.27, 3.55);
      world.addBox(base, 0.6, 0.32, 0.5, M.woodDark, 9.64, 5.13, 5.2);
      world.addCylinder(base, 0.09, 0.1, 0.26, M.ceramic, 9.6, 4.2, 4.95, { seg: 10 });
      world.addCylinder(base, 0.08, 0.09, 0.22, M.ceramic, 9.6, 5.1, 4.25, { seg: 10 });
      world.addBox(base, 0.7, 0.5, 0.9, M.woodMid, 9.62, 6.12, 4.6);
      world.addCollider("basement", 9.2, 3.05, 9.95, 5.95, { name: "storage shelves" });
    })();

    // Crate by the opening
    (function () {
      world.addBox(base, 0.95, 0.8, 0.95, M.woodMid, 8.35, -3.6, 5.6, { rotY: 0.2 });
      world.addBox(base, 0.7, 0.6, 0.7, M.woodDark, 8.3, -2.9, 5.6, { rotY: -0.15 });
      world.addBox(base, 0.98, 0.06, 0.08, M.metalRust, 8.35, -3.22, 5.6, { rotY: 0.2, cast: false });
      world.addCollider("basement", 7.8, 5.05, 8.9, 6.15, { name: "storage crates" });
    })();

    // Storm hatch on the west wall
    (function () {
      const g = new T.Group();
      g.position.set(2.13, -2.42, 4.6);
      g.rotation.y = Math.PI / 2;
      base.add(g);
      // Frame
      world.addBox(g, 2.0, 0.14, 0.16, M.metalRust, 0, 0.82, 0);
      world.addBox(g, 2.0, 0.14, 0.16, M.metalRust, 0, -0.82, 0);
      world.addBox(g, 0.14, 1.78, 0.16, M.metalRust, -0.93, 0, 0);
      world.addBox(g, 0.14, 1.78, 0.16, M.metalRust, 0.93, 0, 0);
      // Double doors
      const panelMat = M.metalRust.clone();
      panelMat.color.set(0x3d3b35);
      world.addBox(g, 0.85, 1.56, 0.09, panelMat, -0.44, 0, 0.03);
      world.addBox(g, 0.85, 1.56, 0.09, panelMat, 0.44, 0, 0.03);
      // Cross braces
      [-0.44, 0.44].forEach(function (px) {
        world.addBox(g, 0.78, 0.07, 0.025, M.metalDark, px, 0.36, 0.09, { cast: false });
        world.addBox(g, 0.78, 0.07, 0.025, M.metalDark, px, -0.36, 0.09, { cast: false });
        world.addCylinder(g, 0.06, 0.06, 0.035, M.metal, px, 0.0, 0.1, { rotX: Math.PI / 2, seg: 12, cast: false });
      });
      for (let i = 0; i < 12; i++) {
        const px = (i % 2 === 0 ? -0.44 : 0.44) + (i % 4 < 2 ? -0.3 : 0.3);
        const py = i < 6 ? 0.64 : -0.64;
        world.addSphere(g, 0.022, M.metal, px, py, 0.085, { seg: 6, rings: 5, cast: false });
      }
      // Chain and padlock
      const chain = new T.Group();
      g.add(chain);
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const x = -0.86 + t * 1.72;
        const y = 0.04 - 0.22 * 4 * t * (1 - t);
        const link = world.addTorus(chain, 0.07, 0.018, M.metal, x, y, 0.14 + (i % 2) * 0.02, { rotZ: i % 2 === 0 ? 0.2 : Math.PI / 2 + 0.2, seg: 10, cast: false });
        link.scale.y = 1.3;
      }
      world.addBox(chain, 0.18, 0.22, 0.07, M.brassDark, 0.06, -0.12, 0.16);
      world.addTorus(chain, 0.06, 0.018, M.metal, 0.06, 0.0, 0.16, { arc: Math.PI, seg: 10, cast: false });
      world.props.hatchChain = chain;
      world.props.hatch = g;
      // Warning stripe
      world.addBox(g, 1.8, 0.1, 0.03, M.brassDark, 0, 0.98, 0.04, { cast: false });
      // Red lamp over hatch
      world.addSphere(base, 0.055, M.redBulb, 2.28, -1.2, 4.6, { seg: 10, rings: 8, cast: false });
      world.addBox(base, 0.1, 0.14, 0.16, M.metalDark, 2.2, -1.12, 4.6);
      world.addPointLight(0xff3b22, 0.55, 4.5, 2.65, -1.45, 4.6, { style: "flicker", speed: 9, min: 0.3, max: 1.0, phase: 0.9 });
      P.basementHatch = V(2.72, -2.45, 4.6);
      world.addCollider("basement", 2.05, 3.55, 2.35, 5.65, { blocksSight: false, name: "storm hatch" });
    })();

    /* ------------------------------------------------------------------ */
    /* Main cellar (x 2..22, z 7..18)                                     */
    /* ------------------------------------------------------------------ */

    // Workbench with the ledger
    (function () {
      world.addBox(base, 2.0, 0.1, 0.8, M.woodDark, 4.9, -3.13, 10.8);
      [[4.05, 10.5], [5.75, 10.5], [4.05, 11.1], [5.75, 11.1]].forEach(function (l) {
        world.addBox(base, 0.1, 0.85, 0.1, M.woodDark, l[0], -3.6, l[1]);
      });
      world.addBox(base, 0.5, 0.1, 0.14, M.metalRust, 5.55, -3.03, 10.9, { rotY: 0.2 });
      world.addCylinder(base, 0.05, 0.06, 0.16, M.ceramic, 4.25, -3.0, 10.55, { seg: 10 });
      world.addBox(base, 0.34, 0.08, 0.26, B.bookMats[1], 5.35, -3.04, 10.55, { rotY: -0.2 });
      world.addCollider("basement", 3.8, 10.3, 6.0, 11.3, { blocksSight: false, name: "cellar workbench" });
      P.noteBasement = V(4.55, -3.05, 10.78);
      P.batteryBasement = V(5.25, -3.05, 10.72);
    })();

    // Crates, barrels, and a second table
    (function () {
      const crates = [
        [7.0, 8.2, 1.0, 0.85, 0.9, 0.15], [7.15, 8.25, 0.68, 0.55, 0.62, -0.22],
        [20.0, 8.1, 0.9, 0.8, 0.9, -0.1], [20.05, 8.1, 0.62, 0.5, 0.6, 0.25],
        [3.55, 16.6, 0.95, 0.75, 0.85, 0.1], [18.7, 16.3, 0.9, 0.8, 0.9, -0.3]
      ];
      let idx = 0;
      crates.forEach(function (c, i) {
        const lower = i % 2 === 0;
        const cy = lower ? FLOOR + c[3] / 2 : FLOOR + crates[i - 1][3] + c[3] / 2;
        world.addBox(base, c[2], c[3], c[4], i % 2 === 0 ? M.woodMid : M.woodDark, c[0], cy, c[1], { rotY: c[5] });
        world.addBox(base, c[2] + 0.02, 0.07, 0.08, M.metalRust, c[0], cy + 0.15, c[1] + c[4] / 2 - 0.02, { rotY: c[5], cast: false });
        if (lower) {
          world.addCollider("basement", c[0] - c[2] / 2 - 0.05, c[1] - c[4] / 2 - 0.05, c[0] + c[2] / 2 + 0.05, c[1] + c[4] / 2 + 0.05, { blocksSight: false, name: "cellar crates" });
        }
        idx++;
      });

      // Barrels
      [[3.0, 13.3], [3.05, 14.35], [20.9, 14.0], [20.85, 15.1], [14.2, 16.6]].forEach(function (b) {
        world.addCylinder(base, 0.36, 0.4, 0.95, M.woodDark, b[0], FLOOR + 0.475, b[1], { seg: 14 });
        world.addTorus(base, 0.38, 0.025, M.metalRust, b[0], FLOOR + 0.25, b[1], { rotX: Math.PI / 2, seg: 16 });
        world.addTorus(base, 0.38, 0.025, M.metalRust, b[0], FLOOR + 0.72, b[1], { rotX: Math.PI / 2, seg: 16 });
        world.addCollider("basement", b[0] - 0.4, b[1] - 0.4, b[0] + 0.4, b[1] + 0.4, { blocksSight: false, name: "barrel" });
      });

      // Preparation table with jars
      world.addBox(base, 1.8, 0.1, 0.7, M.woodDark, 16.6, -3.2, 13.4);
      [[15.85, 13.2], [17.35, 13.2], [15.85, 13.6], [17.35, 13.6]].forEach(function (l) {
        world.addBox(base, 0.09, 0.78, 0.09, M.woodDark, l[0], -3.6, l[1]);
      });
      const jarMat = new T.MeshStandardMaterial({ color: 0x3d3a2a, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.84 });
      [16.05, 16.4, 16.95, 17.25].forEach(function (jx, i) {
        world.addCylinder(base, 0.07, 0.08, 0.2 + (i % 2) * 0.07, jarMat, jx, -3.02 + (i % 2) * 0.035, 13.4, { seg: 10 });
        world.addCylinder(base, 0.085, 0.085, 0.03, M.metalRust, jx, -2.9 + (i % 2) * 0.035 + (i % 2) * 0.035, 13.4, { seg: 10, cast: false });
      });
      world.addBox(base, 0.4, 0.06, 0.12, M.metal, 16.6, -3.13, 13.2, { rotY: 0.2 });
      world.addCollider("basement", 15.6, 12.95, 17.6, 13.85, { blocksSight: false, name: "prep table" });
    })();

    // Hanging cage
    (function () {
      const g = new T.Group();
      g.position.set(13.2, -1.1, 15.9);
      base.add(g);
      world.addCylinder(g, 0.025, 0.025, 0.5, M.metalRust, 0, -0.25, 0, { seg: 6, cast: false });
      const cage = new T.Group();
      cage.position.y = -1.05;
      g.add(cage);
      const r = 0.42;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        world.addCylinder(cage, 0.012, 0.012, 1.0, M.metalRust, Math.cos(a) * r, 0, Math.sin(a) * r, { seg: 5, cast: false });
      }
      world.addTorus(cage, r, 0.022, M.metalRust, 0, 0.5, 0, { rotX: Math.PI / 2, seg: 18, cast: false });
      world.addTorus(cage, r, 0.022, M.metalRust, 0, -0.5, 0, { rotX: Math.PI / 2, seg: 18, cast: false });
      world.addTorus(cage, r, 0.02, M.metalRust, 0, 0, 0, { rotX: Math.PI / 2, seg: 18, cast: false });
      // rags inside
      world.addBox(cage, 0.45, 0.6, 0.3, M.fabricDark, 0, -0.18, 0, { cast: false });
    })();

    /* ------------------------------------------------------------------ */
    /* Ritual chamber (x 10..22, z 2..7)                                  */
    /* ------------------------------------------------------------------ */

    // Sigil on the floor
    (function () {
      const mat = new T.MeshBasicMaterial({
        map: world.tex.sigil, transparent: true, opacity: 0.72, depthWrite: false, color: 0xcfc3a4,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      });
      const sig = new T.Mesh(new T.PlaneGeometry(4.6, 4.6), mat);
      sig.rotation.x = -Math.PI / 2;
      sig.position.set(17.6, FLOOR + 0.018, 4.35);
      base.add(sig);
      world.props.sigil = sig;
    })();

    // Altar with candles
    (function () {
      world.addBox(base, 2.0, 0.88, 1.0, M.stoneDark, 18.2, FLOOR + 0.44, 4.25);
      world.addBox(base, 2.15, 0.1, 1.15, M.marble, 18.2, FLOOR + 0.93, 4.25);
      world.addBox(base, 0.5, 0.02, 1.08, M.fabricRed, 18.2, FLOOR + 0.99, 4.25, { cast: false });
      // Carvings
      world.addBox(base, 1.7, 0.28, 0.02, M.stoneDark, 18.2, FLOOR + 0.5, 3.74, { cast: false });
      // Candles
      const flamePos = [
        [17.42, 4.05, 0.34], [17.5, 4.45, 0.24], [18.95, 4.02, 0.28], [18.9, 4.48, 0.38],
        [18.25, 4.55, 0.22], [17.8, 3.85, 0.3], [19.25, 4.3, 0.16]
      ];
      const flames = [];
      flamePos.forEach(function (c) {
        const cy = FLOOR + 0.98 + c[2] / 2;
        world.addCylinder(base, 0.035, 0.045, c[2], M.wax, c[0], cy, c[1], { seg: 10 });
        world.addTorus(base, 0.07, 0.015, M.brassDark, c[0], FLOOR + 0.995, c[1], { rotX: Math.PI / 2, seg: 12, cast: false });
        const f = B.makeFlame(base, c[0], FLOOR + 0.98 + c[2] + 0.035, c[1], 1.1);
        flames.push(f);
      });
      // Skull-like relic and bowl
      world.addSphere(base, 0.11, M.bone, 18.65, FLOOR + 1.08, 4.02, { seg: 12, rings: 10, scaleY: 1.05 });
      world.addSphere(base, 0.022, M.black, 18.61, FLOOR + 1.09, 3.92, { seg: 6, rings: 5, cast: false });
      world.addSphere(base, 0.022, M.black, 18.69, FLOOR + 1.09, 3.92, { seg: 6, rings: 5, cast: false });
      world.addBox(base, 0.08, 0.06, 0.1, M.bone, 18.65, FLOOR + 1.0, 3.98, { cast: false });
      world.addCylinder(base, 0.22, 0.14, 0.13, M.brassDark, 17.75, FLOOR + 1.05, 4.05, { seg: 16 });
      world.addCylinder(base, 0.18, 0.18, 0.015, M.ember, 17.75, FLOOR + 1.1, 4.05, { seg: 16, cast: false });
      world.addCollider("basement", 17.15, 3.68, 19.25, 4.82, { blocksSight: false, name: "altar" });
      // Light from the candles
      world.props.altarLight = world.addPointLight(0xff8d4a, 1.25, 7.0, 18.2, FLOOR + 1.65, 4.25, { style: "fire", speed: 9.6, min: 0.66, max: 1.16, phase: 4.9 });
      world.props.basementFlames = flames;
      P.basementCamera = V(18.2, FLOOR + 1.03, 4.15);
    })();

    // Cages and clutter on the ritual room's east side
    (function () {
      const cg = new T.Group();
      cg.position.set(21.2, FLOOR, 6.0);
      base.add(cg);
      const w = 1.05, h = 1.5, d = 1.05;
      [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]].forEach(function (p) {
        world.addBox(cg, 0.05, h, 0.05, M.metalRust, p[0], h / 2, p[1]);
      });
      for (let i = 0; i <= 6; i++) {
        const x = -w / 2 + (i / 6) * w;
        world.addCylinder(cg, 0.012, 0.012, h, M.metalRust, x, h / 2, -d / 2, { seg: 5, cast: false });
        world.addCylinder(cg, 0.012, 0.012, h, M.metalRust, x, h / 2, d / 2, { seg: 5, cast: false });
      }
      world.addBox(cg, w, 0.05, 0.05, M.metalRust, 0, h, -d / 2);
      world.addBox(cg, w, 0.05, 0.05, M.metalRust, 0, h, d / 2);
      world.addBox(cg, w, 0.06, d, M.woodDark, 0, 0.03, 0);
      world.addBox(cg, 0.5, 0.35, 0.4, M.fabricDark, 0.1, 0.25, 0.05, { rotY: 0.3 });
      world.addCollider("basement", 20.6, 5.4, 21.85, 6.6, { blocksSight: false, name: "cage" });
      // Bones scattered
      for (let i = 0; i < 8; i++) {
        const bx = 15.2 + (i * 0.73) % 4.2;
        const bz = 2.6 + ((i * 1.37) % 2.9);
        world.addCylinder(base, 0.022, 0.022, 0.22, M.bone, bx, FLOOR + 0.03, bz, { rotZ: Math.PI / 2, rotY: i * 0.7, seg: 6, cast: false });
      }
    })();

    // Ragged cloth strips hanging in the ritual doorway
    (function () {
      const stripMat = M.fabricDark.clone();
      stripMat.opacity = 1;
      [15.15, 15.45, 15.8, 16.12, 16.46, 16.8].forEach(function (sx, i) {
        const h = 1.5 + (i % 3) * 0.28;
        const strip = new T.Mesh(new T.PlaneGeometry(0.24, h), stripMat);
        strip.position.set(sx, -1.75 - h / 2, 6.98);
        strip.rotation.y = 0.05 * (i % 2 === 0 ? 1 : -1);
        strip.castShadow = true;
        base.add(strip);
      });
    })();

    // Small offering table near the back wall
    (function () {
      world.addBox(base, 1.4, 0.08, 0.6, M.woodDark, 12.2, -3.25, 2.45);
      [[11.6, 2.2], [12.8, 2.2], [11.6, 2.7], [12.8, 2.7]].forEach(function (l) {
        world.addBox(base, 0.08, 0.72, 0.08, M.woodDark, l[0], -3.64, l[1]);
      });
      world.addBox(base, 0.3, 0.07, 0.24, M.paperBlank, 12.0, -3.18, 2.45, { rotY: 0.3 });
      world.addCylinder(base, 0.05, 0.06, 0.17, M.ceramic, 12.55, -3.13, 2.45, { seg: 10 });
      world.addCollider("basement", 11.45, 2.1, 12.95, 2.8, { blocksSight: false, name: "offering table" });
    })();

    // Entry landing lighting cue
    world.addSphere(base, 0.05, M.redBulb, 12, -1.5, 15.8, { seg: 8, rings: 6, cast: false });

    /* ------------------------------------------------------------------ */
    /* Positions                                                          */
    /* ------------------------------------------------------------------ */

    P.basementStart = V(12, FLOOR, 15.7);
    P.basementNoteLook = V(4.55, -2.9, 10.7);
    P.enemySpawnBasement = V(12, FLOOR, 13.6);
    P.basementExit = V(12.7, -2.7, 17.6);

    return world;
  }

  window.GameWorldBasement = { add: addBasement };
})();
