/* ==========================================================================
   BLACKWATER — house furniture and dressing (bathroom, study, hall, foyer)
   ========================================================================== */

(function () {
  "use strict";

  const T = THREE;

  function addHouseProps2(world) {
    const P = world.positions;
    const V = function (x, y, z) { return new T.Vector3(x, y, z); };
    const M = world.mats;
    const house = world.groups.house;
    const B = world.builders;

    /* ================================================================== */
    /* BATHROOM                                                           */
    /* ================================================================== */

    // Tiled upper walls
    (function () {
      const northMat = world.cloneSurface(M.tileBathBase, 5, 1);
      const north = new T.Mesh(new T.PlaneGeometry(9.2, 1.15), northMat);
      north.position.set(19.3, 1.72, 7.105);
      north.receiveShadow = true;
      house.add(north);
      const eastMat = world.cloneSurface(M.tileBathBase, 2, 1);
      const east = new T.Mesh(new T.PlaneGeometry(3.8, 1.15), eastMat);
      east.position.set(23.895, 1.72, 9.0);
      east.rotation.y = -Math.PI / 2;
      east.receiveShadow = true;
      house.add(east);
      const southMat = world.cloneSurface(M.tileBathBase, 5, 1);
      const south = new T.Mesh(new T.PlaneGeometry(9.2, 1.15), southMat);
      south.position.set(19.3, 1.72, 10.895);
      south.rotation.y = Math.PI;
      south.receiveShadow = true;
      house.add(south);
    })();

    // Bath mat
    (function () {
      const mat = new T.Mesh(new T.PlaneGeometry(1.5, 0.8), M.fabricBlue);
      mat.rotation.x = -Math.PI / 2;
      mat.position.set(18.2, 9.2, 0.014);
      mat.receiveShadow = true;
      house.add(mat);
    })();

    // Sink + mirror
    (function () {
      world.addCylinder(house, 0.13, 0.2, 0.78, M.porcelain, 18.4, 0.39, 7.58, { seg: 14 });
      const basin = world.addCylinder(house, 0.36, 0.22, 0.16, M.porcelain, 18.4, 0.86, 7.54, { seg: 18 });
      basin.scale.z = 0.82;
      const inner = world.addCylinder(house, 0.3, 0.3, 0.02, M.metalDark, 18.4, 0.943, 7.54, { seg: 18, cast: false });
      inner.scale.z = 0.82;
      world.addCylinder(house, 0.02, 0.028, 0.22, M.brass, 18.4, 1.02, 7.24, { seg: 10 });
      world.addCylinder(house, 0.016, 0.016, 0.2, M.brass, 18.4, 1.12, 7.34, { rotX: Math.PI / 2, seg: 10 });
      world.addCylinder(house, 0.032, 0.032, 0.065, M.brass, 18.62, 0.96, 7.3, { seg: 10 });
      world.addCylinder(house, 0.032, 0.032, 0.065, M.brass, 18.18, 0.96, 7.3, { seg: 10 });
      B.buildMirror(18.4, 1.76, 7.105, 0, 0.86, 1.02);
      // Soap and tooth glass
      world.addBox(house, 0.09, 0.035, 0.06, M.wax, 18.82, 0.955, 7.52, { rotY: 0.2, cast: false });
      world.addCylinder(house, 0.035, 0.03, 0.1, M.ceramic, 18.05, 0.98, 7.5, { seg: 10 });
    })();

    // Medicine cabinet, doors open, first aid on the shelf
    (function () {
      world.addBox(house, 0.82, 0.8, 0.12, M.woodMid, 20.9, 1.68, 7.17);
      world.addBox(house, 0.72, 0.7, 0.03, M.soot, 20.9, 1.68, 7.24, { cast: false });
      world.addBox(house, 0.72, 0.03, 0.22, M.woodDark, 20.9, 1.38, 7.28);
      // Open doors
      [-1, 1].forEach(function (side) {
        const hinge = new T.Group();
        hinge.position.set(20.9 + side * 0.41, 1.68, 7.25);
        hinge.rotation.y = side * -1.15;
        house.add(hinge);
        world.addBox(hinge, 0.4, 0.78, 0.035, M.woodDark, side * 0.2, 0, 0);
        const mir = new T.Mesh(new T.PlaneGeometry(0.3, 0.66), M.mirror);
        mir.position.set(side * 0.2, 0, 0.021);
        hinge.add(mir);
      });
      P.firstaidBath = V(20.9, 1.5, 7.5);
      P.bathCabinet = V(20.9, 1.65, 7.25);
    })();

    // Bathtub against the east wall
    (function () {
      world.addBox(house, 1.66, 0.56, 2.28, M.porcelain, 23.05, 0.3, 8.65);
      world.addBox(house, 1.7, 0.09, 0.13, M.porcelain, 23.05, 0.62, 7.55);
      world.addBox(house, 1.7, 0.09, 0.13, M.porcelain, 23.05, 0.62, 9.75);
      world.addBox(house, 0.13, 0.09, 2.1, M.porcelain, 22.26, 0.62, 8.65);
      world.addBox(house, 0.13, 0.09, 2.1, M.porcelain, 23.84, 0.62, 8.65);
      const water = new T.Mesh(new T.PlaneGeometry(1.4, 2.0), M.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(23.05, 0.595, 8.65);
      house.add(water);
      // Faucet
      world.addCylinder(house, 0.02, 0.025, 0.28, M.brass, 23.65, 0.75, 7.62, { seg: 10 });
      world.addCylinder(house, 0.018, 0.018, 0.24, M.brass, 23.53, 0.88, 7.62, { rotZ: Math.PI / 2, seg: 10 });
      // Claw feet
      [[22.45, 7.8], [23.65, 7.8], [22.45, 9.5], [23.65, 9.5]].forEach(function (f) {
        world.addSphere(house, 0.09, M.brassDark, f[0], 0.08, f[1], { seg: 10, rings: 8, scaleY: 0.9 });
      });
      // Towel over the edge
      world.addBox(house, 0.34, 0.03, 0.5, M.fabricCream, 22.22, 0.65, 8.5, { cast: false });
      world.addBox(house, 0.03, 0.46, 0.5, M.fabricCream, 22.05, 0.44, 8.5, { cast: false });
      world.addCollider("house", 22.1, 7.45, 23.95, 9.85, { blocksSight: false, name: "bathtub" });
    })();

    // Toilet
    (function () {
      world.addBox(house, 0.22, 0.52, 0.5, M.porcelain, 23.72, 0.78, 10.25);
      world.addBox(house, 0.26, 0.06, 0.56, M.porcelain, 23.72, 1.07, 10.25);
      world.addCylinder(house, 0.2, 0.26, 0.36, M.porcelain, 23.15, 0.36, 10.25, { seg: 16 });
      const bowl = world.addCylinder(house, 0.27, 0.27, 0.06, M.porcelain, 23.18, 0.55, 10.25, { seg: 16 });
      bowl.scale.x = 1.15;
      world.addCylinder(house, 0.19, 0.19, 0.015, M.water, 23.18, 0.585, 10.25, { seg: 16, cast: false });
      world.addBox(house, 0.03, 0.16, 0.12, M.brass, 23.82, 0.92, 10.02, { cast: false });
      world.addCylinder(house, 0.055, 0.055, 0.11, M.paperBlank, 23.85, 0.75, 9.85, { rotZ: Math.PI / 2, seg: 10 });
      world.addCollider("house", 22.82, 9.92, 23.95, 10.6, { blocksSight: false, name: "toilet" });
    })();

    // Ceiling light
    (function () {
      const bulbMat = world.makeBulbMaterial(true, 0xcfe0e2);
      world.addSphere(house, 0.17, bulbMat, 19.5, 3.04, 9.0, { seg: 14, rings: 8, scaleY: 0.55, cast: false });
      world.addCylinder(house, 0.2, 0.2, 0.04, M.metalDark, 19.5, 3.12, 9.0, { seg: 16, cast: false });
      world.props.bathLight = world.addPointLight(0xbfd4d8, 0.95, 8.0, 19.5, 2.82, 9.0, { powered: true, style: "flicker", speed: 14, min: 0.15, max: 1.08, phase: 3.3 });
    })();

    /* ================================================================== */
    /* STUDY                                                              */
    /* ================================================================== */

    world.addRug("house", 19.4, 16.0, 5.5, 4.2, M.rugRed, 0.014);

    B.buildBookshelf(18.1, 11.27, 0, 3.0, 2.5, 0.38);
    B.buildBookshelf(21.85, 11.27, 0, 2.7, 2.5, 0.38);
    world.addCollider("house", 16.5, 11.05, 19.7, 11.55, { name: "study bookshelf a" });
    world.addCollider("house", 20.4, 11.05, 23.3, 11.55, { name: "study bookshelf b" });

    // Writing desk
    (function () {
      world.addBox(house, 3.3, 0.08, 1.45, M.woodDark, 19.5, 0.82, 16.3);
      world.addBox(house, 0.62, 0.78, 1.25, M.woodDark, 18.18, 0.39, 16.3);
      world.addBox(house, 0.62, 0.78, 1.25, M.woodDark, 20.82, 0.39, 16.3);
      world.addBox(house, 2.02, 0.48, 0.06, M.woodDark, 19.5, 0.62, 16.92);
      // Drawer faces on the front (south)
      [[18.18, 0.55], [18.18, 0.24], [20.82, 0.55], [20.82, 0.24]].forEach(function (d) {
        world.addBox(house, 0.52, 0.24, 0.035, M.woodMid, d[0], d[1], 16.94, { cast: false });
        world.addSphere(house, 0.032, M.brass, d[0], d[1], 16.98, { seg: 8, rings: 6, cast: false });
      });
      // Books, papers, inkwell
      world.addBox(house, 0.34, 0.05, 0.26, B.bookMats[2], 18.25, 0.89, 15.92, { rotY: 0.2 });
      world.addBox(house, 0.31, 0.04, 0.24, B.bookMats[5], 18.27, 0.935, 15.94, { rotY: -0.08 });
      world.addCylinder(house, 0.035, 0.045, 0.07, M.black, 20.2, 0.9, 15.82, { seg: 10 });
      world.addCylinder(house, 0.008, 0.008, 0.18, M.wax, 20.2, 1.03, 15.82, { rotZ: 0.45, seg: 6 });
      // Candle
      world.addCylinder(house, 0.04, 0.05, 0.24, M.wax, 20.92, 0.98, 15.8, { seg: 10 });
      world.addTorus(house, 0.09, 0.02, M.brassDark, 20.92, 0.865, 15.8, { rotX: Math.PI / 2, seg: 14 });
      B.makeFlame(house, 20.92, 1.14, 15.8, 1.15);
      const entry = world.addPointLight(0xffb160, 0.9, 6.0, 20.6, 1.25, 15.55, { style: "fire", speed: 10.5, min: 0.68, max: 1.2, phase: 2.6 });
      world.props.studyCandle = entry;
      world.addCollider("house", 17.75, 15.5, 21.25, 17.12, { blocksSight: false, name: "desk" });
      P.noteStudy = V(19.05, 0.875, 15.98);
      P.ammoStudy = V(20.42, 0.875, 16.3);
      P.batteryStudy = V(18.55, 0.875, 16.35);
    })();

    B.buildChair(19.5, 17.68, Math.PI, M.woodDark);
    world.addCollider("house", 19.15, 17.35, 19.85, 18.0, { blocksSight: false, name: "desk chair" });

    // Grandfather clock
    (function () {
      const clock = new T.Group();
      clock.position.set(23.5, 0, 14.8);
      house.add(clock);
      // Base
      world.addBox(clock, 0.52, 0.75, 1.0, M.woodDark, 0, 0.375, 0);
      world.addBox(clock, 0.06, 0.55, 0.74, M.woodMid, -0.25, 0.42, 0);
      world.addBox(clock, 0.66, 0.07, 1.14, M.woodMid, -0.02, 0.77, 0);
      // Waist
      world.addBox(clock, 0.44, 1.32, 0.86, M.woodDark, 0.03, 1.44, 0);
      // Hood
      world.addBox(clock, 0.6, 0.9, 1.1, M.woodDark, 0, 2.55, 0);
      world.addBox(clock, 0.7, 0.08, 1.22, M.woodMid, -0.01, 2.12, 0);
      world.addBox(clock, 0.72, 0.13, 1.28, M.woodDark, 0, 3.06, 0);
      // Waist panel framing
      world.addBox(clock, 0.05, 1.12, 0.06, M.woodMid, -0.2, 1.45, 0.37);
      world.addBox(clock, 0.05, 1.12, 0.06, M.woodMid, -0.2, 1.45, -0.37);
      world.addBox(clock, 0.05, 0.06, 0.74, M.woodMid, -0.2, 2.02, 0);
      world.addBox(clock, 0.05, 0.06, 0.74, M.woodMid, -0.2, 0.88, 0);

      // Pendulum
      const pend = new T.Group();
      pend.position.set(-0.215, 1.95, 0);
      clock.add(pend);
      world.addCylinder(pend, 0.012, 0.012, 0.52, M.brassDark, 0, -0.26, 0, { seg: 8, cast: false });
      world.addCylinder(pend, 0.085, 0.085, 0.02, M.brass, 0, -0.54, 0, { rotZ: Math.PI / 2, seg: 16, cast: false });
      world.props.clockPendulum = pend;

      // Clock face
      const face = new T.Group();
      face.position.set(-0.305, 2.56, 0);
      face.rotation.y = -Math.PI / 2;
      clock.add(face);
      const faceMat = new T.MeshStandardMaterial({ map: world.tex.clockFace, roughness: 0.6, metalness: 0.1 });
      const dial = new T.Mesh(new T.CircleGeometry(0.305, 40), faceMat);
      dial.position.z = 0.002;
      face.add(dial);
      const bezel = new T.Mesh(new T.TorusGeometry(0.318, 0.026, 8, 36), M.brass);
      bezel.position.z = 0.018;
      face.add(bezel);

      function makeHand(length, width, z) {
        const pivot = new T.Group();
        pivot.position.z = z;
        face.add(pivot);
        const hand = new T.Mesh(new T.BoxGeometry(width, length, 0.012), M.brass);
        hand.position.y = length / 2 - 0.02;
        hand.castShadow = false;
        pivot.add(hand);
        const tip = new T.Mesh(new T.ConeGeometry(width * 1.1, 0.06, 4), M.brass);
        tip.position.y = length - 0.02;
        tip.castShadow = false;
        pivot.add(tip);
        return pivot;
      }
      const hourHand = makeHand(0.18, 0.026, 0.03);
      const minuteHand = makeHand(0.265, 0.018, 0.036);
      world.addSphere(face, 0.03, M.brass, 0, 0, 0.04, { seg: 12, rings: 8, cast: false });
      world.props.clockHands = { hour: hourHand, minute: minuteHand };

      // Dark recess behind the secret panel (revealed when the panel swings open)
      world.addBox(clock, 0.014, 0.44, 0.5, M.black, -0.198, 1.04, 0, { cast: false });
      // Secret compartment (opens when the clock is solved)
      const comp = new T.Group();
      comp.position.set(-0.23, 1.04, 0.285);
      clock.add(comp);
      world.addBox(comp, 0.035, 0.48, 0.55, M.woodMid, 0, 0, -0.275);
      world.addBox(comp, 0.02, 0.38, 0.45, M.woodDark, -0.025, 0, -0.275, { cast: false });
      world.addSphere(comp, 0.035, M.brass, -0.055, 0.0, -0.48, { seg: 10, rings: 6, cast: false });
      world.props.clockCompartment = comp;

      world.props.clock = clock;
      P.clock = V(22.95, 1.55, 14.8);
      world.addCollider("house", 23.1, 14.12, 23.95, 15.48, { name: "grandfather clock" });
    })();

    // Portrait over the desk + armchair by the window
    world.addFramedPortrait("house", 19.5, 2.34, 19.86, Math.PI, 1.25, 1.55, M.portraitB);
    B.buildArmchair(21.95, 18.4, -2.35, M.fabricOchre);
    world.addCollider("house", 21.35, 17.75, 22.55, 19.05, { blocksSight: false, name: "study armchair" });

    // A few loose papers on the floor
    world.addBox(house, 0.28, 0.012, 0.36, M.paperBlank, 17.4, 0.02, 17.3, { rotY: 0.5, cast: false });
    world.addBox(house, 0.26, 0.012, 0.34, M.paperBlank, 22.0, 0.02, 16.5, { rotY: -0.3, cast: false });

    /* ================================================================== */
    /* HALL + FOYER                                                       */
    /* ================================================================== */

    world.addRug("house", 12, 10.7, 2.05, 14.2, M.rugHall, 0.013);

    // Foyer console table against the west wall
    (function () {
      world.addBox(house, 0.48, 0.06, 1.52, M.woodDark, 9.84, 0.88, 18.0);
      world.addBox(house, 0.38, 0.18, 1.3, M.woodDark, 9.84, 0.76, 18.0);
      [[9.68, 17.32], [10.0, 17.32], [9.68, 18.68], [10.0, 18.68]].forEach(function (l) {
        world.addBox(house, 0.06, 0.86, 0.06, M.woodDark, l[0], 0.43, l[1]);
      });
      world.addCylinder(house, 0.028, 0.028, 0.1, M.brass, 9.64, 0.77, 18.0, { seg: 8, cast: false });
      world.addCollider("house", 9.58, 17.2, 10.12, 18.8, { blocksSight: false, name: "console table" });
      B.buildMirror(9.615, 1.96, 18.0, Math.PI / 2, 0.92, 1.25);
      P.noteFoyer = V(9.86, 0.93, 18.22);
      P.batteryHall = V(9.86, 0.93, 17.62);
    })();

    // Foyer portrait, candle sconce, coat rack
    world.addFramedPortrait("house", 14.39, 2.18, 18.62, -Math.PI / 2, 0.95, 1.15, M.portraitC);
    world.props.foyerCandle = B.makeWallCandle(14.38, 2.02, 17.3, -Math.PI / 2, { intensity: 0.9, distance: 7.5, color: 0xffb15e, speed: 10.5, min: 0.68, max: 1.14 });
    world.props.hallCandle = B.makeWallCandle(9.62, 1.98, 15.25, Math.PI / 2, { intensity: 0.62, distance: 6.0, color: 0xffb15e, speed: 9.0, min: 0.6, max: 1.12, phase: 3.6 });

    (function () {
      const g = new T.Group();
      g.position.set(14.02, 0, 19.0);
      house.add(g);
      world.addCylinder(g, 0.035, 0.045, 1.92, M.woodDark, 0, 0.96, 0, { seg: 10 });
      world.addCylinder(g, 0.24, 0.26, 0.05, M.woodDark, 0, 0.025, 0, { seg: 14 });
      world.addSphere(g, 0.06, M.woodDark, 0, 1.94, 0, { seg: 10, rings: 6 });
      [[0, 0.16], [0.16, 0], [-0.16, 0], [0, -0.16]].forEach(function (d) {
        world.addCylinder(g, 0.014, 0.014, 0.22, M.brassDark, d[0] * 0.8, 1.82, d[1] * 0.8, { rotX: d[1] ? Math.PI / 2 : 0, rotZ: d[0] ? Math.PI / 2 : 0, seg: 6 });
      });
      world.addBox(g, 0.36, 1.08, 0.16, M.fabricDark, -0.22, 1.16, 0.02, { rotZ: 0.03 });
      world.addBox(g, 0.32, 0.4, 0.15, M.fabricDark, -0.24, 0.7, 0.02, { rotZ: -0.08 });
      world.addCylinder(g, 0.15, 0.16, 0.09, M.fabricDark, -0.22, 1.78, 0.02, { seg: 14 });
      world.addCollider("house", 13.72, 18.7, 14.32, 19.3, { blocksSight: false, name: "coat rack" });
    })();

    // Front door chains and boards
    (function () {
      const g = new T.Group();
      house.add(g);
      function chain(ax, ay, bx, by, sag, links) {
        for (let i = 0; i <= links; i++) {
          const t = i / links;
          const x = ax + (bx - ax) * t;
          const y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
          const z = 19.9 + (i % 2) * 0.02;
          const link = world.addTorus(g, 0.075, 0.018, M.metal, x, y, z, { rotZ: i % 2 === 0 ? 0.25 : Math.PI / 2 + 0.25, seg: 12 });
          link.scale.y = 1.25;
          link.castShadow = false;
        }
      }
      chain(11.05, 1.62, 12.95, 1.12, 0.22, 12);
      chain(11.05, 1.04, 12.95, 1.54, 0.2, 12);
      // Padlock
      world.addBox(g, 0.17, 0.2, 0.07, M.metalRust, 12.0, 1.34, 19.87);
      world.addTorus(g, 0.065, 0.018, M.metal, 12.0, 1.47, 19.87, { arc: Math.PI, seg: 12 });
      // Planks
      world.addBox(g, 2.1, 0.17, 0.055, M.woodMid, 12.0, 0.72, 19.91, { rotZ: 0.035 });
      world.addBox(g, 2.1, 0.17, 0.055, M.woodMid, 12.0, 2.02, 19.91, { rotZ: -0.04 });
      world.props.frontChains = g;
      P.frontDoor = V(12, 1.3, 19.55);
    })();

    // Basement door sign + red lamp
    (function () {
      B.addSign(house, "CELLAR", 12, 2.47, 0.115, 0, 0.82, 0.3);
      world.addSphere(house, 0.055, M.redBulb, 12, 2.86, 0.19, { seg: 10, rings: 8, cast: false });
      world.addBox(house, 0.16, 0.08, 0.08, M.metalDark, 12, 2.93, 0.13);
      world.addPointLight(0xff4a2b, 0.42, 3.4, 12, 2.76, 0.45, { style: "flicker", speed: 8.5, min: 0.3, max: 1.0, phase: 1.4 });
    })();

    // Fuse box on the hall wall
    (function () {
      const g = new T.Group();
      g.position.set(9.6, 1.56, 10.3);
      g.rotation.y = Math.PI / 2;
      house.add(g);
      world.addBox(g, 0.4, 0.56, 0.14, M.metal, 0, 0, 0.06);
      world.addBox(g, 0.32, 0.48, 0.02, M.metalDark, 0, 0, 0.135, { cast: false });
      // Gauge
      world.addCylinder(g, 0.06, 0.06, 0.015, M.paperBlank, 0.04, 0.13, 0.148, { rotX: Math.PI / 2, seg: 16, cast: false });
      world.addTorus(g, 0.063, 0.01, M.brass, 0.04, 0.13, 0.155, { seg: 16, cast: false });
      // Switch lever
      const lever = new T.Group();
      lever.position.set(-0.08, -0.09, 0.15);
      lever.rotation.z = -0.65;
      g.add(lever);
      world.addBox(lever, 0.035, 0.13, 0.045, M.brassDark, 0, 0.05, 0.02);
      world.addSphere(lever, 0.03, M.metalRust, 0, 0.12, 0.025, { seg: 8, rings: 6 });
      world.props.fuseBoxLever = lever;
      // Conduit
      world.addCylinder(g, 0.024, 0.024, 1.25, M.metalRust, 0, 0.9, 0.02, { seg: 8, cast: false });
      world.addCylinder(g, 0.024, 0.024, 0.42, M.metalRust, 0, -0.62, 0.02, { seg: 8, cast: false });
      // Warning label
      world.addBox(g, 0.0, 0.0, 0.0, M.metal, 0, 0, 0);
      // Door
      const doorPivot = new T.Group();
      doorPivot.position.set(-0.2, 0, 0.16);
      g.add(doorPivot);
      world.addBox(doorPivot, 0.4, 0.56, 0.025, M.metalRust, 0.2, 0, 0);
      world.addBox(doorPivot, 0.3, 0.1, 0.012, M.paper, 0.2, 0.16, 0.018, { cast: false });
      world.addCylinder(doorPivot, 0.02, 0.02, 0.08, M.brass, 0.34, 0, 0.04, { seg: 8, cast: false });
      world.props.fuseBoxDoor = doorPivot;
      world.addCollider("house", 9.58, 10.05, 9.78, 10.55, { blocksSight: false, name: "fuse box" });
      P.fuseBox = V(9.86, 1.52, 10.3);
    })();

    // Hall pendants (powered)
    world.props.hallPendantA = B.makePendant(12, 5.0, 0.7, 0xffcb8f, 0.95, 9.0, { powered: true, style: "flicker", speed: 5.2, min: 0.58, max: 1.06, phase: 1.2 });
    world.props.hallPendantB = B.makePendant(12, 12.5, 0.64, 0xffc185, 0.85, 8.5, { powered: true, style: "flicker", speed: 4.1, min: 0.62, max: 1.04, phase: 4.6 });
    world.props.foyerPendant = B.makePendant(12, 18.4, 0.82, 0xffc58a, 0.65, 7.5, { powered: true, style: "flicker", speed: 3.6, min: 0.55, max: 1.0, phase: 2.2 });

    // Hall portraits
    world.addFramedPortrait("house", 9.615, 2.12, 8.75, Math.PI / 2, 0.68, 0.88, M.portraitC);
    world.addFramedPortrait("house", 14.385, 2.15, 11.85, -Math.PI / 2, 0.74, 0.96, M.portraitA);

    P.title = V(12, 1.65, 18.7);
    P.start = V(12, 0, 18.4);
    P.fuseBoxClosed = V(9.86, 1.52, 10.3);

    return world;
  }

  window.GameWorldHouseProps2 = { add: addHouseProps2 };
})();
