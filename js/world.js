/* ==========================================================================
   BLACKWATER — world construction: architecture, doors, windows, items
   ========================================================================== */

(function () {
  "use strict";

  const T = THREE;

  function buildWorld(scene) {
    const gen = GameTextures.create();
    const M = gen.mat;
    const TX = gen.tex;

    const root = new T.Group();
    root.name = "world";
    scene.add(root);
    const house = new T.Group();
    house.name = "house";
    const basement = new T.Group();
    basement.name = "basement";
    root.add(house);
    root.add(basement);

    const world = {
      scene: scene,
      root: root,
      groups: { house: house, basement: basement },
      mats: M,
      tex: TX,
      colliders: { house: [], basement: [] },
      sightBlockers: { house: [], basement: [] },
      wallMeshes: [],
      windows: [],
      flickers: [],
      poweredLights: [],
      poweredBulbs: [],
      glows: [],
      dust: [],
      doors: {},
      props: {},
      positions: {},
      createItem: null,
      addGlow: null
    };

    scene.background = new T.Color(0x030405);
    scene.fog = new T.FogExp2(0x05070a, 0.032);

    // Global mood lighting
    world.ambient = new T.HemisphereLight(0x2c3a43, 0x0a0705, 0.34);
    scene.add(world.ambient);
    world.moon = new T.DirectionalLight(0x6f8ba6, 0.16);
    world.moon.position.set(-8, 12, -6);
    scene.add(world.moon);
    world.lightning = new T.DirectionalLight(0xa9c4dc, 0);
    world.lightning.position.set(14, 12, -16);
    scene.add(world.lightning);
    world.lightningTarget = new T.Object3D();
    world.lightningTarget.position.set(12, 1, 12);
    scene.add(world.lightningTarget);
    world.lightning.target = world.lightningTarget;

    /* ------------------------------------------------------------------ */
    /* Construction helpers                                               */
    /* ------------------------------------------------------------------ */

    world.addBox = function (parent, w, h, d, mat, x, y, z, opts) {
      const o = opts || {};
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      if (o.rotY) mesh.rotation.y = o.rotY;
      if (o.rotX) mesh.rotation.x = o.rotX;
      if (o.rotZ) mesh.rotation.z = o.rotZ;
      mesh.castShadow = o.cast !== false;
      mesh.receiveShadow = o.receive !== false;
      if (o.name) mesh.name = o.name;
      parent.add(mesh);
      return mesh;
    };

    world.addCylinder = function (parent, rt, rb, h, mat, x, y, z, opts) {
      const o = opts || {};
      const seg = o.seg || 12;
      const mesh = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg, 1, !!o.open), mat);
      mesh.position.set(x, y, z);
      if (o.rotX) mesh.rotation.x = o.rotX;
      if (o.rotY) mesh.rotation.y = o.rotY;
      if (o.rotZ) mesh.rotation.z = o.rotZ;
      mesh.castShadow = o.cast !== false;
      mesh.receiveShadow = o.receive !== false;
      parent.add(mesh);
      return mesh;
    };

    world.addSphere = function (parent, r, mat, x, y, z, opts) {
      const o = opts || {};
      const mesh = new T.Mesh(new T.SphereGeometry(r, o.seg || 14, o.rings || 10), mat);
      mesh.position.set(x, y, z);
      if (o.scaleX !== undefined || o.scaleY !== undefined || o.scaleZ !== undefined) {
        mesh.scale.set(o.scaleX === undefined ? 1 : o.scaleX, o.scaleY === undefined ? 1 : o.scaleY, o.scaleZ === undefined ? 1 : o.scaleZ);
      }
      mesh.castShadow = o.cast !== false;
      mesh.receiveShadow = o.receive !== false;
      parent.add(mesh);
      return mesh;
    };

    world.addTorus = function (parent, r, tube, mat, x, y, z, opts) {
      const o = opts || {};
      const mesh = new T.Mesh(new T.TorusGeometry(r, tube, 8, o.seg || 18, o.arc || Math.PI * 2), mat);
      mesh.position.set(x, y, z);
      if (o.rotX) mesh.rotation.x = o.rotX;
      if (o.rotY) mesh.rotation.y = o.rotY;
      if (o.rotZ) mesh.rotation.z = o.rotZ;
      mesh.castShadow = o.cast !== false;
      mesh.receiveShadow = o.receive !== false;
      parent.add(mesh);
      return mesh;
    };

    world.addCone = function (parent, r, h, mat, x, y, z, opts) {
      const o = opts || {};
      const mesh = new T.Mesh(new T.ConeGeometry(r, h, o.seg || 10), mat);
      mesh.position.set(x, y, z);
      if (o.rotX) mesh.rotation.x = o.rotX;
      if (o.rotY) mesh.rotation.y = o.rotY;
      if (o.rotZ) mesh.rotation.z = o.rotZ;
      mesh.castShadow = o.cast !== false;
      mesh.receiveShadow = o.receive !== false;
      parent.add(mesh);
      return mesh;
    };

    world.addCollider = function (level, minX, minZ, maxX, maxZ, opts) {
      const o = opts || {};
      const c = {
        minX: minX, minZ: minZ, maxX: maxX, maxZ: maxZ,
        blocksSight: o.blocksSight !== false,
        enabled: true,
        name: o.name || ""
      };
      world.colliders[level].push(c);
      if (c.blocksSight) world.sightBlockers[level].push(c);
      return c;
    };

    world.cloneSurface = function (base, rx, ry, adjust) {
      const m = base.clone();
      if (base.map) {
        m.map = base.map.clone();
        m.map.needsUpdate = true;
        m.map.wrapS = m.map.wrapT = T.RepeatWrapping;
        m.map.repeat.set(rx || 1, ry || 1);
        m.map.anisotropy = 4;
      }
      if (adjust) adjust(m);
      return m;
    };

    world.addFloor = function (level, x1, z1, x2, z2, baseMat, rx, ry, y) {
      const mat = world.cloneSurface(baseMat, rx, ry);
      const geo = new T.PlaneGeometry(x2 - x1, z2 - z1);
      const mesh = new T.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((x1 + x2) / 2, y === undefined ? 0 : y, (z1 + z2) / 2);
      mesh.receiveShadow = true;
      world.groups[level].add(mesh);
      return mesh;
    };

    world.addCeiling = function (level, x1, z1, x2, z2, baseMat, rx, ry, y) {
      const mat = world.cloneSurface(baseMat, rx, ry);
      const geo = new T.PlaneGeometry(x2 - x1, z2 - z1);
      const mesh = new T.Mesh(geo, mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      mesh.receiveShadow = true;
      world.groups[level].add(mesh);
      return mesh;
    };

    world.addWall = function (level, x1, z1, x2, z2, opts) {
      const o = opts || {};
      const height = o.height || 3.2;
      const baseY = o.baseY || 0;
      const thick = o.thick || 0.18;
      const horizontal = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
      const len = horizontal ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const parent = world.groups[level];

      const baseMat = o.baseMat || M.wallpaperBase;
      const mat = world.cloneSurface(baseMat, Math.max(1, len / 2.7), Math.max(1, height / 2.7));
      const w = horizontal ? len + thick : thick;
      const d = horizontal ? thick : len + thick;
      const mesh = world.addBox(parent, w, height, d, mat, cx, baseY + height / 2, cz, { name: o.name });
      world.wallMeshes.push(mesh);

      if (o.trim !== false) {
        // Wainscot, baseboard, crown — thick enough to sit proud of the wall.
        const trimLen = len + thick + 0.06;
        const tw = horizontal ? trimLen : thick + 0.06;
        const td = horizontal ? thick + 0.06 : trimLen;
        world.addBox(parent, horizontal ? trimLen : thick + 0.07, 0.95, horizontal ? thick + 0.07 : trimLen, M.trim, cx, baseY + 0.575, cz, { cast: false });
        world.addBox(parent, tw + 0.02, 0.17, td + 0.02, M.woodDark, cx, baseY + 0.085, cz, { cast: false });
        world.addBox(parent, horizontal ? trimLen : thick + 0.09, 0.11, horizontal ? thick + 0.09 : trimLen, M.woodDark, cx, baseY + height - 0.085, cz, { cast: false });
      }

      if (o.collider !== false) {
        const hx = thick / 2;
        const minX = horizontal ? Math.min(x1, x2) - hx : cx - hx;
        const maxX = horizontal ? Math.max(x1, x2) + hx : cx + hx;
        const minZ = horizontal ? cz - hx : Math.min(z1, z2) - hx;
        const maxZ = horizontal ? cz + hx : Math.max(z1, z2) + hx;
        world.addCollider(level, minX, minZ, maxX, maxZ, { name: o.name || "wall" });
      }
      return mesh;
    };

    world.addHeader = function (level, x1, z1, x2, z2, yBottom, yTop, opts) {
      const o = opts || {};
      const horizontal = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
      const len = horizontal ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
      const cx = (x1 + x2) / 2;
      const cz = (z1 + z2) / 2;
      const baseMat = o.baseMat || M.wallpaperBase;
      const mat = world.cloneSurface(baseMat, Math.max(1, len / 2.7), Math.max(0.5, (yTop - yBottom) / 2.7));
      const w = horizontal ? len + 0.18 : 0.18;
      const d = horizontal ? 0.18 : len + 0.18;
      const mesh = world.addBox(world.groups[level], w, yTop - yBottom, d, mat, cx, (yBottom + yTop) / 2, cz);
      world.wallMeshes.push(mesh);
      return mesh;
    };

    world.cloneWallMaterial = function (len, height, baseMat) {
      return world.cloneSurface(baseMat || M.wallpaperBase, Math.max(1, len / 2.7), Math.max(1, height / 2.7));
    };

    /* ------------------------------------------------------------------ */
    /* Doors                                                              */
    /* ------------------------------------------------------------------ */

    world.addDoor = function (opts) {
      const o = opts || {};
      const level = o.level || "house";
      const parent = world.groups[level];
      const width = o.width || 1.6;
      const height = o.height || 2.2;
      const baseY = o.baseY || 0;
      const rotY = o.rotY || 0;
      const hinge = o.hinge || -1;
      const x = o.x;
      const z = o.z;
      const name = o.name || "door";
      const vertical = Math.abs(Math.sin(rotY)) > 0.5;

      const group = new T.Group();
      group.position.set(x, baseY, z);
      group.rotation.y = rotY;
      parent.add(group);

      // Header above the opening, closing the gap to the ceiling
      if (o.header !== false) {
        const hh = 3.2 - height;
        if (hh > 0.01) {
          const headerMat = world.cloneWallMaterial(width + 0.4, hh, o.headerBase || (level === "basement" ? M.stoneBase : M.wallpaperBase));
          const header = world.addBox(group, width + 0.4, hh, 0.18, headerMat, 0, height + hh / 2, 0);
          world.wallMeshes.push(header);
          world.addBox(group, width + 0.48, 0.1, 0.24, M.trim, 0, 3.08, 0, { cast: false });
          world.addBox(group, width + 0.48, 0.17, 0.24, M.woodDark, 0, 0.085, 0, { cast: false });
        }
      }

      // Frame and casing
      const frameMat = o.frameMat || M.woodDark;
      world.addBox(group, 0.14, height + 0.16, 0.27, frameMat, -width / 2 - 0.07, (height + 0.16) / 2, 0);
      world.addBox(group, 0.14, height + 0.16, 0.27, frameMat, width / 2 + 0.07, (height + 0.16) / 2, 0);
      world.addBox(group, width + 0.42, 0.16, 0.28, frameMat, 0, height + 0.08, 0);

      // Door leaf
      const pivot = new T.Group();
      pivot.position.set(hinge * width / 2, 0, 0);
      pivot.rotation.y = o.angle || 0;
      group.add(pivot);

      const panelMat = o.panelMat || M.woodMid;
      const slab = world.addBox(pivot, width - 0.04, height - 0.03, 0.06, panelMat, -hinge * width / 2, height / 2, 0);
      // Raised panels on both faces
      const insetMat = o.insetMat || M.woodDark;
      const pw = width - 0.38;
      [0.055, -0.055].forEach(function (zz) {
        world.addBox(pivot, pw, 0.78, 0.025, insetMat, -hinge * width / 2, height - 0.6, zz, { cast: false });
        world.addBox(pivot, pw, 0.7, 0.025, insetMat, -hinge * width / 2, 0.62, zz, { cast: false });
      });
      // Knob / handle
      const knobMat = o.knobMat || M.brass;
      const knobX = -hinge * (width / 2 - 0.12);
      world.addSphere(pivot, 0.048, knobMat, knobX, 1.02, 0.075, { seg: 12, rings: 8 });
      world.addSphere(pivot, 0.048, knobMat, knobX, 1.02, -0.075, { seg: 12, rings: 8 });
      world.addCylinder(pivot, 0.018, 0.018, 0.1, knobMat, knobX, 1.02, 0, { rotX: Math.PI / 2, seg: 8 });
      // Hinges
      world.addCylinder(pivot, 0.022, 0.022, 0.12, M.metal, 0, 0.35, 0, { seg: 8 });
      world.addCylinder(pivot, 0.022, 0.022, 0.12, M.metal, 0, height - 0.35, 0, { seg: 8 });

      // Collider for a closed door
      let collider = null;
      if (o.collider) {
        if (vertical) {
          collider = world.addCollider(level, x - 0.12, z - width / 2, x + 0.12, z + width / 2, { name: name + " collider" });
        } else {
          collider = world.addCollider(level, x - width / 2, z - 0.12, x + width / 2, z + 0.12, { name: name + " collider" });
        }
      }

      const door = {
        name: name,
        level: level,
        group: group,
        pivot: pivot,
        x: x, z: z, baseY: baseY, width: width, height: height,
        vertical: vertical,
        angle: o.angle || 0,
        openAngle: o.openAngle === undefined ? -1.7 : o.openAngle,
        collider: collider,
        open: false,
        slab: slab
      };
      world.doors[name] = door;
      return door;
    };

    /* ------------------------------------------------------------------ */
    /* Windows                                                            */
    /* ------------------------------------------------------------------ */

    world.addWindow = function (opts) {
      const o = opts || {};
      const level = o.level || "house";
      const width = o.w || 1.5;
      const height = o.h || 1.8;
      const parent = world.groups[level];
      const g = new T.Group();
      g.position.set(o.x, o.y === undefined ? 1.7 : o.y, o.z);
      g.rotation.y = o.rotY || 0;
      parent.add(g);

      const glassMat = M.glass.clone();
      const glass = new T.Mesh(new T.PlaneGeometry(width, height), glassMat);
      glass.position.z = 0.015;
      g.add(glass);

      const rainMat = new T.MeshBasicMaterial({
        map: TX.rainGlass,
        transparent: true,
        opacity: 0.44,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      const rain = new T.Mesh(new T.PlaneGeometry(width, height), rainMat);
      rain.position.z = 0.022;
      g.add(rain);

      // Frame
      const fd = 0.11;
      world.addBox(g, width + 0.34, fd, 0.16, M.woodDark, 0, height / 2 + fd / 2, 0);
      world.addBox(g, width + 0.34, fd, 0.16, M.woodDark, 0, -height / 2 - fd / 2, 0);
      world.addBox(g, fd, height + 0.34, 0.16, M.woodDark, -width / 2 - fd / 2, 0, 0);
      world.addBox(g, fd, height + 0.34, 0.16, M.woodDark, width / 2 + fd / 2, 0, 0);
      // Sill
      world.addBox(g, width + 0.44, 0.075, 0.24, M.woodDark, 0, -height / 2 - 0.1, 0.08);
      // Mullions
      world.addBox(g, 0.045, height, 0.055, M.woodDark, 0, 0, 0.035);
      world.addBox(g, width, 0.045, 0.055, M.woodDark, 0, 0.1, 0.035);
      world.addBox(g, width, 0.035, 0.05, M.woodDark, 0, -height * 0.22, 0.035);

      // Curtains and rod
      if (o.curtains !== false) {
        const cw = width * 0.3;
        const ch = height + 0.5;
        const cMat = o.curtainMat || M.curtain;
        [-1, 1].forEach(function (side) {
          const drape = new T.Mesh(new T.PlaneGeometry(cw, ch), cMat);
          drape.position.set(side * (width / 2 + 0.06), -0.04, 0.09);
          drape.rotation.y = side * -0.12;
          drape.castShadow = true;
          g.add(drape);
        });
        const valance = new T.Mesh(new T.PlaneGeometry(width + 0.58, 0.24), cMat);
        valance.position.set(0, height / 2 + 0.17, 0.115);
        valance.castShadow = true;
        g.add(valance);
        world.addCylinder(g, 0.022, 0.022, width + 0.8, M.metalDark, 0, height / 2 + 0.28, 0.09, { rotZ: Math.PI / 2, seg: 8 });
        world.addSphere(g, 0.045, M.metalDark, -width / 2 - 0.42, height / 2 + 0.28, 0.09, { seg: 8, rings: 6 });
        world.addSphere(g, 0.045, M.metalDark, width / 2 + 0.42, height / 2 + 0.28, 0.09, { seg: 8, rings: 6 });
      }

      // Boards nailed across some windows
      const boards = o.boards || 0;
      for (let i = 0; i < boards; i++) {
        const by = -height * 0.3 + i * (height * 0.3);
        world.addBox(g, width + 0.36, 0.15, 0.045, M.woodMid, 0, by, 0.09, { rotZ: (i % 2 === 0 ? 1 : -1) * (0.04 + i * 0.025) });
      }

      world.windows.push({ group: g, glassMat: glassMat, rainMat: rainMat, baseColor: glassMat.color.clone(), baseEmissive: glassMat.emissiveIntensity });
      return g;
    };

    /* ------------------------------------------------------------------ */
    /* Rugs, portraits, lights                                            */
    /* ------------------------------------------------------------------ */

    world.addRug = function (level, x, z, w, d, mat, y, rot) {
      const mesh = new T.Mesh(new T.PlaneGeometry(w, d), mat);
      mesh.rotation.x = -Math.PI / 2;
      if (rot) mesh.rotation.z = rot;
      mesh.position.set(x, y === undefined ? 0.012 : y, z);
      mesh.receiveShadow = true;
      world.groups[level].add(mesh);
      return mesh;
    };

    world.addFramedPortrait = function (level, x, y, z, rotY, w, h, mat) {
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      world.groups[level].add(g);
      // canvas
      const canvas = new T.Mesh(new T.PlaneGeometry(w, h), mat);
      canvas.position.z = 0.035;
      canvas.castShadow = false;
      canvas.receiveShadow = true;
      g.add(canvas);
      // frame
      const fw = 0.11;
      const d = 0.09;
      world.addBox(g, w + fw * 2, fw, d, M.woodDark, 0, h / 2 + fw / 2, 0.02);
      world.addBox(g, w + fw * 2, fw, d, M.woodDark, 0, -h / 2 - fw / 2, 0.02);
      world.addBox(g, fw, h, d, M.woodDark, -w / 2 - fw / 2, 0, 0.02);
      world.addBox(g, fw, h, d, M.woodDark, w / 2 + fw / 2, 0, 0.02);
      // inner gold lip
      world.addBox(g, w + 0.04, 0.022, 0.075, M.gold, 0, h / 2 + 0.011, 0.03, { cast: false });
      world.addBox(g, w + 0.04, 0.022, 0.075, M.gold, 0, -h / 2 - 0.011, 0.03, { cast: false });
      world.addBox(g, 0.022, h, 0.075, M.gold, -w / 2 - 0.011, 0, 0.03, { cast: false });
      world.addBox(g, 0.022, h, 0.075, M.gold, w / 2 + 0.011, 0, 0.03, { cast: false });
      return g;
    };

    world.addPointLight = function (color, intensity, distance, x, y, z, opts) {
      const o = opts || {};
      const light = new T.PointLight(color, o.powered ? 0 : intensity, distance, 2);
      light.position.set(x, y, z);
      (o.parent || root).add(light);
      const entry = {
        light: light,
        base: intensity,
        enabled: !o.powered,
        powered: !!o.powered,
        style: o.style || "steady",
        speed: o.speed || 8,
        phase: o.phase === undefined ? Math.random() * 20 : o.phase,
        min: o.min === undefined ? 0.45 : o.min,
        max: o.max === undefined ? 1.1 : o.max,
        color: color,
        distance: distance
      };
      if (!entry.enabled) light.intensity = 0;
      if (!entry.enabled || entry.style === "steady") {
        // static value; flicker loop leaves steady lights alone
      }
      world.flickers.push(entry);
      if (entry.powered) world.poweredLights.push(entry);
      return entry;
    };

    world.makeBulbMaterial = function (powered, color) {
      const m = M.bulbOn.clone();
      if (color) {
        m.color.set(color);
        m.emissive.set(color);
      }
      if (powered) {
        m.emissiveIntensity = 0.02;
        m.color.set(0x34322f);
        world.poweredBulbs.push(m);
      }
      return m;
    };

    /* ------------------------------------------------------------------ */
    /* Items                                                              */
    /* ------------------------------------------------------------------ */

    world.addGlow = function (group, color, scale) {
      const mat = new T.SpriteMaterial({
        map: TX.glow,
        color: color || 0xffd8a0,
        transparent: true,
        opacity: 0.22,
        blending: T.AdditiveBlending,
        depthWrite: false
      });
      const sprite = new T.Sprite(mat);
      sprite.scale.set(scale || 0.34, scale || 0.34, 1);
      sprite.position.set(0, 0.2, 0);
      group.add(sprite);
      world.glows.push({ sprite: sprite, mat: mat, phase: Math.random() * 6.28 });
      return sprite;
    };

    world.createItem = function (type) {
      const g = new T.Group();
      const add = function (mesh) { g.add(mesh); return mesh; };
      const stdMat = function (color, rough, metal) {
        return new T.MeshStandardMaterial({ color: color, roughness: rough === undefined ? 0.6 : rough, metalness: metal || 0 });
      };

      if (type === "brassKey" || type === "ironKey") {
        const km = type === "brassKey" ? M.brass : M.metalRust;
        add(world.addTorus(g, 0.045, 0.012, km, -0.07, 0.018, 0, { rotX: Math.PI / 2, seg: 16 }));
        add(world.addBox(g, 0.13, 0.018, 0.022, km, 0.035, 0.018, 0));
        add(world.addBox(g, 0.022, 0.018, 0.045, km, 0.088, 0.018, 0.022));
        add(world.addBox(g, 0.022, 0.018, 0.032, km, 0.058, 0.018, 0.015));
        add(world.addTorus(g, 0.018, 0.006, km, -0.095, 0.018, 0.03, { rotX: Math.PI / 2, seg: 12 }));
      } else if (type === "fuse") {
        const body = stdMat(0x7d6e52, 0.35, 0.2);
        add(world.addCylinder(g, 0.026, 0.026, 0.1, body, 0, 0.032, 0, { rotZ: Math.PI / 2, seg: 14 }));
        add(world.addCylinder(g, 0.03, 0.03, 0.028, M.brass, -0.064, 0.032, 0, { rotZ: Math.PI / 2, seg: 14 }));
        add(world.addCylinder(g, 0.03, 0.03, 0.028, M.brass, 0.064, 0.032, 0, { rotZ: Math.PI / 2, seg: 14 }));
        add(world.addBox(g, 0.012, 0.054, 0.054, M.brassDark, 0, 0.032, 0));
      } else if (type === "handgun") {
        add(world.addBox(g, 0.24, 0.052, 0.045, M.metal, 0.01, 0.075, 0));
        add(world.addBox(g, 0.075, 0.15, 0.042, M.metalDark, -0.085, -0.005, 0, { rotZ: 0.24 }));
        add(world.addBox(g, 0.13, 0.018, 0.02, M.metal, 0.035, 0.045, 0));
        add(world.addCylinder(g, 0.022, 0.022, 0.075, M.metalDark, 0.135, 0.075, 0, { rotZ: Math.PI / 2, seg: 10 }));
        add(world.addTorus(g, 0.032, 0.008, M.metalDark, -0.025, 0.005, 0, { seg: 12 }));
        add(world.addBox(g, 0.012, 0.04, 0.018, M.metal, 0.095, 0.108, 0));
      } else if (type === "ammo") {
        const card = stdMat(0x6e5534, 0.85, 0);
        add(world.addBox(g, 0.15, 0.08, 0.095, card, 0, 0.04, 0));
        add(world.addBox(g, 0.11, 0.012, 0.06, M.brass, 0, 0.085, 0));
        for (let i = 0; i < 3; i++) {
          add(world.addCylinder(g, 0.008, 0.008, 0.04, M.brass, -0.035 + i * 0.035, 0.108, 0, { seg: 8 }));
        }
      } else if (type === "firstaid") {
        const white = stdMat(0xc9c5b8, 0.35, 0.05);
        add(world.addCylinder(g, 0.038, 0.038, 0.14, white, 0, 0.07, 0, { seg: 14 }));
        add(world.addCylinder(g, 0.028, 0.034, 0.035, M.metalDark, 0, 0.158, 0, { seg: 12 }));
        const red = stdMat(0x9e2f28, 0.5, 0);
        add(world.addBox(g, 0.008, 0.06, 0.017, red, 0.039, 0.075, 0, { cast: false }));
        add(world.addBox(g, 0.008, 0.017, 0.06, red, 0.039, 0.075, 0, { cast: false }));
      } else if (type === "battery") {
        add(world.addCylinder(g, 0.026, 0.026, 0.105, M.metalDark, 0, 0.055, 0, { seg: 14 }));
        add(world.addCylinder(g, 0.026, 0.026, 0.026, M.brass, 0, 0.09, 0, { seg: 14 }));
        add(world.addCylinder(g, 0.01, 0.01, 0.012, M.brass, 0, 0.114, 0, { seg: 8 }));
      } else if (type === "cutters") {
        const red = stdMat(0x7c2b23, 0.55, 0.1);
        add(world.addCylinder(g, 0.019, 0.024, 0.32, red, -0.1, 0.03, 0.06, { rotZ: Math.PI / 2, rotY: -0.22, seg: 10 }));
        add(world.addCylinder(g, 0.019, 0.024, 0.32, red, -0.1, 0.03, -0.06, { rotZ: Math.PI / 2, rotY: 0.22, seg: 10 }));
        add(world.addBox(g, 0.13, 0.035, 0.045, M.metal, 0.1, 0.035, 0.018, { rotY: -0.18 }));
        add(world.addBox(g, 0.13, 0.035, 0.045, M.metal, 0.1, 0.035, -0.018, { rotY: 0.18 }));
        add(world.addCylinder(g, 0.03, 0.03, 0.06, M.metal, 0.04, 0.035, 0, { seg: 10 }));
      } else if (type === "camera") {
        const leather = stdMat(0x1a1714, 0.7, 0.1);
        add(world.addBox(g, 0.2, 0.125, 0.085, leather, 0, 0.068, 0));
        add(world.addBox(g, 0.09, 0.028, 0.088, M.metal, 0.055, 0.145, 0));
        add(world.addCylinder(g, 0.042, 0.044, 0.065, M.metal, 0.01, 0.068, 0.07, { rotX: Math.PI / 2, seg: 16 }));
        add(world.addCylinder(g, 0.032, 0.032, 0.02, M.glassDark, 0.01, 0.068, 0.107, { rotX: Math.PI / 2, seg: 16 }));
        add(world.addBox(g, 0.04, 0.03, 0.02, stdMat(0xd0c9b4, 0.4, 0.2), -0.065, 0.145, 0.03));
        add(world.addBox(g, 0.03, 0.035, 0.03, M.metal, -0.075, 0.04, -0.03));
        add(world.addTorus(g, 0.03, 0.006, M.metalDark, 0.115, 0.12, 0, { rotY: Math.PI / 2, seg: 12 }));
      } else if (type === "note") {
        const paperMat = new T.MeshStandardMaterial({ map: TX.paper, roughness: 0.92, side: T.DoubleSide });
        const sheet = new T.Mesh(new T.PlaneGeometry(0.22, 0.28), paperMat);
        sheet.rotation.x = -Math.PI / 2;
        sheet.rotation.z = 0.1;
        sheet.position.y = 0.006;
        sheet.receiveShadow = true;
        g.add(sheet);
        const sheet2 = new T.Mesh(new T.PlaneGeometry(0.22, 0.28), M.paperBlank);
        sheet2.rotation.x = -Math.PI / 2;
        sheet2.rotation.z = -0.14;
        sheet2.position.set(0.012, 0.003, 0.01);
        sheet2.receiveShadow = true;
        g.add(sheet2);
      } else {
        add(world.addBox(g, 0.12, 0.08, 0.1, M.woodMid, 0, 0.04, 0));
      }
      g.userData.itemType = type;
      return g;
    };

    /* ------------------------------------------------------------------ */
    /* House shell                                                        */
    /* ------------------------------------------------------------------ */

    // Floors
    world.addFloor("house", 0, 0, 9.5, 11, M.tileKitchenBase, 3.2, 3.7);
    world.addFloor("house", 0, 11, 9.5, 20, M.woodFloorBase, 3.2, 3.0);
    world.addFloor("house", 9.5, 0, 14.5, 20, M.woodFloorBase, 1.7, 6.6);
    world.addFloor("house", 14.5, 0, 24, 7, M.woodFloorBase, 3.2, 2.4);
    world.addFloor("house", 14.5, 7, 24, 11, M.tileBathBase, 3.2, 1.4);
    world.addFloor("house", 14.5, 11, 24, 20, M.woodFloorBase, 3.2, 3.0);
    world.addCeiling("house", 0, 0, 24, 20, M.plasterBase, 6, 5, 3.2);

    // Outer walls
    world.addWall("house", 0, 20, 11, 20, { name: "south-outer-a" });
    world.addWall("house", 13, 20, 24, 20, { name: "south-outer-b" });
    world.addWall("house", 0, 0, 9.5, 0, { name: "north-outer-a" });
    world.addWall("house", 14.5, 0, 24, 0, { name: "north-outer-b" });
    world.addWall("house", 9.5, 0, 11.3, 0, { name: "north-hall-a" });
    world.addWall("house", 12.7, 0, 14.5, 0, { name: "north-hall-b" });
    world.addWall("house", 0, 0, 0, 20, { name: "west-outer" });
    world.addWall("house", 24, 0, 24, 20, { name: "east-outer" });

    // Hall west wall (x = 9.5)
    world.addWall("house", 9.5, 0, 9.5, 6.2, { name: "hall-west-1" });
    world.addWall("house", 9.5, 7.8, 9.5, 12.5, { name: "hall-west-2" });
    world.addWall("house", 9.5, 14.1, 9.5, 20, { name: "hall-west-3" });

    // Hall east wall (x = 14.5)
    world.addWall("house", 14.5, 0, 14.5, 3.5, { name: "hall-east-1" });
    world.addWall("house", 14.5, 5.1, 14.5, 8.2, { name: "hall-east-2" });
    world.addWall("house", 14.5, 9.8, 14.5, 13.5, { name: "hall-east-3" });
    world.addWall("house", 14.5, 15.1, 14.5, 20, { name: "hall-east-4" });

    // Cross partitions
    world.addWall("house", 0, 11, 9.5, 11, { name: "kitchen-living-wall" });
    world.addWall("house", 14.5, 11, 24, 11, { name: "bath-study-wall" });
    world.addWall("house", 14.5, 7, 24, 7, { name: "bed-bath-wall" });

    // Doors
    world.addDoor({ name: "kitchen", x: 9.5, z: 7.0, width: 1.6, rotY: Math.PI / 2, hinge: -1, angle: 1.62, openAngle: 1.62, collider: false });
    world.addDoor({ name: "living", x: 9.5, z: 13.3, width: 1.6, rotY: Math.PI / 2, hinge: -1, angle: 1.55, openAngle: 1.55, collider: false });
    world.addDoor({ name: "bedroom", x: 14.5, z: 4.3, width: 1.6, rotY: Math.PI / 2, hinge: -1, angle: -1.6, openAngle: -1.6, collider: false });
    world.addDoor({ name: "bathroom", x: 14.5, z: 9.0, width: 1.6, rotY: Math.PI / 2, hinge: -1, angle: -1.52, openAngle: -1.52, collider: false });
    world.addDoor({ name: "study", x: 14.5, z: 14.3, width: 1.6, rotY: Math.PI / 2, hinge: -1, angle: 0, openAngle: -1.72, collider: true, panelMat: M.woodDark, insetMat: M.trim });
    world.addDoor({ name: "basement", x: 12, z: 0, width: 1.4, height: 2.2, rotY: 0, hinge: -1, angle: 0, openAngle: -1.75, collider: true, panelMat: M.woodDark, insetMat: M.woodMid });
    world.addDoor({ name: "front", x: 12, z: 20, width: 2.0, height: 2.4, rotY: 0, hinge: -1, angle: 0, openAngle: 2.0, collider: true, panelMat: M.woodDark, insetMat: M.woodMid, knobMat: M.metal });

    // Windows
    world.addWindow({ x: 3.6, z: 0.105, rotY: 0, w: 1.35, h: 1.5, boards: 0 });
    world.addWindow({ x: 0.105, z: 8.7, rotY: Math.PI / 2, w: 1.5, h: 1.8, boards: 2 });
    world.addWindow({ x: 0.105, z: 17.8, rotY: Math.PI / 2, w: 1.5, h: 1.9, boards: 1 });
    world.addWindow({ x: 2.9, z: 19.895, rotY: Math.PI, w: 1.6, h: 1.8, boards: 3 });
    world.addWindow({ x: 20.0, z: 0.105, rotY: 0, w: 2.0, h: 1.6, boards: 0 });
    world.addWindow({ x: 23.895, z: 9.0, rotY: -Math.PI / 2, w: 0.9, h: 1.1, boards: 0 });
    world.addWindow({ x: 23.895, z: 17.8, rotY: -Math.PI / 2, w: 1.5, h: 1.9, boards: 0 });
    world.addWindow({ x: 20.4, z: 19.895, rotY: Math.PI, w: 1.5, h: 1.8, boards: 2 });
    world.addWindow({ x: 12, z: 20.02, rotY: Math.PI, w: 0.7, h: 1.9, y: 1.9, curtains: false, boards: 0 });

    world.positions.start = new T.Vector3(12, 0, 18.4);
    world.positions.title = new T.Vector3(12, 1.65, 18.7);

    /* ------------------------------------------------------------------ */
    /* Dress the house, then the cellar                                   */
    /* ------------------------------------------------------------------ */

    if (window.GameWorldHouseProps) window.GameWorldHouseProps.add(world);
    if (window.GameWorldHouseProps2) window.GameWorldHouseProps2.add(world);
    if (window.GameWorldBasement) window.GameWorldBasement.add(world);

    // Small placement corrections after props are placed
    world.positions.ammoBedroom.set(17.46, 0.672, 1.36);

    /* ------------------------------------------------------------------ */
    /* Dust motes                                                         */
    /* ------------------------------------------------------------------ */

    world.addDustCloud = function (level, x1, y1, z1, x2, y2, z2, count) {
      const positions = new Float32Array(count * 3);
      const seeds = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = x1 + Math.random() * (x2 - x1);
        positions[i * 3 + 1] = y1 + Math.random() * (y2 - y1);
        positions[i * 3 + 2] = z1 + Math.random() * (z2 - z1);
        seeds[i] = Math.random() * 100;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(positions, 3));
      const pts = new T.Points(geo, M.dust);
      pts.frustumCulled = false;
      world.groups[level].add(pts);
      world.dust.push({
        points: pts,
        positions: positions,
        seeds: seeds,
        count: count,
        attr: geo.attributes.position,
        bounds: [x1, y1, z1, x2, y2, z2]
      });
      return pts;
    };

    world.addDustCloud("house", 0.4, 0.3, 0.4, 23.6, 3.0, 19.6, 520);
    world.addDustCloud("basement", 2.4, -3.8, 2.4, 21.6, -1.0, 17.6, 360);

    return world;
  }

  window.GameWorld = { build: buildWorld };
})();
