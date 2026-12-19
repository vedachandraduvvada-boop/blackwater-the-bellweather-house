/* ==========================================================================
   BLACKWATER — house furniture and dressing (west wing + bedroom)
   ========================================================================== */

(function () {
  "use strict";

  const T = THREE;

  const BOOK_COLORS = [0x3d2b22, 0x2a3038, 0x4b2726, 0x343c2d, 0x5a4a36, 0x2c2622, 0x4a4030, 0x653a30];

  function addHouseProps(world) {
    const P = world.positions;
    const V = function (x, y, z) { return new T.Vector3(x, y, z); };
    const M = world.mats;
    const house = world.groups.house;
    const rndBook = (function () { let s = 777; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
    const bookMats = BOOK_COLORS.map(function (c) { return new T.MeshStandardMaterial({ color: c, roughness: 0.9 }); });

    P.title = V(12, 1.65, 18.7);

    /* ------------------------------------------------------------------ */
    /* Shared builders                                                    */
    /* ------------------------------------------------------------------ */

    function addSign(parent, text, x, y, z, rotY, w, h) {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 96;
      const g = canvas.getContext("2d");
      g.fillStyle = "#191510";
      g.fillRect(0, 0, 256, 96);
      g.strokeStyle = "#6f5b3b";
      g.lineWidth = 4;
      g.strokeRect(6, 6, 244, 84);
      g.fillStyle = "#b49c6f";
      g.font = "bold 44px Georgia, serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, 128, 51);
      const tex = new T.CanvasTexture(canvas);
      tex.encoding = T.sRGBEncoding;
      const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      parent.add(mesh);
      return mesh;
    }

    function buildChair(x, z, rotY, mat) {
      const g = new T.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      house.add(g);
      const m = mat || M.woodDark;
      world.addBox(g, 0.46, 0.05, 0.46, m, 0, 0.46, 0);
      world.addBox(g, 0.46, 0.58, 0.05, m, 0, 0.76, -0.21, { rotX: -0.06 });
      [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(function (p) {
        world.addBox(g, 0.045, 0.45, 0.045, m, p[0], 0.225, p[1]);
      });
      return g;
    }

    function buildArmchair(x, z, rotY, mat) {
      const g = new T.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      house.add(g);
      const m = mat || M.fabricOchre;
      world.addBox(g, 0.95, 0.36, 0.9, m, 0, 0.28, 0);
      world.addBox(g, 0.95, 0.85, 0.2, m, 0, 0.78, -0.4, { rotX: -0.08 });
      world.addBox(g, 0.2, 0.58, 0.9, m, -0.48, 0.55, 0, {});
      world.addBox(g, 0.2, 0.58, 0.9, m, 0.48, 0.55, 0, {});
      world.addBox(g, 0.66, 0.15, 0.68, M.fabricGreen, 0, 0.53, 0.06);
      [[-0.38, -0.35], [0.38, -0.35], [-0.38, 0.35], [0.38, 0.35]].forEach(function (p) {
        world.addBox(g, 0.07, 0.12, 0.07, M.woodDark, p[0], 0.06, p[1]);
      });
      return g;
    }

    function buildBookshelf(x, z, rotY, width, height, depth) {
      const g = new T.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      house.add(g);
      const shelves = 4;
      world.addBox(g, width, height, 0.04, M.woodDark, 0, height / 2, -depth / 2 + 0.02);
      world.addBox(g, 0.09, height, depth, M.woodDark, -width / 2 + 0.045, height / 2, 0);
      world.addBox(g, 0.09, height, depth, M.woodDark, width / 2 - 0.045, height / 2, 0);
      world.addBox(g, width + 0.12, 0.1, depth + 0.06, M.woodDark, 0, height + 0.03, 0.02);
      world.addBox(g, width, 0.09, depth + 0.04, M.woodDark, 0, 0.06, 0.02);
      const shelfH = (height - 0.18) / shelves;
      for (let s = 0; s < shelves; s++) {
        const sy = 0.1 + s * shelfH;
        world.addBox(g, width - 0.1, 0.045, depth - 0.04, M.woodDark, 0, sy, 0);
        if (s === shelves - 1) break;
        // Row of books
        let bx = -width / 2 + 0.15;
        while (bx < width / 2 - 0.2) {
          const bw = 0.035 + rndBook() * 0.045;
          const bh = 0.2 + rndBook() * 0.17;
          const bd = depth - 0.14 - rndBook() * 0.08;
          const mat = bookMats[Math.floor(rndBook() * bookMats.length)];
          const lean = rndBook() < 0.1 ? (rndBook() - 0.5) * 0.25 : 0;
          world.addBox(g, bw, bh, bd, mat, bx + bw / 2, sy + 0.02 + bh / 2, 0.01, { rotZ: lean });
          bx += bw + 0.008 + (rndBook() < 0.12 ? 0.1 : 0);
        }
      }
      return g;
    }

    function buildMirror(x, y, z, rotY, w, h) {
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      house.add(g);
      const glass = new T.Mesh(new T.PlaneGeometry(w, h), M.mirror);
      glass.position.z = 0.03;
      g.add(glass);
      const fw = 0.085;
      world.addBox(g, w + fw * 2, fw, 0.075, M.woodDark, 0, h / 2 + fw / 2, 0.015);
      world.addBox(g, w + fw * 2, fw, 0.075, M.woodDark, 0, -h / 2 - fw / 2, 0.015);
      world.addBox(g, fw, h, 0.075, M.woodDark, -w / 2 - fw / 2, 0, 0.015);
      world.addBox(g, fw, h, 0.075, M.woodDark, w / 2 + fw / 2, 0, 0.015);
      world.addBox(g, w + 0.03, 0.018, 0.06, M.gold, 0, h / 2 + 0.009, 0.025, { cast: false });
      world.addBox(g, w + 0.03, 0.018, 0.06, M.gold, 0, -h / 2 - 0.009, 0.025, { cast: false });
      return g;
    }

    function makeFlame(parent, x, y, z, scale) {
      const s = scale || 1;
      const flame = world.addCone(parent, 0.012 * s, 0.055 * s, M.flame, x, y, z, { seg: 6, cast: false });
      const core = world.addCone(parent, 0.006 * s, 0.03 * s, M.flameCore, x, y - 0.004 * s, z + 0.004, { seg: 6, cast: false });
      return { flame: flame, core: core };
    }

    function makePendant(x, z, drop, color, intensity, distance, opts) {
      const o = opts || {};
      const g = new T.Group();
      g.position.set(x, 0, z);
      house.add(g);
      const topY = 3.19;
      const shadeY = topY - drop;
      world.addCylinder(g, 0.012, 0.012, drop - 0.1, M.metalDark, 0, topY - (drop - 0.1) / 2, 0, { seg: 6 });
      const shadeMat = M.metalRust.clone();
      shadeMat.side = T.DoubleSide;
      world.addCone(g, 0.3, 0.22, shadeMat, 0, shadeY, 0, { seg: 18 });
      world.addCylinder(g, 0.035, 0.035, 0.06, M.brassDark, 0, shadeY + 0.13, 0, { seg: 10 });
      const bulbMat = world.makeBulbMaterial(o.powered !== false, o.bulbColor);
      const bulb = world.addSphere(g, 0.065, bulbMat, 0, shadeY - 0.13, 0, { seg: 12, rings: 8, cast: false });
      const entry = world.addPointLight(color, intensity, distance, x, shadeY - 0.2, z, opts);
      return { group: g, bulb: bulb, bulbMat: bulbMat, entry: entry };
    }

    function makeWallCandle(x, y, z, rotY, opts) {
      const o = opts || {};
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      house.add(g);
      world.addBox(g, 0.11, 0.025, 0.2, M.metalDark, 0, 0, 0.08);
      world.addBox(g, 0.035, 0.16, 0.035, M.metalDark, 0, -0.08, 0.02);
      world.addCylinder(g, 0.1, 0.11, 0.025, M.brassDark, 0, 0.025, 0.17, { seg: 14 });
      world.addCylinder(g, 0.032, 0.036, 0.26, M.wax, 0, 0.17, 0.17, { seg: 10 });
      const fl = makeFlame(g, 0, 0.34, 0.17, 1.1);
      const lx = x + Math.sin(rotY) * 0.2;
      const lz = z + Math.cos(rotY) * 0.2;
      const entry = world.addPointLight(o.color || 0xffb05c, o.intensity || 0.75, o.distance || 6.5, lx, y + 0.36, lz, {
        style: "fire",
        speed: o.speed || 11,
        min: o.min || 0.62,
        max: o.max || 1.18,
        phase: o.phase
      });
      return { group: g, flame: fl, entry: entry };
    }

    function makeTableLamp(x, y, z, color, intensity, distance, powered, opts) {
      const o = opts || {};
      const g = new T.Group();
      g.position.set(x, y, z);
      house.add(g);
      world.addCylinder(g, 0.075, 0.09, 0.03, M.brassDark, 0, 0.015, 0, { seg: 12 });
      world.addCylinder(g, 0.022, 0.032, 0.26, M.brassDark, 0, 0.16, 0, { seg: 10 });
      const shadeMat = M.fabricCream.clone();
      shadeMat.side = T.DoubleSide;
      shadeMat.color.set(o.shadeColor || 0x9c8a6a);
      shadeMat.emissive = new T.Color(color);
      shadeMat.emissiveIntensity = powered ? 0 : 0.25;
      const shade = world.addCylinder(g, 0.11, 0.19, 0.22, shadeMat, 0, 0.4, 0, { seg: 16, open: true, cast: false });
      const bulbMat = world.makeBulbMaterial(powered, o.bulbColor);
      const bulb = world.addSphere(g, 0.045, bulbMat, 0, 0.36, 0, { seg: 10, rings: 8, cast: false });
      const entry = world.addPointLight(color, intensity, distance, x, y + 0.42, z, Object.assign({ powered: !!powered }, o));
      return { group: g, shadeMat: shadeMat, entry: entry };
    }

    world.builders = { addSign: addSign, buildChair: buildChair, buildArmchair: buildArmchair, buildBookshelf: buildBookshelf, buildMirror: buildMirror, makeFlame: makeFlame, makePendant: makePendant, makeWallCandle: makeWallCandle, makeTableLamp: makeTableLamp, bookMats: bookMats };

    /* ================================================================== */
    /* KITCHEN                                                            */
    /* ================================================================== */

    // Base cabinets
    world.addBox(house, 7.2, 0.88, 0.6, M.woodMid, 3.9, 0.44, 0.42);
    world.addBox(house, 7.3, 0.06, 0.7, M.marble, 3.9, 0.915, 0.43);
    world.addBox(house, 0.08, 0.14, 0.62, M.woodDark, 0.31, 0.07, 0.43, { cast: false });
    world.addBox(house, 0.08, 0.14, 0.62, M.woodDark, 7.49, 0.07, 0.43, { cast: false });
    [0.85, 3.15, 4.25, 5.0, 6.45, 7.3].forEach(function (cx) {
      world.addBox(house, 0.86, 0.58, 0.035, M.woodDark, cx, 0.45, 0.735, { cast: false });
      world.addBox(house, 0.62, 0.04, 0.035, M.woodMid, cx, 0.45, 0.76, { cast: false });
      world.addSphere(house, 0.035, M.brass, cx + 0.34, 0.55, 0.77, { seg: 10, rings: 6, cast: false });
    });

    // Backsplash
    (function () {
      const mat = world.cloneSurface(M.tileKitchenBase, 6, 1);
      const plane = new T.Mesh(new T.PlaneGeometry(7.1, 0.92), mat);
      plane.position.set(3.9, 1.43, 0.1);
      plane.receiveShadow = true;
      house.add(plane);
    })();

    // Sink
    world.addBox(house, 0.84, 0.035, 0.44, M.metalDark, 3.6, 0.955, 0.43);
    world.addBox(house, 0.72, 0.02, 0.34, M.black, 3.6, 0.975, 0.43, { cast: false });
    world.addCylinder(house, 0.022, 0.028, 0.26, M.brass, 3.6, 1.08, 0.21, { seg: 10 });
    world.addCylinder(house, 0.018, 0.018, 0.22, M.brass, 3.6, 1.2, 0.31, { rotX: Math.PI / 2, seg: 10 });
    world.addCylinder(house, 0.034, 0.034, 0.07, M.brass, 3.82, 1.0, 0.21, { seg: 10 });
    world.addCylinder(house, 0.034, 0.034, 0.07, M.brass, 3.38, 1.0, 0.21, { seg: 10 });

    // Stove
    world.addBox(house, 0.86, 0.03, 0.58, M.metalDark, 5.75, 0.955, 0.42);
    [[5.52, 0.31], [5.98, 0.31], [5.52, 0.53], [5.98, 0.53]].forEach(function (b) {
      world.addCylinder(house, 0.1, 0.1, 0.012, M.black, b[0], 0.978, b[1], { seg: 14, cast: false });
      world.addTorus(house, 0.065, 0.008, M.metalRust, b[0], 0.99, b[1], { rotX: Math.PI / 2, seg: 14, cast: false });
    });
    world.addBox(house, 0.84, 0.62, 0.035, M.metalDark, 5.75, 0.46, 0.735, { cast: false });
    world.addBox(house, 0.64, 0.04, 0.04, M.brass, 5.75, 0.7, 0.77, { cast: false });
    world.addBox(house, 0.84, 0.06, 0.035, M.metal, 5.75, 0.14, 0.735, { cast: false });

    // Upper cabinets
    [[1.45, 2.1], [6.05, 2.2]].forEach(function (c) {
      world.addBox(house, c[1], 0.8, 0.36, M.woodMid, c[0], 2.04, 0.27);
      world.addBox(house, c[1] / 2 - 0.06, 0.68, 0.03, M.woodDark, c[0] - c[1] / 4 + 0.02, 2.04, 0.46, { cast: false });
      world.addBox(house, c[1] / 2 - 0.06, 0.68, 0.03, M.woodDark, c[0] + c[1] / 4 - 0.02, 2.04, 0.46, { cast: false });
      world.addSphere(house, 0.03, M.brass, c[0] - 0.06, 2.01, 0.49, { seg: 8, rings: 6, cast: false });
      world.addSphere(house, 0.03, M.brass, c[0] + 0.06, 2.01, 0.49, { seg: 8, rings: 6, cast: false });
    });

    // Fridge
    (function () {
      const fridgeMat = M.metal.clone();
      fridgeMat.color.set(0x4c514f);
      fridgeMat.roughness = 0.5;
      world.addBox(house, 1.12, 1.98, 0.72, fridgeMat, 8.52, 0.99, 0.52);
      world.addBox(house, 1.04, 0.025, 0.02, M.metalDark, 8.52, 1.28, 0.89, { cast: false });
      world.addCylinder(house, 0.025, 0.025, 0.5, M.brassDark, 8.2, 1.62, 0.91, { seg: 8, cast: false });
      world.addCylinder(house, 0.025, 0.025, 0.4, M.brassDark, 8.2, 0.98, 0.91, { seg: 8, cast: false });
      world.addBox(house, 0.16, 0.1, 0.015, M.paperBlank, 8.8, 1.7, 0.89, { rotZ: 0.08, cast: false });
      world.addCollider("house", 7.9, 0.08, 9.15, 0.93, { name: "fridge" });
    })();

    // Drawer that holds the brass key
    (function () {
      const g = new T.Group();
      g.position.set(2.0, 0.73, 0.72);
      house.add(g);
      world.addBox(g, 0.64, 0.24, 0.045, M.woodMid, 0, 0, 0.03);
      world.addBox(g, 0.52, 0.16, 0.5, M.woodDark, 0, -0.01, -0.22);
      world.addCylinder(g, 0.032, 0.032, 0.14, M.brass, 0, 0.01, 0.075, { rotZ: Math.PI / 2, seg: 10, cast: false });
      world.addBox(g, 0.12, 0.012, 0.03, M.brass, 0, 0.01, 0.06, { cast: false });
      world.addCollider("house", 0.3, 0.08, 7.55, 0.82, { blocksSight: false, name: "kitchen counter" });
      world.props.kitchenDrawer = { group: g, closedZ: 0.72, openZ: 1.0 };
      P.kitchenDrawer = V(2.0, 0.86, 1.08);
    })();

    // Counter clutter
    world.addBox(house, 0.5, 0.025, 0.34, M.woodDark, 6.35, 0.955, 0.45, { rotY: 0.08, cast: false });
    world.addCylinder(house, 0.11, 0.13, 0.2, M.metalRust, 0.9, 1.05, 0.4, { seg: 14 });
    world.addCylinder(house, 0.1, 0.1, 0.12, M.metal, 4.6, 1.01, 0.5, { seg: 14 });
    [1.15, 4.45, 4.72].forEach(function (jx, i) {
      world.addCylinder(house, 0.055, 0.06, 0.18 + i * 0.03, M.ceramic, jx, 1.035 + i * 0.015, 0.2 + i * 0.08, { seg: 10 });
      world.addCylinder(house, 0.065, 0.065, 0.025, M.woodDark, jx, 1.13 + i * 0.015, 0.2 + i * 0.08, { seg: 10 });
    });

    // Kitchen table and chairs
    (function () {
      world.addBox(house, 2.6, 0.08, 1.0, M.woodDark, 3.9, 0.79, 8.5);
      [[2.75, 8.12], [5.05, 8.12], [2.75, 8.88], [5.05, 8.88]].forEach(function (l) {
        world.addBox(house, 0.1, 0.75, 0.1, M.woodDark, l[0], 0.375, l[1]);
      });
      world.addCollider("house", 2.5, 7.9, 5.3, 9.1, { blocksSight: false, name: "kitchen table" });
      buildChair(3.0, 7.36, 0, M.woodDark);
      buildChair(4.85, 9.64, Math.PI, M.woodDark);
      // Bowl
      world.addCylinder(house, 0.2, 0.13, 0.11, M.ceramic, 3.9, 0.885, 8.5, { seg: 16 });
      world.addSphere(house, 0.075, M.fabricRed, 3.82, 0.95, 8.48, { seg: 10, rings: 8 });
      world.addSphere(house, 0.07, M.fabricGreen, 3.99, 0.95, 8.55, { seg: 10, rings: 8 });
      world.addSphere(house, 0.065, M.fabricOchre, 3.92, 0.95, 8.38, { seg: 10, rings: 8 });
    })();

    // Pendant light
    world.props.kitchenPendant = makePendant(3.9, 8.5, 0.86, 0xffc27d, 1.0, 8.5, { powered: true, style: "flicker", speed: 6.5, min: 0.5, max: 1.06, phase: 2.1 });

    // Positions
    P.noteKitchen = V(6.25, 0.975, 0.48);
    P.firstaidKitchen = V(7.05, 0.975, 0.52);

    /* ================================================================== */
    /* LIVING ROOM                                                        */
    /* ================================================================== */

    world.addRug("house", 4.4, 15.8, 6.0, 5.0, M.rugRed, 0.013);

    // Fireplace
    (function () {
      world.addBox(house, 0.86, 0.12, 2.7, M.stoneDark, 0.43, 0.06, 15.5);
      world.addBox(house, 0.5, 1.32, 0.5, M.stoneDark, 0.34, 0.72, 14.5);
      world.addBox(house, 0.5, 1.32, 0.5, M.stoneDark, 0.34, 0.72, 16.5);
      world.addBox(house, 0.55, 0.28, 2.5, M.stoneDark, 0.36, 1.36, 15.5);
      world.addBox(house, 0.78, 0.1, 2.85, M.woodDark, 0.48, 1.55, 15.5);
      world.addBox(house, 0.16, 1.1, 1.55, M.black, 0.2, 0.67, 15.5, { cast: false });
      // Logs
      world.addCylinder(house, 0.085, 0.085, 1.2, M.woodDark, 0.42, 0.2, 15.5, { rotX: Math.PI / 2, seg: 8 });
      world.addCylinder(house, 0.07, 0.07, 1.1, M.woodDark, 0.55, 0.29, 15.42, { rotX: Math.PI / 2, seg: 8 });
      world.addCylinder(house, 0.075, 0.075, 1.0, M.woodDark, 0.47, 0.3, 15.62, { rotX: Math.PI / 2, seg: 8 });
      // Embers
      world.addBox(house, 0.6, 0.03, 0.9, M.ember, 0.46, 0.13, 15.5, { cast: false });
      // Flames
      const flames = [];
      const f1 = world.addCone(house, 0.16, 0.55, M.flame, 0.47, 0.55, 15.32, { seg: 7, cast: false });
      const f2 = world.addCone(house, 0.2, 0.72, M.flame, 0.5, 0.64, 15.54, { seg: 7, cast: false });
      const f3 = world.addCone(house, 0.15, 0.5, M.flame, 0.46, 0.52, 15.72, { seg: 7, cast: false });
      flames.push(f1, f2, f3);
      const core = world.addCone(house, 0.09, 0.38, M.flameCore, 0.5, 0.48, 15.52, { seg: 6, cast: false });
      flames.push(core);
      const entry = world.addPointLight(0xff8a3d, 1.7, 8.5, 0.95, 0.85, 15.5, { style: "fire", speed: 11, min: 0.68, max: 1.25, phase: 0.7 });
      world.props.fire = { flames: flames, entry: entry };
      world.addCollider("house", 0.04, 14.1, 0.95, 16.9, { blocksSight: false, name: "fireplace" });
    })();

    world.addFramedPortrait("house", 0.12, 2.36, 15.5, Math.PI / 2, 1.05, 1.35, M.portraitA);
    P.handgun = V(0.62, 1.615, 15.0);

    // Sofa facing the fire
    (function () {
      const g = new T.Group();
      g.position.set(5.4, 0, 15.6);
      g.rotation.y = -Math.PI / 2;
      house.add(g);
      world.addBox(g, 2.7, 0.36, 1.0, M.fabricGreen, 0, 0.28, 0);
      world.addBox(g, 2.7, 0.95, 0.22, M.fabricGreen, 0, 0.82, -0.42, { rotX: -0.06 });
      world.addBox(g, 0.22, 0.68, 1.0, M.fabricGreen, -1.25, 0.56, 0);
      world.addBox(g, 0.22, 0.68, 1.0, M.fabricGreen, 1.25, 0.56, 0);
      world.addBox(g, 1.12, 0.17, 0.82, M.fabricGreen, -0.58, 0.54, 0.06);
      world.addBox(g, 1.12, 0.17, 0.82, M.fabricGreen, 0.58, 0.54, 0.06);
      world.addBox(g, 1.1, 0.62, 0.15, M.fabricGreen, -0.58, 0.86, -0.27, { rotX: -0.12 });
      world.addBox(g, 1.1, 0.62, 0.15, M.fabricGreen, 0.58, 0.86, -0.27, { rotX: -0.12 });
      world.addBox(g, 0.42, 0.42, 0.14, M.fabricOchre, -0.75, 0.77, 0.02, { rotZ: 0.2, rotX: -0.15 });
      [[-1.15, -0.38], [1.15, -0.38], [-1.15, 0.4], [1.15, 0.4]].forEach(function (p) {
        world.addCylinder(g, 0.045, 0.035, 0.1, M.woodDark, p[0], 0.05, p[1], { seg: 8 });
      });
      world.addCollider("house", 4.75, 14.2, 6.0, 17.0, { blocksSight: false, name: "sofa" });
    })();

    // Coffee table
    (function () {
      world.addBox(house, 1.2, 0.07, 0.68, M.woodDark, 3.55, 0.47, 15.6);
      [[3.0, 15.32], [4.1, 15.32], [3.0, 15.88], [4.1, 15.88]].forEach(function (l) {
        world.addBox(house, 0.07, 0.44, 0.07, M.woodDark, l[0], 0.22, l[1]);
      });
      world.addBox(house, 0.32, 0.045, 0.24, bookMats[2], 3.35, 0.53, 15.55, { rotY: 0.18 });
      world.addBox(house, 0.3, 0.035, 0.22, bookMats[3], 3.4, 0.565, 15.58, { rotY: -0.08 });
      world.addCylinder(house, 0.035, 0.045, 0.1, M.ceramic, 3.9, 0.56, 15.62, { seg: 10 });
      world.addCollider("house", 2.9, 15.22, 4.2, 15.98, { blocksSight: false, name: "coffee table" });
    })();

    buildArmchair(3.45, 18.45, -1.0, M.fabricOchre);
    world.addCollider("house", 2.85, 17.9, 4.05, 19.0, { blocksSight: false, name: "armchair" });

    // Bookshelf
    buildBookshelf(6.2, 11.27, 0, 2.7, 2.45, 0.38);
    world.addCollider("house", 4.75, 11.05, 7.65, 11.55, { name: "living bookshelf" });

    // Upright piano along the south wall
    (function () {
      const g = new T.Group();
      g.position.set(7.15, 0, 19.55);
      g.rotation.y = Math.PI;
      house.add(g);
      world.addBox(g, 1.65, 1.35, 0.6, M.woodDark, 0, 0.83, 0);
      world.addBox(g, 1.65, 0.1, 0.32, M.woodDark, 0, 0.72, 0.42);
      world.addBox(g, 1.5, 0.03, 0.2, M.porcelain, 0, 0.78, 0.42, { cast: false });
      for (let i = 0; i < 9; i++) {
        world.addBox(g, 0.085, 0.035, 0.13, M.black, -0.62 + i * 0.155, 0.81, 0.37, { cast: false });
      }
      world.addBox(g, 1.56, 0.36, 0.02, M.paperBlank, 0, 1.28, 0.31, { cast: false });
      world.addBox(g, 0.1, 0.1, 0.32, M.woodDark, -0.74, 0.08, 0.42);
      world.addBox(g, 0.1, 0.1, 0.32, M.woodDark, 0.74, 0.08, 0.42);
      // Bench
      world.addBox(g, 0.95, 0.08, 0.38, M.woodDark, 0, 0.48, 0.95);
      world.addBox(g, 0.08, 0.46, 0.34, M.woodDark, -0.38, 0.23, 0.95);
      world.addBox(g, 0.08, 0.46, 0.34, M.woodDark, 0.38, 0.23, 0.95);
      world.addCollider("house", 6.25, 19.05, 8.05, 19.95, { blocksSight: false, name: "piano" });
    })();

    /* ================================================================== */
    /* BEDROOM                                                            */
    /* ================================================================== */

    world.addRug("house", 20.1, 4.75, 4.4, 3.1, M.rugBedroom, 0.014);

    // Bed
    (function () {
      world.addBox(house, 3.4, 0.28, 2.3, M.woodDark, 20.0, 0.24, 1.92);
      world.addBox(house, 3.5, 1.25, 0.14, M.woodDark, 20.0, 0.72, 0.72);
      world.addBox(house, 3.5, 0.12, 0.16, M.woodMid, 20.0, 1.38, 0.72);
      world.addBox(house, 3.38, 0.5, 0.1, M.woodDark, 20.0, 0.42, 3.1);
      world.addBox(house, 3.18, 0.32, 2.1, M.fabricCream, 20.0, 0.56, 1.95);
      world.addBox(house, 2.45, 0.08, 1.45, M.fabricBlue, 20.28, 0.77, 2.38, { rotX: 0.0 });
      world.addBox(house, 2.45, 0.04, 0.28, M.fabricCream, 20.28, 0.82, 3.12, { rotZ: 0.0 });
      world.addBox(house, 1.05, 0.17, 0.52, M.fabricCream, 19.42, 0.81, 1.12, { rotX: -0.1 });
      world.addBox(house, 1.05, 0.17, 0.52, M.fabricCream, 20.58, 0.81, 1.12, { rotX: -0.1 });
      world.addCollider("house", 18.2, 0.55, 21.8, 3.25, { blocksSight: false, name: "bed" });
    })();

    // West nightstand + lamp
    (function () {
      world.addBox(house, 0.7, 0.6, 0.55, M.woodDark, 17.25, 0.3, 1.15);
      world.addBox(house, 0.78, 0.05, 0.63, M.woodMid, 17.25, 0.62, 1.15);
      world.addBox(house, 0.5, 0.16, 0.03, M.woodMid, 17.25, 0.4, 1.44, { cast: false });
      world.addSphere(house, 0.03, M.brass, 17.25, 0.4, 1.47, { seg: 8, rings: 6, cast: false });
      world.addCollider("house", 16.85, 0.82, 17.65, 1.48, { blocksSight: false, name: "nightstand west" });
      world.props.tableLamp = makeTableLamp(17.25, 0.66, 1.12, 0xffb56b, 1.05, 7.0, true, { style: "flicker", speed: 4.2, min: 0.82, max: 1.04, phase: 4.2 });
      P.ammoBedroom = V(17.25, 0.67, 1.52);
    })();

    // East nightstand with drawer (fuse)
    (function () {
      world.addBox(house, 0.7, 0.6, 0.55, M.woodDark, 22.75, 0.3, 1.15);
      world.addBox(house, 0.78, 0.05, 0.63, M.woodMid, 22.75, 0.62, 1.15);
      const g = new T.Group();
      g.position.set(22.75, 0.42, 1.43);
      house.add(g);
      world.addBox(g, 0.56, 0.19, 0.045, M.woodMid, 0, 0, 0.02);
      world.addBox(g, 0.46, 0.12, 0.42, M.woodDark, 0, 0, -0.2);
      world.addSphere(g, 0.032, M.brass, 0, 0, 0.06, { seg: 10, rings: 6, cast: false });
      world.props.nightstandDrawer = { group: g, closedZ: 1.43, openZ: 1.72 };
      world.addCollider("house", 22.35, 0.82, 23.15, 1.48, { blocksSight: false, name: "nightstand east" });
      P.nightstand = V(22.75, 0.82, 1.76);
    })();

    // Wardrobe
    (function () {
      world.addBox(house, 0.66, 2.35, 2.55, M.woodDark, 23.48, 1.175, 4.95);
      world.addBox(house, 0.05, 2.1, 1.16, M.woodMid, 23.13, 1.22, 4.31, { cast: false });
      world.addBox(house, 0.05, 2.1, 1.16, M.woodMid, 23.13, 1.22, 5.59, { cast: false });
      world.addBox(house, 0.06, 2.25, 0.09, M.woodDark, 23.12, 1.18, 4.95, { cast: false });
      world.addSphere(house, 0.038, M.brass, 23.08, 1.2, 4.86, { seg: 8, rings: 6, cast: false });
      world.addSphere(house, 0.038, M.brass, 23.08, 1.2, 5.04, { seg: 8, rings: 6, cast: false });
      world.addBox(house, 0.74, 0.12, 2.7, M.woodDark, 23.46, 2.41, 4.95);
      world.addCollider("house", 23.05, 3.6, 23.95, 6.25, { name: "wardrobe" });
    })();

    // Dresser + mirror
    (function () {
      world.addBox(house, 1.55, 0.92, 0.48, M.woodMid, 16.75, 0.46, 6.66);
      world.addBox(house, 1.65, 0.06, 0.56, M.woodDark, 16.75, 0.95, 6.66);
      for (let i = 0; i < 3; i++) {
        world.addBox(house, 1.36, 0.2, 0.03, M.woodDark, 16.75, 0.24 + i * 0.26, 6.41, { cast: false });
        world.addSphere(house, 0.03, M.brass, 16.75, 0.24 + i * 0.26, 6.38, { seg: 8, rings: 6, cast: false });
      }
      world.addCollider("house", 15.92, 6.38, 17.58, 6.95, { blocksSight: false, name: "dresser" });
      buildMirror(16.75, 1.92, 6.9, Math.PI, 0.95, 1.15);
      // A small porcelain doll sits on the dresser
      const doll = new T.Group();
      doll.position.set(17.25, 0.98, 6.6);
      doll.rotation.y = -0.4;
      house.add(doll);
      world.addCone(doll, 0.095, 0.22, M.fabricRed, 0, 0.11, 0, { seg: 10 });
      world.addSphere(doll, 0.075, M.porcelain, 0, 0.27, 0, { seg: 12, rings: 10, scaleY: 1.12 });
      world.addSphere(doll, 0.018, M.black, -0.028, 0.285, 0.065, { seg: 6, rings: 5, cast: false });
      world.addSphere(doll, 0.018, M.black, 0.028, 0.285, 0.065, { seg: 6, rings: 5, cast: false });
      world.addCone(doll, 0.085, 0.16, M.woodDark, 0, 0.37, -0.01, { seg: 10 });
      // Music box / trinket
      world.addBox(house, 0.28, 0.12, 0.2, M.woodDark, 16.2, 1.04, 6.62, { rotY: 0.15 });
    })();

    // Old rocking chair in the corner
    buildChair(15.45, 1.15, 0.85, M.woodDark);

    return world;
  }

  window.GameWorldHouseProps = { add: addHouseProps };
})();
