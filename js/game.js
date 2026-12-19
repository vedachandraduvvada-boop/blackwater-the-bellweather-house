/* ==========================================================================
   BLACKWATER — main game: engine, player, interactions, UI, loop
   ========================================================================== */

(function () {
  "use strict";

  const T = THREE;
  const D = window.GameData;
  const $ = function (id) { return document.getElementById(id); };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const rand = function (a, b) { return a + Math.random() * (b - a); };
  const pad2 = function (n) { return (n < 10 ? "0" : "") + n; };
  const groundY = function (level) { return level === "basement" ? -4 : 0; };
  const ceilY = function (level) { return level === "basement" ? -0.8 : 3.2; };

  /* ---------------------------------------------------------------------- */
  /* DOM                                                                    */
  /* ---------------------------------------------------------------------- */

  const ui = {
    container: $("game-container"), grain: $("grain"), damage: $("damage-overlay"), fade: $("fade"),
    loading: $("loading"), title: $("title-screen"), intro: $("intro-screen"),
    titleControls: $("title-controls"), titleSettings: $("title-settings"),
    hud: $("hud"), objective: $("objective"), objectiveText: $("objective-text"),
    status: $("status"), healthFill: $("health-fill"), batteryFill: $("battery-fill"),
    crosshair: $("crosshair"), prompt: $("prompt"), promptText: $("prompt-text"),
    toast: $("toast"), weaponHud: $("weapon-hud"), ammoLoaded: $("ammo-loaded"), ammoReserve: $("ammo-reserve"),
    invModal: $("inventory-modal"), invGrid: $("inventory-grid"), invDetail: $("inventory-detail"), invClose: $("inventory-close"),
    noteModal: $("note-modal"), noteTitle: $("note-title"), noteBody: $("note-body"), noteSignature: $("note-signature"), noteClose: $("note-close"),
    clockModal: $("clock-modal"), clockClose: $("clock-close"), clockTicks: $("clock-ticks"), clockNumerals: $("clock-numerals"),
    clockHourHand: $("clock-hour-hand"), clockMinuteHand: $("clock-minute-hand"),
    hourValue: $("hour-value"), minuteValue: $("minute-value"),
    hourMinus: $("hour-minus"), hourPlus: $("hour-plus"), minuteMinus: $("minute-minus"), minutePlus: $("minute-plus"),
    clockSolve: $("clock-solve"), clockMessage: $("clock-message"),
    pauseMenu: $("pause-menu"), pauseControls: $("pause-controls"), pauseSettings: $("pause-settings"),
    pauseControlsBtn: $("pause-controls-btn"), pauseSettingsBtn: $("pause-settings-btn"),
    death: $("death-screen"), deathMessage: $("death-message"),
    ending: $("ending-screen"), endingCrawl: $("ending-crawl"), endingStats: $("ending-stats"), statsGrid: $("stats-grid"),
    unsupported: $("unsupported")
  };

  /* ---------------------------------------------------------------------- */
  /* Settings                                                               */
  /* ---------------------------------------------------------------------- */

  const SETTINGS_KEY = "blackwater_settings_v1";
  const DEFAULT_SETTINGS = { master: 80, sensitivity: 100, invertY: false, reducedFlash: false };
  let settings = Object.assign({}, DEFAULT_SETTINGS);

  const SETTINGS_DEFS = [
    { key: "master", label: "Master volume", type: "range", min: 0, max: 100, step: 1, fmt: function (v) { return v + "%"; } },
    { key: "sensitivity", label: "Mouse sensitivity", type: "range", min: 30, max: 250, step: 5, fmt: function (v) { return (v / 100).toFixed(2) + "×"; } },
    { key: "invertY", label: "Invert vertical look", type: "check" },
    { key: "reducedFlash", label: "Reduce flashing & lightning", type: "check" }
  ];

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
          if (typeof parsed[k] === typeof DEFAULT_SETTINGS[k]) settings[k] = parsed[k];
        });
      }
    } catch (e) { /* storage unavailable */ }
    settings.master = clamp(Number(settings.master) || 0, 0, 100);
    settings.sensitivity = clamp(Number(settings.sensitivity) || 100, 30, 250);
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }

  function applySettings() {
    if (audio) audio.setMasterVolume(settings.master / 100);
  }

  function buildSettingsUI() {
    const scopes = document.querySelectorAll("[data-settings-scope]");
    scopes.forEach(function (scope) {
      scope.innerHTML = "";
      SETTINGS_DEFS.forEach(function (def) {
        const row = document.createElement("div");
        row.className = "setting-row" + (def.type === "check" ? " check" : "");
        const id = "set-" + scope.getAttribute("data-settings-scope") + "-" + def.key;
        const label = document.createElement("label");
        label.setAttribute("for", id);
        label.textContent = def.label;
        row.appendChild(label);
        let input;
        let valueEl = null;
        if (def.type === "range") {
          valueEl = document.createElement("span");
          valueEl.className = "setting-value";
          valueEl.textContent = def.fmt(settings[def.key]);
          row.appendChild(valueEl);
          input = document.createElement("input");
          input.type = "range";
          input.min = def.min; input.max = def.max; input.step = def.step;
          input.value = settings[def.key];
          input.addEventListener("input", function () { setSetting(def.key, Number(input.value)); });
        } else {
          input = document.createElement("input");
          input.type = "checkbox";
          input.checked = !!settings[def.key];
          input.addEventListener("change", function () { setSetting(def.key, input.checked); });
        }
        input.id = id;
        input.setAttribute("data-setting", def.key);
        row.appendChild(input);
        scope.appendChild(row);
      });
    });
    syncSettingsUI();
  }

  function setSetting(key, value) {
    settings[key] = value;
    applySettings();
    saveSettings();
    syncSettingsUI();
  }

  function syncSettingsUI() {
    document.querySelectorAll("[data-setting]").forEach(function (input) {
      const key = input.getAttribute("data-setting");
      if (input.type === "checkbox") input.checked = !!settings[key];
      else {
        input.value = settings[key];
        const def = SETTINGS_DEFS.filter(function (d) { return d.key === key; })[0];
        const valEl = input.parentNode.querySelector(".setting-value");
        if (valEl && def) valEl.textContent = def.fmt(settings[key]);
      }
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Global state                                                           */
  /* ---------------------------------------------------------------------- */

  let renderer = null;
  let scene = null;
  let camera = null;
  let canvas = null;
  let world = null;
  let audio = null;
  let enemy = null;

  let state = "loading"; // loading | title | intro | playing | paused | modal | dead | ending
  let activeModal = null; // inventory | note | clock
  let modalReturn = null;
  let suppressUnlock = false;
  let transitioning = false;
  let time = 0;
  let powerSurge = 0;
  let gameTime = 0;
  let clockReturnTimer = 0;

  const flags = {
    drawerOpen: false,
    studyUnlocked: false,
    studyOpened: false,
    clockSolved: false,
    nightstandOpen: false,
    fuseInstalled: false,
    powerOn: false,
    cellarUnlocked: false,
    inBasement: false,
    cameraTaken: false,
    ending: false
  };

  const stats = { elapsed: 0, deaths: 0, shots: 0, hits: 0, pickups: 0 };

  const inventory = {};
  let selectedItemId = null;

  const keys = {};
  let mouseRight = false;

  const player = {
    level: "house",
    pos: new T.Vector3(12, 0, 18.4),
    yaw: 0,
    pitch: 0,
    health: 100,
    crouchBlend: 0,
    crouching: false,
    sprinting: false,
    moving: false,
    bobT: 0,
    bobAmp: 0,
    stepT: 0,
    invuln: 0,
    speed: 0
  };

  let flashOn = true;
  let battery = 100;

  const gun = {
    owned: false, loaded: 0, cooldown: 0, kick: 0, reloading: false,
    reloadT: 0, reloadDur: 1.9, muzzleT: 0, aimBlend: 0, fov: 72,
    swayX: 0, swayY: 0, recoilPitch: 0, fireClassT: 0, emptyClickT: 0
  };

  const checkpoint = { level: "house", x: 12, z: 18.4, yaw: 0 };

  const interactables = [];
  const pickupRefs = {};
  let currentInteractable = null;
  let currentObjective = "";

  let toastTimer = 0;
  let objectiveHideTimer = 0;

  /* engine objects (initialised later) */
  let flashlight = null, flashTarget = null, handFill = null;
  let gunGroup = null, muzzle = null, muzzleSprite = null, muzzleLight = null;
  let dustSprites = [];
  let puffs = [];
  const raycaster = new T.Raycaster();
  const tmpV1 = new T.Vector3();
  const tmpV2 = new T.Vector3();
  const tmpV3 = new T.Vector3();

  /* modal / clock state */
  let clockHour = 11;
  let clockMinute = 40;
  let clockAnim = null;

  /* ending / death */
  let endingTimers = [];
  let deathTimer = 0;
  let clockTickTimer = 0;

  /* camera shake */
  let shake = 0;
  let shakeT = 0;
  let damageTimer = 0;

  /* lightning */
  const lightning = { timer: 7, t: -1, pulses: [], strength: 0, duration: 0.6 };

  /* audio panning scratch */
  let ambienceT = 0;

  /* ---------------------------------------------------------------------- */
  /* Engine setup                                                           */
  /* ---------------------------------------------------------------------- */

  function initRenderer() {
    canvas = document.createElement("canvas");
    canvas.id = "game-canvas";
    ui.container.appendChild(canvas);

    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;

    window.addEventListener("resize", function () {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  function initCameraAndWorld() {
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 70);
    camera.rotation.order = "YXZ";
    scene.add(camera);

    world = GameWorld.build(scene);

    // Rain streaks scroll on the window panes
    world.tex.rainGlass.wrapS = T.RepeatWrapping;
    world.tex.rainGlass.wrapT = T.RepeatWrapping;

    // Flashlight (spotlight attached to the camera)
    flashlight = new T.SpotLight(0xfff0d4, 0, 18, 0.5, 0.62, 1.15);
    flashlight.castShadow = true;
    flashlight.shadow.mapSize.set(1024, 1024);
    flashlight.shadow.camera.near = 0.25;
    flashlight.shadow.camera.far = 19;
    flashlight.shadow.bias = -0.0022;
    flashlight.position.set(0.14, -0.11, 0.02);
    camera.add(flashlight);
    flashTarget = new T.Object3D();
    flashTarget.position.set(0, -0.03, -6);
    camera.add(flashTarget);
    flashlight.target = flashTarget;

    // A faint close-range fill so the player can see their own hands / nearby floor
    handFill = new T.PointLight(0x8ea3ba, 0.34, 4.4, 2);
    handFill.position.set(0, 0.12, 0.25);
    camera.add(handFill);

    world.lightning.castShadow = false;

    // 3D clock hands start at the hour the house stopped
    const hands = world.props.clockHands;
    if (hands) {
      hands.hour.rotation.z = -((11 + 40 / 60) % 12) * (Math.PI / 6);
      hands.minute.rotation.z = -(40 * Math.PI / 30);
    }
    if (world.props.clockCompartment) world.props.clockCompartment.rotation.y = 0;
  }

  function buildViewmodel() {
    const M = world.mats;
    gunGroup = new T.Group();
    gunGroup.visible = false;
    camera.add(gunGroup);

    const metal = M.metal;
    const dark = M.metalDark;
    const wood = M.woodDark;
    const brass = M.brass;
    const add = function (w, h, d, mat, x, y, z, rx, ry, rz) {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      if (ry) m.rotation.y = ry;
      if (rz) m.rotation.z = rz;
      gunGroup.add(m);
      return m;
    };
    const addCyl = function (r, len, mat, x, y, z, seg) {
      const m = new T.Mesh(new T.CylinderGeometry(r, r, len, seg || 12), mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      gunGroup.add(m);
      return m;
    };

    // Barrel + rib
    add(0.032, 0.042, 0.32, metal, 0, 0.058, -0.14);
    add(0.026, 0.012, 0.28, dark, 0, 0.088, -0.11);
    add(0.02, 0.014, 0.02, metal, 0, 0.105, -0.285);
    // Frame
    add(0.048, 0.062, 0.15, dark, 0, 0.046, 0.035);
    // Cylinder
    const cyl = addCyl(0.056, 0.09, metal, 0, 0.05, -0.008, 10);
    gunGroup.userData.cylinder = cyl;
    // Hammer
    add(0.02, 0.045, 0.035, metal, 0, 0.1, 0.085, -0.5);
    // Grip
    add(0.05, 0.15, 0.075, wood, 0, -0.05, 0.1, 0.34);
    add(0.052, 0.02, 0.08, brass, 0, -0.122, 0.128, 0.34);
    // Trigger guard + trigger
    const guard = new T.Mesh(new T.TorusGeometry(0.03, 0.006, 6, 14), metal);
    guard.position.set(0, -0.018, 0.028);
    guard.rotation.y = Math.PI / 2;
    gunGroup.add(guard);
    add(0.008, 0.032, 0.012, metal, 0, -0.008, 0.03, 0.25);
    // Rear sight notch blocks
    add(0.014, 0.015, 0.014, metal, -0.012, 0.1, 0.095);
    add(0.014, 0.015, 0.014, metal, 0.012, 0.1, 0.095);
    // Hand holding the grip (simple, low-poly)
    const skin = new T.MeshStandardMaterial({ color: 0x9b7f65, roughness: 0.86 });
    const sleeve = new T.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.96 });
    add(0.082, 0.1, 0.095, skin, 0.004, -0.062, 0.115, 0.3);
    add(0.026, 0.07, 0.03, skin, -0.045, -0.006, 0.07, 0.5);
    add(0.02, 0.07, 0.07, skin, -0.038, -0.04, 0.118, 0.3);
    // Wrist + sleeve trailing off the bottom right of the screen
    add(0.1, 0.11, 0.14, skin, 0.045, -0.145, 0.2, 0.7, 0.28, 0);
    add(0.13, 0.14, 0.42, sleeve, 0.12, -0.26, 0.42, 0.62, 0.32, 0);

    // Muzzle anchor + flash
    muzzle = new T.Object3D();
    muzzle.position.set(0, 0.06, -0.31);
    gunGroup.add(muzzle);

    const flashMat = new T.SpriteMaterial({
      map: world.tex.glow, color: 0xffcf8f, transparent: true, opacity: 0,
      blending: T.AdditiveBlending, depthWrite: false, depthTest: false
    });
    muzzleSprite = new T.Sprite(flashMat);
    muzzleSprite.position.copy(muzzle.position);
    muzzleSprite.scale.set(0.34, 0.34, 1);
    gunGroup.add(muzzleSprite);

    muzzleLight = new T.PointLight(0xffc27d, 0, 10, 2);
    muzzleLight.position.set(0.16, -0.1, -0.65);
    camera.add(muzzleLight);

    gunGroup.position.set(0.235, -0.22, -0.43);
    gunGroup.rotation.set(0, 0.05, 0);
    gunGroup.scale.setScalar(0.95);
  }

  /* ---------------------------------------------------------------------- */
  /* Pickups, notes and world interactables                                 */
  /* ---------------------------------------------------------------------- */

  function addInteractable(def) {
    if (def.enabled === undefined) def.enabled = true;
    if (!def.level) def.level = "house";
    interactables.push(def);
    return def;
  }

  function spawnPickup(o) {
    const mesh = world.createItem(o.visual || o.item);
    mesh.position.copy(o.pos);
    if (o.rotY !== undefined) mesh.rotation.y = o.rotY;
    if (o.scale) mesh.scale.setScalar(o.scale);
    if (o.glow !== false) world.addGlow(mesh, o.glow || 0xffd7a0, o.glowScale || 0.3);
    world.groups[o.level].add(mesh);
    const inter = addInteractable({
      id: o.id, level: o.level, pos: o.pos.clone(), radius: o.radius || 1.8,
      prompt: o.prompt || ("Take " + D.ITEMS[o.item].name.toLowerCase()),
      mesh: mesh,
      action: function () { collectPickup(o, mesh, inter); }
    });
    if (o.enabled === false) { inter.enabled = false; mesh.visible = false; }
    if (o.id) pickupRefs[o.id] = inter;
    return inter;
  }

  function spawnNote(o) {
    const mesh = world.createItem("note");
    mesh.position.copy(o.pos);
    if (o.rotY !== undefined) mesh.rotation.y = o.rotY;
    world.groups[o.level].add(mesh);
    const inter = addInteractable({
      id: o.id, level: o.level, pos: o.pos.clone(), radius: o.radius || 1.85,
      prompt: o.prompt || "Read note",
      action: function () { readNote(o.docId, inter, mesh); }
    });
    pickupRefs[o.id] = inter;
    return inter;
  }

  function collectPickup(o, mesh, inter) {
    if (inter.enabled === false) return;
    inter.enabled = false;
    mesh.visible = false;
    if (o.counts !== false) stats.pickups++;
    addItem(o.item, o.count || 1);
    if (o.item === "battery") {
      battery = Math.min(100, battery + 45);
      flashOn = true;
      toast("Taken — Battery. Flashlight recharged.", 2.8);
    } else if (o.customToast) toast(o.customToast, 4.2);
    else toast("Taken — " + D.ITEMS[o.item].name, 2.8);
    if (o.sound === "paper") audio.paper(); else audio.pickup();
    if (o.onTake) o.onTake();
    updateObjective();
    updateHUD();
  }

  function setupWorldObjects() {
    const P = world.positions;
    const V = function (x, y, z) { return new T.Vector3(x, y, z); };

    /* ---- Static pickups (house) ---- */
    spawnPickup({ id: "handgun", item: "handgun", visual: "handgun", level: "house", pos: P.handgun, rotY: 0.5, radius: 1.9, prompt: "Take revolver", glow: 0xffe0b0, glowScale: 0.4,
      customToast: "Taken — Service Revolver. Left-click fires, right-click aims, R reloads.",
      onTake: function () { gun.owned = true; gun.loaded = 6; gunGroup.visible = true; audio.reload(); updateHUD(); } });

    spawnPickup({ id: "firstaidKitchen", item: "firstaid", visual: "firstaid", level: "house", pos: P.firstaidKitchen, radius: 1.7, glow: 0xc9f0c0 });
    spawnPickup({ id: "batteryHall", item: "battery", visual: "battery", level: "house", pos: P.batteryHall, radius: 1.7, glow: 0xfff0b0, glowScale: 0.24 });
    spawnPickup({ id: "ammoStudy", item: "ammo", visual: "ammo", count: 6, level: "house", pos: P.ammoStudy, rotY: -0.2, radius: 1.7, glow: 0xffe0b0, glowScale: 0.26 });
    spawnPickup({ id: "batteryStudy", item: "battery", visual: "battery", level: "house", pos: P.batteryStudy, radius: 1.7, glow: 0xfff0b0, glowScale: 0.24 });
    spawnPickup({ id: "ammoBedroom", item: "ammo", visual: "ammo", count: 6, level: "house", pos: P.ammoBedroom, rotY: 0.3, radius: 1.7, glow: 0xffe0b0, glowScale: 0.26 });
    spawnPickup({ id: "firstaidBath", item: "firstaid", visual: "firstaid", level: "house", pos: V(20.9, 1.398, 7.46), radius: 1.9, glow: 0xc9f0c0 });

    /* ---- Dynamic pickups (house) — hidden until revealed ---- */
    spawnPickup({ id: "brassKey", item: "brassKey", visual: "brassKey", level: "house", pos: V(2.0, 0.795, 0.86), rotY: 0.4, radius: 1.8, enabled: false, prompt: "Take brass key", glow: 0xffdf9a, glowScale: 0.28 });
    spawnPickup({ id: "fuse", item: "fuse", visual: "fuse", level: "house", pos: V(22.75, 0.49, 1.58), rotY: 1.57, radius: 1.8, enabled: false, prompt: "Take fuse", glow: 0xffdf9a, glowScale: 0.28 });
    spawnPickup({ id: "ironKey", item: "ironKey", visual: "ironKey", level: "house", pos: V(23.255, 0.9, 14.86), rotY: 1.57, radius: 1.8, enabled: false, prompt: "Take cellar key", glow: 0xffc98a, glowScale: 0.3 });

    /* ---- Documents ---- */
    spawnNote({ id: "noteFoyer", docId: "doc_foyer", level: "house", pos: P.noteFoyer, rotY: 0.25 });
    spawnNote({ id: "noteKitchen", docId: "doc_kitchen", level: "house", pos: P.noteKitchen, rotY: -0.2 });
    spawnNote({ id: "noteStudy", docId: "doc_study", level: "house", pos: P.noteStudy, rotY: 0.15 });
    spawnNote({ id: "noteBedroom", docId: "doc_bedroom", level: "house", pos: V(16.74, 0.983, 6.63), rotY: -0.3, prompt: "Read field notes" });
    spawnNote({ id: "noteBath", docId: "doc_bath", level: "house", pos: V(22.26, 0.668, 8.08), rotY: 0.4, prompt: "Read slip" });

    /* ---- Basement pickups ---- */
    spawnPickup({ id: "cutters", item: "cutters", visual: "cutters", level: "basement", pos: P.cutters, rotY: 0.2, radius: 1.9, prompt: "Take bolt cutters", glow: 0xffd7a0, glowScale: 0.36 });
    spawnPickup({ id: "firstaidBasement", item: "firstaid", visual: "firstaid", level: "basement", pos: P.firstaidBasement, radius: 1.8, glow: 0xc9f0c0 });
    spawnPickup({ id: "ammoBasement", item: "ammo", visual: "ammo", count: 6, level: "basement", pos: V(5.12, -3.05, 2.66), rotY: -0.25, radius: 1.8, glow: 0xffe0b0, glowScale: 0.26 });
    spawnPickup({ id: "batteryBasement", item: "battery", visual: "battery", level: "basement", pos: P.batteryBasement, radius: 1.8, glow: 0xfff0b0, glowScale: 0.24 });
    spawnNote({ id: "noteBasement", docId: "doc_basement", level: "basement", pos: P.noteBasement, rotY: 0.2, prompt: "Read ledger" });
    spawnPickup({ id: "basementCamera", item: "camera", visual: "camera", level: "basement", pos: V(18.2, -3.0, 4.16), rotY: 0.15, radius: 2.2, prompt: "Take Mara's camera", glow: 0xffc890, glowScale: 0.55,
      customToast: "Taken — Mara's Camera. The shutter fires by itself.", onTake: takeCamera });

    /* ---- Fixed interactions ---- */
    addInteractable({ id: "kitchenDrawer", level: "house", pos: V(2.0, 0.92, 1.02), radius: 1.9, prompt: "Open drawer",
      action: openKitchenDrawer });
    addInteractable({ id: "nightstand", level: "house", pos: V(22.75, 0.8, 1.6), radius: 1.9, prompt: "Open nightstand drawer",
      action: openNightstand });
    addInteractable({ id: "studyDoor", level: "house", pos: V(14.5, 1.45, 14.3), radius: 2.5,
      prompt: function () { return hasItem("brassKey") ? "Unlock the study" : "Examine study door"; },
      action: interactStudyDoor });
    addInteractable({ id: "clock", level: "house", pos: V(22.95, 1.55, 14.8), radius: 2.1, prompt: "Examine grandfather clock",
      enabled: false, action: openClockModal });
    addInteractable({ id: "fuseBox", level: "house", pos: V(9.88, 1.55, 10.3), radius: 2.2,
      prompt: function () { return hasItem("fuse") ? "Install fuse" : "Examine fuse box"; },
      action: interactFuseBox });
    addInteractable({ id: "basementDoor", level: "house", pos: V(12, 1.5, 0.35), radius: 2.5,
      prompt: function () {
        if (!flags.powerOn) return "Examine cellar door";
        return hasItem("ironKey") ? "Unlock the cellar" : "Examine cellar door";
      }, action: interactBasementDoor });
    addInteractable({ id: "frontDoor", level: "house", pos: P.frontDoor, radius: 2.3, prompt: "Examine front door",
      action: function () {
        audio.locked();
        toast("The front door is chained from the outside. There has to be another way.", 3.8);
      } });
    addInteractable({ id: "cellarBack", level: "basement", pos: P.cellarBackDoor, radius: 2.2, prompt: "Examine door",
      action: function () {
        audio.locked();
        toast("The stair door has swollen shut behind you. Something heavy is on the other side.", 3.8);
      } });
    addInteractable({ id: "basementHatch", level: "basement", pos: V(2.62, -2.4, 4.6), radius: 2.3,
      prompt: function () { return hasItem("cutters") ? "Cut the chain" : "Examine storm hatch"; },
      action: interactHatch });
  }

  /* ---------------------------------------------------------------------- */
  /* Inventory helpers                                                      */
  /* ---------------------------------------------------------------------- */

  function hasItem(id, n) {
    return (inventory[id] || 0) >= (n || 1);
  }

  function addItem(id, n) {
    inventory[id] = (inventory[id] || 0) + (n || 1);
  }

  function removeItem(id, n) {
    const count = n || 1;
    inventory[id] = (inventory[id] || 0) - count;
    if (inventory[id] <= 0) {
      delete inventory[id];
      if (selectedItemId === id) selectedItemId = null;
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Small helpers: timers, tweens, feedback                                */
  /* ---------------------------------------------------------------------- */

  const timers = [];
  const tweens = [];
  const easeInOut = function (k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; };
  const easeOut = function (k) { return 1 - Math.pow(1 - k, 3); };

  function schedule(delay, fn) {
    timers.push({ t: delay, fn: fn });
  }

  function updateTimers(dt) {
    for (let i = timers.length - 1; i >= 0; i--) {
      const tm = timers[i];
      tm.t -= dt;
      if (tm.t <= 0) {
        timers.splice(i, 1);
        try { tm.fn(); } catch (e) { console.error(e); }
      }
    }
  }

  function addTween(dur, onUpdate, onDone) {
    const tw = { t: 0, dur: Math.max(0.0001, dur), onUpdate: onUpdate, onDone: onDone };
    tweens.push(tw);
    return tw;
  }

  function updateTweens(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      const k = clamp(tw.t / tw.dur, 0, 1);
      if (tw.onUpdate) tw.onUpdate(k);
      if (k >= 1) {
        tweens.splice(i, 1);
        if (tw.onDone) tw.onDone();
      }
    }
  }

  function getInter(id) {
    for (let i = 0; i < interactables.length; i++) {
      if (interactables[i].id === id) return interactables[i];
    }
    return null;
  }

  function revealPickup(id, pos) {
    const inter = pickupRefs[id];
    if (!inter) return;
    inter.enabled = true;
    if (inter.mesh) {
      inter.mesh.visible = true;
      if (pos) inter.mesh.position.set(pos[0], pos[1], pos[2]);
    }
  }

  function panFor(x, z) {
    const dx = x - player.pos.x, dz = z - player.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return 0;
    const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    return clamp((dx * rx + dz * rz) / (dist + 1.5), -1, 1) * 0.85;
  }

  function toast(msg, dur) {
    ui.toast.textContent = msg;
    ui.toast.classList.remove("hidden");
    ui.toast.style.animation = "none";
    void ui.toast.offsetWidth;
    ui.toast.style.animation = "";
    toastTimer = dur || 3;
  }

  function hidePrompt() {
    ui.prompt.classList.add("hidden");
  }

  /* ---------------------------------------------------------------------- */
  /* HUD and objectives                                                     */
  /* ---------------------------------------------------------------------- */

  function updateHUD() {
    const hp = clamp(player.health, 0, 100);
    ui.healthFill.style.width = hp + "%";
    ui.healthFill.classList.toggle("low", hp < 30);
    ui.batteryFill.style.width = clamp(battery, 0, 100) + "%";
    ui.batteryFill.classList.toggle("low", battery < 15);
    if (gun.owned) {
      ui.weaponHud.classList.remove("hidden");
      ui.ammoLoaded.textContent = String(gun.loaded);
      ui.ammoReserve.textContent = String(inventory.ammo || 0);
      ui.weaponHud.classList.toggle("empty", gun.loaded <= 0);
    } else {
      ui.weaponHud.classList.add("hidden");
    }
  }

  function setObjective(key) {
    if (!key) return;
    if (key === currentObjective) return;
    currentObjective = key;
    ui.objectiveText.textContent = D.OBJECTIVES[key] || "";
    ui.objective.classList.add("visible");
    objectiveHideTimer = 11;
  }

  function updateObjective() {
    let key;
    if (flags.inBasement) {
      if (!flags.cameraTaken && !hasItem("camera")) key = "findCamera";
      else if (!hasItem("cutters")) key = "run";
      else key = "escape";
    } else if (!flags.studyOpened) {
      if (hasItem("brassKey")) key = "unlockStudy";
      else key = (hasItem("doc_foyer") || flags.drawerOpen) ? "kitchen" : "start";
    } else if (!flags.clockSolved) {
      key = "searchStudy";
    } else if (!flags.powerOn) {
      key = hasItem("fuse") ? "installFuse" : "findFuse";
    } else {
      key = "unlockCellar";
    }
    setObjective(key);
  }

  function setCheckpoint(level, x, z, yaw) {
    checkpoint.level = level;
    checkpoint.x = x;
    checkpoint.z = z;
    checkpoint.yaw = yaw;
  }

  /* ---------------------------------------------------------------------- */
  /* Doors and world interactions                                           */
  /* ---------------------------------------------------------------------- */

  function animateDoor(doorName, toAngle, dur, onDone) {
    const door = world.doors[doorName];
    if (!door) { if (onDone) onDone(); return; }
    const from = door.pivot.rotation.y;
    const to = toAngle === undefined ? door.openAngle : toAngle;
    door.open = true;
    if (door.collider) door.collider.enabled = false;
    if (enemy) enemy.invalidateNav();
    audio.doorCreak(Math.min(1.4, dur), panFor(door.x, door.z));
    addTween(dur, function (k) {
      door.pivot.rotation.y = from + (to - from) * easeInOut(k);
    }, onDone);
  }

  function openKitchenDrawer() {
    if (flags.drawerOpen) return;
    flags.drawerOpen = true;
    audio.drawerOpen();
    const drawer = world.props.kitchenDrawer;
    if (drawer) {
      const from = drawer.group.position.z;
      addTween(0.5, function (k) {
        drawer.group.position.z = lerp(from, drawer.openZ, easeOut(k));
      });
      addTween(0.42, null, function () {
        revealPickup("brassKey", [2.0, 0.795, 0.86]);
      });
    } else {
      revealPickup("brassKey", [2.0, 0.795, 0.86]);
    }
    const inter = getInter("kitchenDrawer");
    if (inter) inter.enabled = false;
    toast("Inside, under a stack of tea towels, something small and brass glints.", 3.4);
    updateObjective();
  }

  function openNightstand() {
    if (flags.nightstandOpen) return;
    flags.nightstandOpen = true;
    audio.drawerOpen();
    const drawer = world.props.nightstandDrawer;
    if (drawer) {
      const from = drawer.group.position.z;
      addTween(0.5, function (k) {
        drawer.group.position.z = lerp(from, drawer.openZ, easeOut(k));
      });
    }
    addTween(0.42, null, function () {
      revealPickup("fuse", [22.75, 0.49, 1.58]);
    });
    const inter = getInter("nightstand");
    if (inter) inter.enabled = false;
    toast("The drawer slides open. A heavy ceramic fuse rolls against the wood.", 3.4);
    updateObjective();
  }

  function interactStudyDoor() {
    if (flags.studyOpened) { toast("The study is open.", 1.6); return; }
    if (!hasItem("brassKey")) {
      audio.locked();
      toast("Locked. A small brass keyhole — a scholar's key. The kitchen dresser might hold it.", 3.8);
      updateObjective();
      return;
    }
    flags.studyUnlocked = true;
    flags.studyOpened = true;
    removeItem("brassKey", 1);
    audio.unlock();
    const inter = getInter("studyDoor");
    if (inter) inter.enabled = false;
    animateDoor("study", world.doors.study.openAngle, 1.3);
    const clockInter = getInter("clock");
    if (clockInter) clockInter.enabled = true;
    setCheckpoint("house", 12.8, 14.3, -Math.PI / 2);
    toast("The lock gives. Old paper and cold dust breathe out of the study.", 3.8);
    updateObjective();
    updateHUD();
  }

  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

  function buildClockFace() {
    if (!ui.clockTicks || !ui.clockNumerals) return;
    let tickHTML = "";
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const major = i % 5 === 0;
      const r1 = major ? 118 : 125, r2 = 131;
      const x1 = 150 + Math.sin(a) * r1, y1 = 150 - Math.cos(a) * r1;
      const x2 = 150 + Math.sin(a) * r2, y2 = 150 - Math.cos(a) * r2;
      tickHTML += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) +
        '" stroke="' + (major ? "#8d7a58" : "#57492f") + '" stroke-width="' + (major ? 2.2 : 1) + '"/>';
    }
    ui.clockTicks.innerHTML = tickHTML;
    let numHTML = "";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = 150 + Math.sin(a) * 98, y = 150 - Math.cos(a) * 98;
      numHTML += '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" class="clock-numeral">' + ROMAN[i] + "</text>";
    }
    ui.clockNumerals.innerHTML = numHTML;
  }

  function updateClockDisplay() {
    const hourDeg = ((clockHour % 12) + clockMinute / 60) * 30;
    const minDeg = clockMinute * 6;
    if (ui.clockHourHand) ui.clockHourHand.setAttribute("transform", "rotate(" + hourDeg.toFixed(2) + " 150 150)");
    if (ui.clockMinuteHand) ui.clockMinuteHand.setAttribute("transform", "rotate(" + minDeg.toFixed(2) + " 150 150)");
    ui.hourValue.textContent = String(clockHour);
    ui.minuteValue.textContent = pad2(clockMinute);
  }

  function syncClockButtons() {
    const dis = !!flags.clockSolved;
    [ui.hourMinus, ui.hourPlus, ui.minuteMinus, ui.minutePlus, ui.clockSolve].forEach(function (b) {
      if (b) b.disabled = dis;
    });
  }

  function openClockModal() {
    if (state !== "playing") return;
    if (!openModalBase("clock")) return;
    ui.clockModal.classList.remove("hidden");
    ui.clockMessage.textContent = flags.clockSolved ? "The hidden case hangs open." : "The hands are stiff with rust. Set them, then turn.";
    syncClockButtons();
    updateClockDisplay();
  }

  function clockAdjust(kind, delta) {
    if (flags.clockSolved) return;
    if (kind === "hour") clockHour = ((clockHour - 1 + delta + 12) % 12) + 1;
    else clockMinute = (clockMinute + delta + 60) % 60;
    audio.clockTick();
    updateClockDisplay();
    ui.clockMessage.textContent = "";
  }

  function trySolveClock() {
    if (flags.clockSolved || clockAnim) return;
    if (clockHour === 3 && clockMinute === 15) {
      flags.clockSolved = true;
      audio.clockChime();
      syncClockButtons();
      ui.clockMessage.textContent = "Deep inside the case, a latch gives way…";
      const hands = world.props.clockHands;
      const comp = world.props.clockCompartment;
      const hFrom = hands ? hands.hour.rotation.z : 0;
      const hTo = -((3 + 15 / 60) % 12) * (Math.PI / 6);
      const mFrom = hands ? hands.minute.rotation.z : 0;
      const mTo = -(15 * Math.PI / 30);
      clockAnim = { t: 0 };
      addTween(2.1, function (k) {
        const handK = easeInOut(clamp(k / 0.55, 0, 1));
        if (hands) {
          hands.hour.rotation.z = lerp(hFrom, hTo, handK);
          hands.minute.rotation.z = lerp(mFrom, mTo, handK);
        }
        const openK = easeInOut(clamp((k - 0.32) / 0.68, 0, 1));
        if (comp) comp.rotation.y = openK * 1.75;
      }, function () {
        clockAnim = null;
        if (comp) comp.rotation.y = 1.75;
        revealPickup("ironKey", [23.255, 0.9, 14.86]);
        ui.clockMessage.textContent = "A hidden panel swings open. A black key lies in the dark of the case.";
        updateObjective();
        if (activeModal === "clock") clockReturnTimer = 2.3;
      });
      updateClockDisplay();
    } else {
      audio.locked();
      ui.clockMessage.textContent = "The clock shudders and falls still. That isn't the hour.";
    }
  }

  function interactFuseBox() {
    if (flags.powerOn) {
      audio.click();
      toast("The fuse box hums. Best not to touch it again.", 2.4);
      return;
    }
    if (flags.fuseInstalled) return;
    if (!hasItem("fuse")) {
      audio.locked();
      toast("The main socket is empty — the fuse is gone. Odile's note mentions a spare in the bedroom nightstand.", 3.8);
      return;
    }
    removeItem("fuse", 1);
    flags.fuseInstalled = true;
    audio.fuseInstall();
    const lever = world.props.fuseBoxLever;
    const door = world.props.fuseBoxDoor;
    if (door) addTween(0.5, function (k) { door.rotation.y = -1.9 * easeOut(k); });
    if (lever) {
      const from = lever.rotation.z;
      addTween(0.45, function (k) { lever.rotation.z = lerp(from, 0.55, easeInOut(k)); });
    }
    schedule(0.8, powerUp);
    updateHUD();
  }

  function powerUp() {
    flags.powerOn = true;
    powerSurge = 1.0;
    audio.powerOn();
    audio.setPower(true);
    for (let i = 0; i < world.poweredLights.length; i++) world.poweredLights[i].enabled = true;
    for (let i = 0; i < world.poweredBulbs.length; i++) {
      const m = world.poweredBulbs[i];
      m.emissiveIntensity = 1.5;
      m.color.set(0xffd9a0);
    }
    const lamp = world.props.tableLamp;
    if (lamp) lamp.shadeMat.emissiveIntensity = 0.85;
    if (enemy && !flags.inBasement) enemy.spawn("house", 6.6, 6.6, "stalk", "patrol");
    setCheckpoint("house", 12, 16.8, 0);
    toast("The lights stutter on. Down the hall, a door you didn't open slams shut.", 4.6);
    schedule(0.9, function () {
      audio.doorSlam();
      audio.stinger(-0.35);
      if (enemy && enemy.active) enemy.alertTo(12, 8.6);
    });
    updateObjective();
  }

  function interactBasementDoor() {
    if (flags.cellarUnlocked || transitioning || flags.inBasement) return;
    if (!flags.powerOn) {
      audio.locked();
      toast("An electric bolt holds the cellar door. The house has no power — the fuse box is on the hall wall.", 3.8);
      return;
    }
    if (!hasItem("ironKey")) {
      audio.locked();
      toast("A black iron keyhole. Whatever opens this door is hidden somewhere in the study.", 3.4);
      return;
    }
    flags.cellarUnlocked = true;
    removeItem("ironKey", 1);
    audio.unlock();
    const inter = getInter("basementDoor");
    if (inter) inter.enabled = false;
    animateDoor("basement", world.doors.basement.openAngle, 1.35, descendToBasement);
    toast("The lock turns. Cold, wet air seeps up from under the door.", 3.2);
    updateHUD();
  }

  function descendToBasement() {
    if (transitioning || flags.inBasement) return;
    transitioning = true;
    hidePrompt();
    ui.fade.classList.add("visible");
    setTimeout(function () {
      const P = world.positions;
      flags.inBasement = true;
      player.level = "basement";
      player.pos.set(P.basementStart.x, -4, P.basementStart.z);
      player.yaw = 0;
      player.pitch = 0;
      player.crouching = false;
      player.invuln = 1.2;
      keys.KeyW = keys.KeyA = keys.KeyS = keys.KeyD = false;
      if (enemy) enemy.despawn();
      scene.fog.density = 0.044;
      scene.fog.color.set(0x040506);
      audio.setRainMood("basement", 2.5);
      setCheckpoint("basement", P.basementStart.x, P.basementStart.z, 0);
      updateObjective();
      updateHUD();
      setTimeout(function () {
        audio.doorSlam();
        ui.fade.classList.remove("visible");
        setTimeout(function () { transitioning = false; }, 900);
        toast("The cellar. Behind you, the stair door has swollen shut.", 4.0);
      }, 600);
    }, 1000);
  }

  function takeCamera() {
    flags.cameraTaken = true;
    audio.cameraSting();
    shake = 0.6;
    if (enemy) {
      const P = world.positions.enemySpawnBasement;
      enemy.spawn("basement", P.x, P.z, "rage", "chase");
    }
    toast("A shutter snaps behind you. Something heavy stands up in the dark — RUN.", 4.8);
    updateObjective();
  }

  function interactHatch() {
    if (flags.ending || transitioning) return;
    if (!hasItem("camera")) {
      audio.locked();
      toast("You can't leave yet — Mara's camera is still down here, in the ritual room past the cellar.", 3.8);
      return;
    }
    if (!hasItem("cutters")) {
      audio.locked();
      toast("A thick chain and padlock hold the storm hatch shut. Bolt cutters would make short work of it.", 3.6);
      return;
    }
    beginEnding();
  }

  function beginEnding() {
    flags.ending = true;
    transitioning = true;
    hidePrompt();
    ui.crosshair.classList.remove("visible");
    if (enemy) enemy.despawn();
    audio.setTension(0);
    audio.setHeartbeat(0, 0);
    audio.setEnemyAudio(0, 0, 1);
    audio.hatchOpen();
    const chain = world.props.hatchChain;
    if (chain) chain.visible = false;
    if (gunGroup) gunGroup.visible = false;
    const hatch = world.props.hatch;
    if (hatch) {
      addTween(1.1, function (k) {
        hatch.position.x = 2.13 - 0.12 * easeOut(k);
      });
    }
    endingTimers.push(setTimeout(function () {
      ui.fade.classList.add("white", "visible");
    }, 1000));
    endingTimers.push(setTimeout(showEnding, 2250));
  }

  let endingStatsShown = false;

  function showEnding() {
    state = "ending";
    transitioning = false;
    activeModal = null;
    releasePointerLock();
    ui.hud.classList.add("hidden");
    ui.objective.classList.remove("visible");
    ui.crosshair.classList.remove("visible");
    ui.ending.classList.remove("hidden");
    ui.endingStats.classList.add("hidden");
    ui.endingCrawl.innerHTML = "";
    D.CRAWL.forEach(function (line, i) {
      const p = document.createElement("p");
      p.textContent = line;
      p.style.animationDelay = (0.7 + i * 2.0) + "s";
      ui.endingCrawl.appendChild(p);
    });
    endingStatsShown = false;
    audio.setRainMood("house", 1.5);
    audio.relief();
    endingTimers.forEach(clearTimeout);
    endingTimers = [];
    endingTimers.push(setTimeout(showEndingStats, (0.7 + D.CRAWL.length * 2.0 + 2.6) * 1000));
    ui.fade.classList.remove("visible");
    endingTimers.push(setTimeout(function () { ui.fade.classList.remove("white"); }, 1300));
  }

  function showEndingStats() {
    if (endingStatsShown) return;
    endingStatsShown = true;
    endingTimers.forEach(clearTimeout);
    endingTimers = [];
    const docIds = D.ITEM_ORDER.filter(function (id) { return D.ITEMS[id].kind === "doc"; });
    const docs = docIds.filter(function (id) { return hasItem(id); }).length;
    const secs = Math.floor(stats.elapsed);
    const acc = stats.shots > 0 ? Math.round((stats.hits / stats.shots) * 100) : 0;
    const rows = [
      ["Time in the house", pad2(Math.floor(secs / 60)) + ":" + pad2(secs % 60)],
      ["Deaths", String(stats.deaths)],
      ["Shots fired", String(stats.shots)],
      ["Shots landed", stats.hits + " (" + acc + "%)"],
      ["Documents found", docs + " / " + docIds.length],
      ["Items found", String(stats.pickups)]
    ];
    ui.statsGrid.innerHTML = rows.map(function (r) {
      return '<div class="stat"><span>' + r[0] + "</span><b>" + r[1] + "</b></div>";
    }).join("");
    ui.endingStats.classList.remove("hidden");
    const content = ui.ending.querySelector(".ending-content");
    if (content) {
      try { content.scrollTo({ top: content.scrollHeight, behavior: "smooth" }); }
      catch (e) { content.scrollTop = content.scrollHeight; }
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Modal management                                                       */
  /* ---------------------------------------------------------------------- */

  let invNotice = "";
  let lockSupported = false;

  function releasePointerLock() {
    if (document.pointerLockElement === canvas) {
      suppressUnlock = true;
      try { document.exitPointerLock(); } catch (e) { suppressUnlock = false; }
    }
  }

  function requestPointerLock() {
    if (!lockSupported || document.pointerLockElement === canvas) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch (e) { /* refused; a click on the canvas will retry */ }
  }

  function initPointerLock() {
    lockSupported = typeof canvas.requestPointerLock === "function";
    document.addEventListener("pointerlockchange", function () {
      const locked = document.pointerLockElement === canvas;
      if (locked) return;
      if (suppressUnlock) { suppressUnlock = false; return; }
      if (state === "playing" && !transitioning) pauseGame();
    });
    document.addEventListener("pointerlockerror", function () {
      if (state === "playing" && lockSupported) toast("Click the screen to look around.", 2.6);
    });
    canvas.addEventListener("click", function () {
      if (state === "playing" && !transitioning && lockSupported && document.pointerLockElement !== canvas) {
        requestPointerLock();
      }
    });
  }

  function openModalBase(kind) {
    if (state !== "playing" || transitioning) return false;
    modalReturn = "playing";
    activeModal = kind;
    state = "modal";
    keysClear();
    mouseRight = false;
    mouseLeft = false;
    hidePrompt();
    ui.crosshair.classList.remove("visible", "aiming", "firing");
    releasePointerLock();
    audio.setTension(0);
    audio.setHeartbeat(0, 0);
    audio.setEnemyAudio(0, 0, 1);
    return true;
  }

  function openInventory() {
    if (state !== "playing") return;
    if (!openModalBase("inventory")) return;
    invNotice = "";
    audio.click();
    renderInventory();
    ui.invModal.classList.remove("hidden");
  }

  function noteModalFromWorldClosed() {
    activeModal = null;
    modalReturn = null;
    state = "playing";
    requestPointerLock();
  }

  function closeActiveModal() {
    if (state !== "modal") return;
    if (activeModal === "note") { closeNoteModal(); return; }
    if (activeModal === "inventory") ui.invModal.classList.add("hidden");
    else if (activeModal === "clock") {
      ui.clockModal.classList.add("hidden");
      clockReturnTimer = 0;
    }
    activeModal = null;
    modalReturn = null;
    state = "playing";
    audio.click();
    requestPointerLock();
  }

  /* ---------------------------------------------------------------------- */
  /* Inventory                                                              */
  /* ---------------------------------------------------------------------- */

  function ownedItemList() {
    const owned = D.ITEM_ORDER.filter(function (id) { return hasItem(id); });
    Object.keys(inventory).forEach(function (id) {
      if (inventory[id] > 0 && owned.indexOf(id) < 0) owned.push(id);
    });
    return owned;
  }

  function renderInventory() {
    const owned = ownedItemList();
    if (!selectedItemId || !hasItem(selectedItemId)) {
      selectedItemId = owned.length ? owned[0] : null;
    }
    ui.invGrid.innerHTML = "";
    const slotCount = 8;
    for (let i = 0; i < slotCount; i++) {
      const id = owned[i];
      const slot = document.createElement("button");
      slot.type = "button";
      if (!id) {
        slot.className = "inv-slot empty";
        slot.tabIndex = -1;
        slot.innerHTML = "<span>·</span>";
      } else {
        const item = D.ITEMS[id];
        const count = inventory[id];
        slot.className = "inv-slot" + (id === selectedItemId ? " selected" : "");
        slot.setAttribute("data-item", id);
        slot.setAttribute("aria-label", item.name);
        const showCount = item.kind === "ammo" || item.kind === "heal" || count > 1;
        slot.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true">' + (D.ICONS[item.icon] || "") + "</svg>" +
          "<span>" + item.name + "</span>" +
          (showCount ? '<span class="inv-count">' + count + "</span>" : "");
        slot.addEventListener("click", function () {
          if (selectedItemId !== id) {
            selectedItemId = id;
            invNotice = "";
            audio.uiMove();
          }
          renderInventory();
        });
      }
      ui.invGrid.appendChild(slot);
    }
    renderInventoryDetail(owned.length);
  }

  function renderInventoryDetail(ownedCount) {
    const id = selectedItemId;
    if (!id || !hasItem(id)) {
      ui.invDetail.innerHTML = '<p class="inventory-empty">' +
        (ownedCount === 0 ? "Your pockets are empty." : "Select an item.") + "</p>";
      return;
    }
    const item = D.ITEMS[id];
    let html = '<div class="inv-detail-icon"><svg viewBox="0 0 32 32" aria-hidden="true">' + (D.ICONS[item.icon] || "") + "</svg></div>";
    html += "<h3>" + item.name + "</h3>";
    html += "<p>" + item.desc + "</p>";
    if (item.kind === "heal") {
      html += '<button type="button" class="inv-action" data-action="use">Use — restore 50 condition</button>';
    } else if (item.kind === "doc") {
      html += '<button type="button" class="inv-action" data-action="read">Read</button>';
    } else if (item.kind === "weapon") {
      html += '<p class="inv-note">Loaded ' + gun.loaded + " / 6 · " + (inventory.ammo || 0) + " rounds in reserve. Right-click to aim, R to reload.</p>";
    } else if (item.kind === "ammo") {
      html += '<p class="inv-note">' + (gun.owned ? "Press R during play to reload the revolver." : "You have nothing to load it into yet.") + "</p>";
    } else if (id === "camera") {
      html += '<p class="inv-note">The counter reads 27. The roll is finished.</p>';
    } else if (item.kind === "key") {
      html += '<p class="inv-note">A key item. It is used automatically where it fits.</p>';
    }
    if (invNotice) html += '<p class="inv-note">' + invNotice + "</p>";
    ui.invDetail.innerHTML = html;
    const btn = ui.invDetail.querySelector(".inv-action");
    if (btn) {
      btn.addEventListener("click", function () {
        const action = btn.getAttribute("data-action");
        if (action === "use") useFirstAid(true);
        else if (action === "read" && item.docId) openNoteModal(item.docId, true);
      });
    }
  }

  function useFirstAid(fromUI) {
    if (!hasItem("firstaid")) {
      if (fromUI) { invNotice = "You have no first aid kits."; renderInventory(); }
      else toast("You have no first aid kits.", 2.4);
      return false;
    }
    if (player.health >= 99.5) {
      if (fromUI) { invNotice = "You are not hurt."; renderInventory(); }
      else toast("You are not hurt.", 2.0);
      return false;
    }
    removeItem("firstaid", 1);
    player.health = Math.min(100, player.health + 50);
    audio.pickup();
    updateHUD();
    if (fromUI) {
      invNotice = "First aid applied. Condition: " + Math.round(player.health) + ".";
      renderInventory();
    } else {
      toast("First aid applied. Condition: " + Math.round(player.health) + ".", 2.6);
      if (activeModal === "inventory") renderInventory();
    }
    return true;
  }

  /* ---------------------------------------------------------------------- */
  /* Notes                                                                  */
  /* ---------------------------------------------------------------------- */

  function readNote(docId, inter, mesh) {
    const note = D.NOTES[docId];
    if (!note) return;
    if (inter) inter.enabled = false;
    if (mesh) mesh.visible = false;
    if (!hasItem(docId)) {
      addItem(docId, 1);
      stats.pickups++;
      updateObjective();
      updateHUD();
    }
    openNoteModal(docId, false);
  }

  function openNoteModal(docId, fromInventory) {
    const note = D.NOTES[docId];
    if (!note) return;
    if (fromInventory) {
      if (activeModal !== "inventory") return;
      ui.invModal.classList.add("hidden");
      activeModal = "note";
      modalReturn = "inventory";
    } else {
      if (!openModalBase("note")) return;
    }
    ui.noteTitle.textContent = note.title;
    ui.noteBody.textContent = note.body;
    ui.noteSignature.textContent = note.signature || "";
    ui.noteModal.classList.remove("hidden");
    audio.paper();
  }

  function closeNoteModal() {
    if (activeModal !== "note") return;
    ui.noteModal.classList.add("hidden");
    audio.click();
    if (modalReturn === "inventory") {
      activeModal = "inventory";
      modalReturn = "playing";
      invNotice = "";
      ui.invModal.classList.remove("hidden");
      renderInventory();
    } else {
      noteModalFromWorldClosed();
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Pause                                                                  */
  /* ---------------------------------------------------------------------- */

  function showPausePanel(which) {
    ui.pauseControls.classList.add("hidden");
    ui.pauseSettings.classList.add("hidden");
    if (which === "controls") ui.pauseControls.classList.remove("hidden");
    else if (which === "settings") ui.pauseSettings.classList.remove("hidden");
  }

  function pauseGame() {
    if (state !== "playing" || transitioning) return;
    state = "paused";
    activeModal = null;
    keysClear();
    mouseRight = false;
    mouseLeft = false;
    hidePrompt();
    releasePointerLock();
    showPausePanel(null);
    ui.pauseMenu.classList.remove("hidden");
    audio.setTension(0);
    audio.setHeartbeat(0, 0);
    audio.setEnemyAudio(0, 0, 1);
  }

  function resumeGame() {
    if (state !== "paused") return;
    ui.pauseMenu.classList.add("hidden");
    state = "playing";
    audio.click();
    audio.resume();
    if (audio.ctx && audio.ctx.state === "suspended") audio.ctx.resume();
    requestPointerLock();
  }

  /* ---------------------------------------------------------------------- */
  /* Player movement and collision                                          */
  /* ---------------------------------------------------------------------- */

  let crouchToggle = false;

  function keysClear() {
    for (const k in keys) keys[k] = false;
  }

  function playerBlocked(level, x, z) {
    const r = 0.27;
    const cols = world.colliders[level];
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (!c.enabled) continue;
      if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
    }
    return false;
  }

  function tryMovePlayer(dx, dz) {
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-6) return 0;
    const steps = Math.max(1, Math.ceil(dist / 0.12));
    const sx = dx / steps, sz = dz / steps;
    let moved = 0;
    for (let s = 0; s < steps; s++) {
      if (!playerBlocked(player.level, player.pos.x + sx, player.pos.z)) {
        player.pos.x += sx;
        moved += Math.abs(sx);
      }
      if (!playerBlocked(player.level, player.pos.x, player.pos.z + sz)) {
        player.pos.z += sz;
        moved += Math.abs(sz);
      }
    }
    return moved;
  }

  function updatePlayer(dt) {
    if (transitioning || flags.ending) {
      player.moving = false;
      player.sprinting = false;
      player.speed = 0;
      player.invuln = Math.max(0, player.invuln - dt);
      return;
    }
    player.invuln = Math.max(0, player.invuln - dt);
    player.crouching = !!crouchToggle || !!(keys.ControlLeft || keys.ControlRight);

    let ix = 0, iz = 0;
    if (keys.KeyW || keys.ArrowUp) iz += 1;
    if (keys.KeyS || keys.ArrowDown) iz -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
    const inputLen = Math.hypot(ix, iz);
    const aiming = gun.aimBlend > 0.4 && gun.owned;
    player.sprinting = (keys.ShiftLeft || keys.ShiftRight) && iz > 0 && !player.crouching && !aiming && !gun.reloading && inputLen > 0;

    let maxSpeed = 2.9;
    if (player.crouching) maxSpeed = 1.5;
    else if (player.sprinting) maxSpeed = 4.4;
    if (aiming) maxSpeed *= 0.55;
    if (gun.reloading) maxSpeed *= 0.78;

    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    let wx = 0, wz = 0;
    if (inputLen > 0) {
      const nx = ix / inputLen, nz = iz / inputLen;
      wx = fx * nz + rx * nx;
      wz = fz * nz + rz * nx;
    }
    const targetSpeed = inputLen > 0 ? maxSpeed : 0;
    player.speed += (targetSpeed - player.speed) * Math.min(1, (inputLen > 0 ? 11 : 15) * dt);
    if (player.speed < 0.02) player.speed = 0;

    let moved = 0;
    if (player.speed > 0.01 && inputLen > 0) {
      moved = tryMovePlayer(wx * player.speed * dt, wz * player.speed * dt);
    }
    player.pos.y = groundY(player.level);
    player.moving = moved > 0.0005 && inputLen > 0;

    const targetCrouch = player.crouching ? 1 : 0;
    player.crouchBlend += (targetCrouch - player.crouchBlend) * Math.min(1, 10 * dt);

    if (player.moving) {
      player.bobT += dt * (player.sprinting ? 11.4 : (player.crouching ? 6.0 : 8.2));
      const ampTarget = player.sprinting ? 1.35 : (player.crouching ? 0.45 : 0.9);
      player.bobAmp += (ampTarget - player.bobAmp) * Math.min(1, 8 * dt);
    } else {
      player.bobAmp += (0 - player.bobAmp) * Math.min(1, 8 * dt);
    }

    const stepLen = player.crouching ? 0.8 : (player.sprinting ? 1.28 : 0.96);
    if (player.moving) {
      player.stepT += moved;
      if (player.stepT >= stepLen) {
        player.stepT = 0;
        const surface = player.level === "basement" ? "concrete" : "wood";
        const gain = player.crouching ? 0.34 : (player.sprinting ? 1.15 : 0.8);
        audio.footstep(surface, gain);
        let noiseR = player.crouching ? 1.3 : (player.sprinting ? 8.4 : 3.6);
        if (aiming) noiseR *= 0.7;
        if (enemy) enemy.hearNoise(player.level, player.pos.x, player.pos.z, noiseR);
      }
    } else {
      player.stepT = Math.min(player.stepT, stepLen * 0.65);
    }

    // Never overlap the Mourner
    if (enemy && enemy.active && enemy.level === player.level) {
      const dx = player.pos.x - enemy.x, dz = player.pos.z - enemy.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.72 && d > 0.001) {
        const nx = player.pos.x + (dx / d) * (0.72 - d);
        const nz = player.pos.z + (dz / d) * (0.72 - d);
        if (!playerBlocked(player.level, nx, player.pos.z)) player.pos.x = nx;
        if (!playerBlocked(player.level, player.pos.x, nz)) player.pos.z = nz;
      }
    }
  }

  function updateCamera(dt) {
    const eye = lerp(1.62, 0.98, player.crouchBlend);
    const bobY = Math.sin(player.bobT) * 0.028 * player.bobAmp;
    const bobX = Math.cos(player.bobT * 0.5) * 0.02 * player.bobAmp;
    shake = Math.max(0, shake - dt * 1.9);
    const shX = (Math.random() * 2 - 1) * shake * 0.03;
    const shY = (Math.random() * 2 - 1) * shake * 0.03;
    const rxv = Math.cos(player.yaw), rzv = -Math.sin(player.yaw);
    camera.position.set(
      player.pos.x + rxv * bobX,
      groundY(player.level) + eye + bobY,
      player.pos.z + rzv * bobX
    );
    camera.rotation.y = player.yaw + shX * 0.4;
    camera.rotation.x = clamp(player.pitch + gun.recoilPitch, -1.45, 1.45) + shY * 0.4;
    camera.rotation.z = shX * 0.25;

    const fovTarget = 72 - 16 * gun.aimBlend;
    if (Math.abs(camera.fov - fovTarget) > 0.02) {
      gun.fov = lerp(gun.fov, fovTarget, Math.min(1, dt * 11));
      camera.fov = gun.fov;
      camera.updateProjectionMatrix();
    }
  }

  function toggleFlashlight() {
    if (battery <= 0) {
      flashOn = false;
      audio.click();
      toast("The flashlight is dead. Find a battery.", 2.4);
      return;
    }
    flashOn = !flashOn;
    audio.click();
  }

  function updateFlashlight(dt) {
    if (flashOn && battery > 0) {
      battery = Math.max(0, battery - dt * 0.2);
      if (battery <= 0) {
        flashOn = false;
        audio.click();
        toast("The flashlight sputters and dies.", 2.8);
      }
    }
    let intensity = 0;
    if (flashOn && battery > 0) {
      intensity = 2.75;
      if (battery < 15) {
        const n = Math.sin(time * 31) * Math.sin(time * 13.7) * Math.sin(time * 5.1);
        const sput = n > 0.33 ? 0.18 : 1;
        intensity *= sput * (0.84 + 0.16 * Math.sin(time * 47));
      }
      if (enemy && enemy.active && enemy.level === player.level && enemy.state === "chase" && enemy.mode === "rage") {
        // Storm-light stutter while hunted in the cellar
        intensity *= 0.9 + 0.1 * Math.sin(time * 23);
      }
    }
    if (flashlight) flashlight.intensity = intensity;
  }

  /* ---------------------------------------------------------------------- */
  /* Revolver                                                               */
  /* ---------------------------------------------------------------------- */

  function startReload() {
    if (!gun.owned || gun.reloading || transitioning) return;
    if (gun.loaded >= 6) return;
    if ((inventory.ammo || 0) <= 0) {
      audio.click();
      return;
    }
    gun.reloading = true;
    gun.reloadT = 0;
    audio.reload();
  }

  function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
    const lx = ox - cx, ly = oy - cy, lz = oz - cz;
    const b = lx * dx + ly * dy + lz * dz;
    const c = lx * lx + ly * ly + lz * lz - r * r;
    const disc = b * b - c;
    if (disc < 0) return -1;
    const t = -b - Math.sqrt(disc);
    return t > 0.05 ? t : -1;
  }

  function spawnPuff(pos, color, size, additive) {
    const mat = new T.SpriteMaterial({
      map: world.tex.glow, color: color === undefined ? 0x9a8f7d : color,
      transparent: true, opacity: 0.8, depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending
    });
    const sp = new T.Sprite(mat);
    sp.position.copy(pos);
    const s = size || 0.2;
    sp.scale.set(s, s, 1);
    scene.add(sp);
    puffs.push({ sprite: sp, mat: mat, life: 0, dur: 0.32, baseSize: s });
  }

  function fireGun() {
    if (!gun.owned || transitioning || flags.ending) return;
    if (gun.reloading || gun.cooldown > 0) return;
    if (gun.loaded <= 0) {
      if ((inventory.ammo || 0) > 0) { startReload(); return; }
      gun.cooldown = 0.3;
      audio.dryFire();
      return;
    }
    gun.loaded--;
    gun.cooldown = 0.42;
    gun.kick = 1;
    gun.recoilPitch = Math.min(0.12, gun.recoilPitch + 0.052);
    gun.muzzleT = 0.065;
    gun.fireClassT = 0.14;
    shake = Math.max(shake, 0.3);
    stats.shots++;
    audio.gunshot();
    if (muzzleSprite) {
      muzzleSprite.material.opacity = 0.95;
      muzzleSprite.material.rotation = Math.random() * Math.PI * 2;
      const sc = 0.3 + Math.random() * 0.16;
      muzzleSprite.scale.set(sc, sc, 1);
    }
    ui.crosshair.classList.add("firing");
    if (enemy) enemy.hearNoise(player.level, player.pos.x, player.pos.z, 24, { gunshot: true });
    fireRay();
    updateHUD();
  }

  function fireRay() {
    const origin = camera.position;
    const sY = Math.sin(player.yaw), cY = Math.cos(player.yaw);
    const sP = Math.sin(player.pitch), cP = Math.cos(player.pitch);
    const fx = -sY * cP, fy = sP, fz = -cY * cP;
    const rx = cY, rz = -sY;
    const ux = sY * sP, uy = cP, uz = cY * sP;
    const movingPenalty = player.moving ? 0.012 : 0;
    const spread = lerp(0.026, 0.004, gun.aimBlend) + movingPenalty - (player.crouching ? 0.007 : 0);
    const ox = (Math.random() * 2 - 1) * spread + (Math.random() * 2 - 1) * spread * 0.35;
    const oy = (Math.random() * 2 - 1) * spread + (Math.random() * 2 - 1) * spread * 0.35;
    let dx = fx + rx * ox + ux * oy;
    let dy = fy + uy * oy;
    let dz = fz + rz * ox + uz * oy;
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl; dy /= dl; dz /= dl;

    // Distance to architecture
    raycaster.set(origin, tmpV1.set(dx, dy, dz));
    raycaster.far = 40;
    let wallDist = Infinity;
    const hits = raycaster.intersectObjects(world.wallMeshes, false);
    if (hits.length > 0) wallDist = hits[0].distance;

    // Distance to the Mourner
    let enemyDist = Infinity;
    let hitSphere = null;
    if (enemy && enemy.active && enemy.level === player.level) {
      const spheres = enemy.getHitSpheres();
      for (let i = 0; i < spheres.length; i++) {
        const s = spheres[i];
        const t = raySphere(origin.x, origin.y, origin.z, dx, dy, dz, s.x, s.y, s.z, s.r);
        if (t > 0 && t < enemyDist) { enemyDist = t; hitSphere = s; }
      }
    }

    if (hitSphere && enemyDist < wallDist) {
      stats.hits++;
      const big = enemy.registerHit(player.pos.x, player.pos.z);
      spawnPuff(tmpV2.set(origin.x + dx * enemyDist, origin.y + dy * enemyDist, origin.z + dz * enemyDist), 0x08080a, 0.26);
      return;
    }
    if (wallDist < Infinity) {
      const px = origin.x + dx * (wallDist - 0.03);
      const py = origin.y + dy * (wallDist - 0.03);
      const pz = origin.z + dz * (wallDist - 0.03);
      spawnPuff(tmpV2.set(px, py, pz), 0xb7a88d, 0.2);
    }
  }

  function updateGun(dt) {
    if (gun.cooldown > 0) gun.cooldown -= dt;
    if (gun.fireClassT > 0) {
      gun.fireClassT -= dt;
      if (gun.fireClassT <= 0) ui.crosshair.classList.remove("firing");
    }
    if (gun.muzzleT > 0) {
      gun.muzzleT -= dt;
      const m = clamp(gun.muzzleT / 0.065, 0, 1);
      if (muzzleSprite) muzzleSprite.material.opacity = 0.95 * m;
      if (muzzleLight) muzzleLight.intensity = 2.9 * m;
      if (gun.muzzleT <= 0) {
        if (muzzleSprite) muzzleSprite.material.opacity = 0;
        if (muzzleLight) muzzleLight.intensity = 0;
      }
    }
    if (gun.reloading) {
      gun.reloadT += dt;
      if (gun.reloadT >= gun.reloadDur) {
        gun.reloading = false;
        gun.reloadT = 0;
        const need = 6 - gun.loaded;
        const reserve = inventory.ammo || 0;
        const take = Math.min(need, reserve);
        if (take > 0) {
          gun.loaded += take;
          removeItem("ammo", take);
        }
        audio.shellDrop();
        updateHUD();
      }
    }
    if (gun.owned) {
      const aimTarget = (mouseRight && !gun.reloading && state === "playing" && !transitioning) ? 1 : 0;
      gun.aimBlend += (aimTarget - gun.aimBlend) * Math.min(1, dt * 11);
    } else {
      gun.aimBlend = 0;
    }
    gun.kick = Math.max(0, gun.kick - dt * 6.2);
    gun.recoilPitch *= Math.max(0, 1 - dt * 10);
    gun.swayX *= Math.max(0, 1 - dt * 8.5);
    gun.swayY *= Math.max(0, 1 - dt * 8.5);
    gun.swayX = clamp(gun.swayX, -0.028, 0.028);
    gun.swayY = clamp(gun.swayY, -0.028, 0.028);

    if (!gunGroup || !gunGroup.visible) return;
    const ab = gun.aimBlend;
    const bobAmt = player.bobAmp;
    const bx = Math.sin(player.bobT * 0.5) * 0.011 * bobAmt * (1 - ab * 0.75);
    const by = Math.abs(Math.cos(player.bobT * 0.5)) * 0.013 * bobAmt * (1 - ab * 0.75);
    let rk = 0;
    if (gun.reloading) rk = Math.sin(clamp(gun.reloadT / gun.reloadDur, 0, 1) * Math.PI);
    const px = lerp(0.235, 0.0, ab) + bx + gun.swayX;
    const py = lerp(-0.22, -0.128, ab) - by + gun.swayY - rk * 0.17 + ab * Math.sin(time * 1.6) * 0.004;
    const pz = lerp(-0.43, -0.32, ab) + gun.kick * 0.085;
    gunGroup.position.set(px, py, pz);
    gunGroup.rotation.set(
      -gun.kick * 0.42 - rk * 0.5,
      0.05 * (1 - ab) + gun.swayX * 0.7,
      rk * 0.6 + gun.swayX * 0.4
    );
    const cyl = gunGroup.userData.cylinder;
    if (cyl) {
      if (gun.reloading) cyl.rotation.y += dt * 9;
      else cyl.rotation.y = 0;
    }
  }

  function updatePuffs(dt) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life += dt;
      const k = clamp(p.life / p.dur, 0, 1);
      p.mat.opacity = (1 - k) * 0.8;
      const s = p.baseSize * (1 + k * 1.3);
      p.sprite.scale.set(s, s, 1);
      if (k >= 1) {
        scene.remove(p.sprite);
        p.mat.dispose();
        puffs.splice(i, 1);
      }
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Damage, death and respawn                                              */
  /* ---------------------------------------------------------------------- */

  function damagePlayer(amount) {
    if (state !== "playing" || transitioning || flags.ending) return;
    if (player.invuln > 0) return;
    player.health = Math.max(0, player.health - amount);
    player.invuln = 0.4;
    audio.playerHurt();
    shake = Math.max(shake, 0.9);
    damageTimer = 0.45;
    ui.damage.classList.add("hit");
    updateHUD();
    if (player.health <= 0) die();
    else if (player.health < 32) toast("You're badly hurt. Use a first aid kit — press H.", 2.8);
  }

  function die() {
    if (state === "dead" || state === "ending") return;
    state = "dead";
    stats.deaths++;
    deathTimer = 0.9;
    deathFall = 0;
    mouseLeft = false;
    keysClear();
    mouseRight = false;
    releasePointerLock();
    hidePrompt();
    ui.crosshair.classList.remove("visible", "aiming", "firing");
    audio.setEnemyAudio(0, 0, 1);
    audio.setTension(0);
    audio.setHeartbeat(0, 0);
    audio.deathToll();
    if (enemy) enemy.despawn();
    ui.deathMessage.textContent = D.DEATH_LINES[Math.floor(Math.random() * D.DEATH_LINES.length)];
    ui.hud.classList.add("hidden");
    ui.death.classList.remove("hidden");
  }

  function houseSpawnFarFrom(x, z) {
    const pts = [[6.6, 6.6], [3.4, 5.0], [3.2, 12.6], [12, 3.0], [16.4, 5.0], [21.4, 5.2], [12, 13.6], [6.2, 13.8]];
    let best = pts[0], far = -1;
    for (let i = 0; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - x, pts[i][1] - z) + Math.random() * 2.5;
      if (d > far) { far = d; best = pts[i]; }
    }
    return { x: best[0], z: best[1] };
  }

  function respawn() {
    if (state !== "dead") return;
    ui.death.classList.add("hidden");
    ui.hud.classList.remove("hidden");
    player.level = checkpoint.level;
    player.pos.set(checkpoint.x, groundY(checkpoint.level), checkpoint.z);
    player.yaw = checkpoint.yaw;
    player.pitch = 0;
    player.health = 60;
    player.invuln = 2.8;
    player.speed = 0;
    player.crouchBlend = 0;
    player.crouching = false;
    player.bobAmp = 0;
    crouchToggle = false;
    gun.reloading = false;
    gun.reloadT = 0;
    gun.cooldown = 0.4;
    gun.aimBlend = 0;
    gun.recoilPitch = 0;
    gun.kick = 0;
    if (muzzleSprite) muzzleSprite.material.opacity = 0;
    if (muzzleLight) muzzleLight.intensity = 0;
    mouseRight = false;
    mouseLeft = false;
    keysClear();
    damageTimer = 0;
    deathFall = 0;
    ui.damage.classList.remove("hit");
    shake = 0;
    if (enemy) {
      enemy.despawn();
      if (flags.inBasement && flags.cameraTaken) {
        const P = world.positions.enemySpawnBasement;
        enemy.spawn("basement", P.x, P.z, "rage", "chase");
        enemy.spawnGrace = 2.6;
        enemy.spawnRise = 0.6;
      } else if (flags.powerOn && !flags.inBasement) {
        const far = houseSpawnFarFrom(player.pos.x, player.pos.z);
        enemy.spawn("house", far.x, far.z, "stalk", "patrol");
        enemy.spawnGrace = 2.2;
        enemy.spawnRise = 0.6;
      }
    }
    state = "playing";
    updateHUD();
    updateObjective();
    ui.fade.classList.add("visible");
    setTimeout(function () { ui.fade.classList.remove("visible"); }, 260);
    toast("You wake with a gasp. The house is not done with you.", 3.2);
    requestPointerLock();
  }

  /* ---------------------------------------------------------------------- */
  /* The Mourner — wiring callbacks and per-frame audio                     */
  /* ---------------------------------------------------------------------- */

  const promptKeyEl = $("prompt-key");

  function createEnemy() {
    enemy = new window.Mourner(scene, world, {
      onStep: function (x, z, side, level) {
        if (state !== "playing") return;
        const same = level === player.level;
        const dist = Math.hypot(x - player.pos.x, z - player.pos.z);
        const gain = same ? clamp(1.05 - dist * 0.08, 0.1, 1.0) : 0.13;
        audio.enemyStep(same && dist < 13 ? panFor(x, z) : 0, gain);
      },
      onAttack: function (dmg, e) {
        if (state !== "playing") return;
        if (player.invuln > 0) return;
        shake = Math.max(shake, 1.15);
        damagePlayer(dmg);
      },
      onGrowl: function (e, chasing) {
        if (state !== "playing") return;
        const pan = panFor(e.x, e.z);
        if (chasing) audio.enemyScreech(pan);
        else audio.enemyGrowl(pan);
      },
      onWindup: function (e) {
        if (state !== "playing") return;
        audio.enemyScreech(panFor(e.x, e.z));
        shake = Math.max(shake, 0.3);
      },
      onHit: function (e, big) {
        const pan = panFor(e.x, e.z);
        audio.enemyHit(pan);
        if (big) {
          audio.enemyStagger(pan);
          shake = Math.max(shake, 0.5);
          toast(e.mode === "rage" ? "It drops to one knee, clutching its face. RUN." : "It doubles over, shuddering. Move — now.", 2.8);
        }
      },
      onStagger: function (e) { /* sound handled in onHit */ },
      onSpotted: function (e) {
        audio.stinger(panFor(e.x, e.z));
        shake = Math.max(shake, 0.35);
        if (e.mode !== "rage") toast("It has seen you.", 2.2);
      },
      onAlert: function (e) {
        audio.whisper(panFor(e.x, e.z));
      }
    });
  }

  function updateEnemy(dt) {
    if (!enemy) return;
    const ctx = {
      playerLevel: player.level,
      playerPos: player.pos,
      flashOn: flashOn && battery > 0,
      crouch: player.crouchBlend > 0.5
    };
    enemy.update(dt, time, ctx);

    if (enemy.active && enemy.level === player.level && !flags.ending) {
      const dx = player.pos.x - enemy.x, dz = player.pos.z - enemy.z;
      const dist = Math.hypot(dx, dz);
      const pan = panFor(enemy.x, enemy.z);
      const chase = enemy.state === "chase" || enemy.windup > 0;
      const near = clamp(1 - dist / 15, 0, 1);
      const baseGain = enemy.mode === "rage" ? 0.26 : 0.19;
      const gain = clamp(near * baseGain + (chase ? 0.055 * clamp(1 - dist / 10, 0, 1) : 0), 0.02, 0.42);
      audio.setEnemyAudio(gain, pan, enemy.mode === "rage" ? 0.86 : 1.0);
      let tension = 0.1;
      if (enemy.state === "alert" || enemy.state === "search") tension = 0.38;
      if (chase) tension = enemy.mode === "rage" ? 0.8 + 0.2 * near : 0.6 + 0.32 * clamp(1 - dist / 10, 0, 1);
      audio.setTension(tension);
      const lowHp = clamp((60 - player.health) / 60, 0, 1);
      if (chase || lowHp > 0.25) {
        const bpm = 64 + lowHp * 26 + (chase ? 28 + clamp(1 - dist / 8, 0, 1) * 16 : 0);
        audio.setHeartbeat(bpm, 0.2 + (chase ? 0.12 : 0) + lowHp * 0.08);
      } else {
        audio.setHeartbeat(0, 0);
      }
    } else {
      audio.setEnemyAudio(0, 0, 1);
      audio.setTension(flags.inBasement ? 0.16 : 0.06);
      const lowHp = clamp((42 - player.health) / 42, 0, 1);
      if (lowHp > 0.05) audio.setHeartbeat(62, 0.14 + lowHp * 0.1);
      else audio.setHeartbeat(0, 0);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Interaction detection                                                  */
  /* ---------------------------------------------------------------------- */

  const forwardVec = new T.Vector3();
  const toTargetVec = new T.Vector3();

  function updateInteractables() {
    if (state !== "playing" || transitioning || flags.ending) {
      currentInteractable = null;
      hidePrompt();
      return;
    }
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const sY = Math.sin(player.yaw), cY = Math.cos(player.yaw);
    const sP = Math.sin(player.pitch), cP = Math.cos(player.pitch);
    forwardVec.set(-sY * cP, sP, -cY * cP);
    let best = null;
    let bestScore = 0.2;
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      if (it.enabled === false) continue;
      if (it.level !== player.level) continue;
      const pdx = it.pos.x - player.pos.x, pdz = it.pos.z - player.pos.z;
      const reach = it.radius || 1.8;
      if (pdx * pdx + pdz * pdz > reach * reach) continue;
      toTargetVec.set(it.pos.x - cx, it.pos.y - cy, it.pos.z - cz);
      const vd = toTargetVec.length();
      if (vd < 0.001) continue;
      toTargetVec.multiplyScalar(1 / vd);
      const dot = toTargetVec.dot(forwardVec);
      if (dot < 0.42) continue;
      // Wall occlusion — furniture does not block reaching, brick does.
      if (vd > 0.85) {
        raycaster.set(camera.position, toTargetVec);
        raycaster.far = vd - 0.24;
        const hits = raycaster.intersectObjects(world.wallMeshes, false);
        raycaster.far = 40;
        if (hits.length > 0) continue;
      }
      const dist = Math.sqrt(pdx * pdx + pdz * pdz);
      const score = dot * 1.9 - dist * 0.2 - (vd > 1.9 ? 0.15 : 0);
      if (score > bestScore) { bestScore = score; best = it; }
    }
    currentInteractable = best;
    if (best) {
      const label = typeof best.prompt === "function" ? best.prompt() : best.prompt;
      if (ui.promptText.textContent !== label) ui.promptText.textContent = label;
      if (promptKeyEl && promptKeyEl.textContent !== "E") promptKeyEl.textContent = "E";
      ui.prompt.classList.remove("hidden");
    } else {
      hidePrompt();
    }
  }

  function doInteract() {
    if (state !== "playing" || transitioning || !currentInteractable) return;
    const it = currentInteractable;
    if (it.enabled === false) return;
    if (typeof it.action === "function") it.action();
  }

  /* ---------------------------------------------------------------------- */
  /* Atmosphere: flicker, fire, dust, lightning, rain, grain                */
  /* ---------------------------------------------------------------------- */

  const flameRefs = [];
  let pendRef = null;
  let grainCtx = null;
  let grainData = null;
  let grainT = 0;
  const GRAIN_W = 160, GRAIN_H = 90;

  function initAmbientRefs() {
    flameRefs.length = 0;
    const pushFlame = function (mesh, speed, amp) {
      if (!mesh) return;
      flameRefs.push({
        mesh: mesh, sx: mesh.scale.x, sy: mesh.scale.y, sz: mesh.scale.z,
        phase: Math.random() * 6.28, speed: speed || rand(8, 12), ampA: amp || 0.2
      });
    };
    const fire = world.props.fire;
    if (fire && fire.flames) {
      fire.flames.forEach(function (m, i) { pushFlame(m, 8.5 + i * 1.6, i === 3 ? 0.3 : 0.2); });
    }
    const bf = world.props.basementFlames;
    if (bf && bf.length) {
      bf.forEach(function (pair) {
        pushFlame(pair.flame, rand(8, 13), 0.22);
        pushFlame(pair.core, rand(9, 14), 0.16);
      });
    }
    pendRef = world.props.clockPendulum || null;

    ui.grain.width = GRAIN_W;
    ui.grain.height = GRAIN_H;
    grainCtx = ui.grain.getContext("2d");
    grainData = grainCtx.createImageData(GRAIN_W, GRAIN_H);
  }

  function updateFlickers() {
    const list = world.flickers;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      const light = f.light;
      if (!f.enabled) {
        if (light.intensity !== 0) light.intensity = 0;
        continue;
      }
      let mult = 1;
      if (f.style === "fire") {
        mult = 0.8 + 0.14 * Math.sin(time * f.speed + f.phase) +
          0.1 * Math.sin(time * f.speed * 2.3 + f.phase * 1.7) +
          0.06 * Math.sin(time * f.speed * 5.1 + f.phase * 0.6);
        mult = clamp(mult, f.min, f.max);
      } else if (f.style === "flicker") {
        const s = time * f.speed + f.phase;
        const n = Math.sin(s) * 0.5 + Math.sin(s * 2.17 + 1.3) * 0.3 + Math.sin(s * 0.53) * 0.2;
        mult = 0.76 + 0.24 * n;
        // electrical drop-outs
        const cell = Math.floor(time * f.speed * 0.45 + f.phase * 3.1);
        const h = (Math.abs(Math.sin(cell * 12.9898 + f.phase * 78.233) * 43758.5453)) % 1;
        if (h < 0.085) mult *= 0.3 + h * 4.5;
        mult = clamp(mult, f.min, f.max);
      } else {
        mult = clamp(1, f.min, f.max);
      }
      if (f.powered && powerSurge > 0) {
        const st = Math.sin(time * 97 + i * 13) * Math.sin(time * 41 + i * 0.7);
        mult *= st > 0.22 ? 1.3 : (st < -0.3 ? 0.1 : 0.78);
      }
      light.intensity = f.base * mult;
    }
  }

  function updateFlames() {
    for (let i = 0; i < flameRefs.length; i++) {
      const f = flameRefs[i];
      const t = time * f.speed + f.phase;
      const sy = 1 + Math.sin(t) * f.ampA + Math.sin(t * 2.63 + 1.1) * f.ampA * 0.45;
      f.mesh.scale.set(
        f.sx * (1 + Math.sin(t * 1.4 + 0.7) * 0.12),
        f.sy * Math.max(0.35, sy),
        f.sz * (1 + Math.cos(t * 1.7) * 0.12)
      );
      f.mesh.rotation.z = Math.sin(t * 0.83) * 0.09;
      f.mesh.rotation.x = Math.cos(t * 1.07) * 0.07;
    }
  }

  function updatePendulum() {
    if (!pendRef) return;
    const amp = flags.clockSolved ? 0.15 : 0.095;
    pendRef.rotation.x = Math.sin(time * 2.35) * amp;
  }

  function updateGlows() {
    const gs = world.glows;
    for (let i = 0; i < gs.length; i++) {
      const g = gs[i];
      const parent = g.sprite.parent;
      if (parent && parent.visible === false) continue;
      g.mat.opacity = 0.15 + 0.095 * (0.5 + 0.5 * Math.sin(time * 2.3 + g.phase)) +
        0.025 * Math.sin(time * 8.7 + g.phase * 2.1);
    }
  }

  function updateDust(dt) {
    const clouds = world.dust;
    for (let c = 0; c < clouds.length; c++) {
      const d = clouds[c];
      const pos = d.positions, seeds = d.seeds, n = d.count, b = d.bounds;
      const minX = b[0], minY = b[1], minZ = b[2], maxX = b[3], maxY = b[4], maxZ = b[5];
      for (let i = 0; i < n; i++) {
        const s = seeds[i];
        const ix = i * 3;
        pos[ix] += (Math.sin(time * 0.31 + s) * 0.07 + 0.03) * dt;
        pos[ix + 1] += (Math.cos(time * 0.43 + s * 1.3) * 0.05 - 0.012) * dt;
        pos[ix + 2] += (Math.sin(time * 0.27 + s * 0.7) * 0.07) * dt;
        if (pos[ix] < minX) pos[ix] = maxX; else if (pos[ix] > maxX) pos[ix] = minX;
        if (pos[ix + 1] < minY) pos[ix + 1] = maxY; else if (pos[ix + 1] > maxY) pos[ix + 1] = minY;
        if (pos[ix + 2] < minZ) pos[ix + 2] = maxZ; else if (pos[ix + 2] > maxZ) pos[ix + 2] = minZ;
      }
      d.attr.needsUpdate = true;
    }
  }

  function updateGrain(dt) {
    if (!grainCtx || !grainData) return;
    const lowHp = clamp((50 - player.health) / 50, 0, 1);
    ui.grain.style.opacity = (0.05 + lowHp * 0.045 + (flags.inBasement ? 0.008 : 0)).toFixed(3);
    if (dt <= 0) return;
    grainT -= dt;
    if (grainT > 0) return;
    grainT = 1 / 14;
    const d = grainData.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    grainCtx.putImageData(grainData, 0, 0);
  }

  function updateWindows(flashAmt) {
    world.tex.rainGlass.offset.y = (time * 0.19) % 1;
    world.tex.rainGlass.offset.x = Math.sin(time * 0.31) * 0.012;
    const win = world.windows;
    for (let i = 0; i < win.length; i++) {
      const w = win[i];
      if (!w.glassMat) continue;
      w.glassMat.emissiveIntensity = (w.baseEmissive || 0) + flashAmt * 1.7;
      if (w.rainMat) w.rainMat.opacity = clamp(0.52 + flashAmt * 0.35, 0, 1);
    }
  }

  function updateLightning(dt) {
    let flash = 0;
    const active = state === "playing" || state === "modal" || state === "loading" ||
      state === "title" || state === "intro" || state === "ending";
    if (lightning.t >= 0) {
      lightning.t += dt;
      const pulses = lightning.pulses;
      for (let i = 0; i < pulses.length; i++) {
        const p = pulses[i];
        if (lightning.t >= p.t && lightning.t <= p.t + p.dur) {
          const k = (lightning.t - p.t) / p.dur;
          const val = Math.sin(k * Math.PI) * p.i;
          if (val > flash) flash = val;
        }
      }
      if (lightning.t > lightning.duration) {
        lightning.t = -1;
        lightning.pulses = [];
        flash = 0;
      }
    } else {
      lightning.timer -= dt;
      if (lightning.timer <= 0) {
        lightning.timer = rand(10, 24);
        if (active && player.level === "house" && state !== "dead") {
          lightning.t = 0;
          lightning.duration = 0.78;
          const strength = rand(0.55, 1.0);
          lightning.strength = strength;
          lightning.pulses = [{ t: 0, dur: 0.055 + Math.random() * 0.03, i: 0.72 + Math.random() * 0.28 }];
          if (Math.random() < 0.6) lightning.pulses.push({ t: 0.1 + Math.random() * 0.04, dur: 0.045, i: 0.5 });
          lightning.pulses.push({ t: 0.2 + Math.random() * 0.05, dur: 0.15 + Math.random() * 0.08, i: strength });
          audio.thunder(rand(0.5, 1.7), strength * (settings.reducedFlash ? 0.45 : 1));
        } else if (active && player.level === "basement") {
          audio.thunder(rand(0.4, 1.2), 0.22);
        }
      }
    }
    const reduce = settings.reducedFlash ? 0.2 : 1;
    const amt = flash * lightning.strength * reduce * (player.level === "basement" ? 0.3 : 1);
    if (world.lightning) world.lightning.intensity = amt * 2.9;
    if (world.ambient) world.ambient.intensity = 0.34 + amt * 0.6;
    if (world.moon) world.moon.intensity = 0.16 + amt * 0.9;
    return amt;
  }

  function updateAmbient(dt) {
    updateFlickers();
    updateFlames();
    updatePendulum();
    if (dt > 0) {
      const flash = updateLightning(dt);
      updateWindows(flash);
      updateDust(dt);
      updatePuffs(dt);
      if (damageTimer > 0) {
        damageTimer -= dt;
        if (damageTimer <= 0) ui.damage.classList.remove("hit");
      }
    } else {
      updateWindows(0);
    }
    updateGlows();
    updateGrain(dt);
  }

  /* ---------------------------------------------------------------------- */
  /* State transitions                                                      */
  /* ---------------------------------------------------------------------- */

  let mouseLeft = false;
  let deathFall = 0;

  function updateTitleCamera() {
    camera.position.set(12 + Math.sin(time * 0.11) * 0.18, 1.64 + Math.sin(time * 0.23) * 0.03, 18.55);
    camera.rotation.set(
      -0.02 + Math.sin(time * 0.19) * 0.012,
      Math.sin(time * 0.16) * 0.055 + Math.sin(time * 0.13) * 0.04,
      Math.sin(time * 0.09) * 0.008
    );
  }

  function showTitle() {
    state = "title";
    ui.loading.classList.add("hidden");
    ui.title.classList.remove("hidden");
    ui.titleControls.classList.add("hidden");
    ui.titleSettings.classList.add("hidden");
    ui.hud.classList.add("hidden");
    ui.objective.classList.remove("visible");
    ui.crosshair.classList.remove("visible", "aiming", "firing");
    camera.fov = 66;
    camera.updateProjectionMatrix();
    if (gunGroup) gunGroup.visible = false;
    updateTitleCamera();
    audio.setRainMood("title", 0.8);
    audio.setTension(0);
  }

  function beginFromTitle() {
    if (state !== "title") return;
    try { audio.init(); audio.resume(); } catch (err) { console.warn(err); }
    applySettings();
    audio.setRainMood("title", 1.2);
    audio.titleMotif();
    ui.titleControls.classList.add("hidden");
    ui.titleSettings.classList.add("hidden");
    ui.title.classList.add("hidden");
    ui.intro.classList.remove("hidden");
    state = "intro";
    // restart the intro CSS animations cleanly
    const animated = ui.intro.querySelectorAll(".intro-line, .intro-btn, .text-btn");
    for (let i = 0; i < animated.length; i++) {
      animated[i].style.animation = "none";
      void animated[i].offsetWidth;
      animated[i].style.animation = "";
    }
  }

  function startGameFromIntro() {
    if (state !== "intro") return;
    ui.intro.classList.add("hidden");
    startNewGame();
  }

  function startNewGame() {
    state = "playing";
    const P = world.positions.start;
    player.level = "house";
    player.pos.set(P.x, 0, P.z);
    player.yaw = 0;
    player.pitch = 0;
    player.health = 100;
    player.crouchBlend = 0;
    player.crouching = false;
    player.sprinting = false;
    player.moving = false;
    player.bobT = 0;
    player.bobAmp = 0;
    player.stepT = 0;
    player.invuln = 1.2;
    player.speed = 0;
    crouchToggle = false;
    checkpoint.level = "house";
    checkpoint.x = P.x;
    checkpoint.z = P.z;
    checkpoint.yaw = 0;
    camera.fov = 72;
    gun.fov = 72;
    camera.updateProjectionMatrix();
    updateCamera(0.016);
    ui.hud.classList.remove("hidden");
    ui.crosshair.classList.add("visible");
    ui.objective.classList.remove("visible");
    currentObjective = "";
    updateHUD();
    updateObjective();
    scene.fog.density = 0.032;
    scene.fog.color.set(0x05070a);
    try { audio.init(); audio.resume(); } catch (err) { console.warn(err); }
    applySettings();
    audio.setPower(false);
    audio.setRainMood("house", 2.6);
    requestPointerLock();
    toast("The door clicks shut behind you. The hall smells of rain and old candles.", 4.8);
    schedule(8.0, function () {
      if (state === "playing" && player.level === "house") audio.whisper(rand(-0.7, 0.7));
    });
    schedule(22.0, function () {
      if (state === "playing" && player.level === "house" && !flags.powerOn) {
        audio.thump(rand(-0.5, 0.5), 0.7);
      }
    });
  }

  function abandonRun() {
    try { audio.click(); } catch (err) { /* ignore */ }
    try { window.location.reload(); } catch (err) { /* ignore */ }
  }

  function togglePausePanel(which) {
    const el = which === "controls" ? ui.pauseControls : ui.pauseSettings;
    const isOpen = !el.classList.contains("hidden");
    if (isOpen) {
      showPausePanel(null);
    } else {
      if (which === "settings") syncSettingsUI();
      showPausePanel(which);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Input                                                                  */
  /* ---------------------------------------------------------------------- */

  const MOVE_KEYS = {
    KeyW: true, KeyA: true, KeyS: true, KeyD: true,
    ArrowUp: true, ArrowDown: true, ArrowLeft: true, ArrowRight: true,
    ShiftLeft: true, ShiftRight: true, ControlLeft: true, ControlRight: true
  };

  function onKeyDown(e) {
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const code = e.code;

    if (state === "title") {
      if (code === "Escape") {
        ui.titleControls.classList.add("hidden");
        ui.titleSettings.classList.add("hidden");
      } else if (code === "Enter" && !e.repeat) {
        if (ui.titleControls.classList.contains("hidden") && ui.titleSettings.classList.contains("hidden")) {
          e.preventDefault();
          beginFromTitle();
        }
      }
      return;
    }

    if (state === "intro") {
      if ((code === "Enter" || code === "Space" || code === "Escape") && !e.repeat) {
        e.preventDefault();
        startGameFromIntro();
      }
      return;
    }

    if (state === "playing") {
      if (MOVE_KEYS[code]) keys[code] = true;
      if (code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight" || code === "Space") e.preventDefault();
      if (e.repeat) return;
      if (code === "Tab" || code === "KeyI") { e.preventDefault(); openInventory(); return; }
      if (code === "Escape") { e.preventDefault(); pauseGame(); return; }
      if (code === "KeyE") { e.preventDefault(); doInteract(); return; }
      if (code === "KeyF") { e.preventDefault(); toggleFlashlight(); return; }
      if (code === "KeyR") { e.preventDefault(); startReload(); return; }
      if (code === "KeyH") { e.preventDefault(); useFirstAid(false); return; }
      if (code === "KeyC") { e.preventDefault(); crouchToggle = !crouchToggle; return; }
      return;
    }

    if (state === "modal") {
      if (e.repeat) return;
      if (code === "Escape") { e.preventDefault(); closeActiveModal(); return; }
      if (code === "Tab" || code === "KeyI") {
        e.preventDefault();
        if (activeModal === "inventory") closeActiveModal();
        else if (activeModal === "note") closeNoteModal();
        return;
      }
      if (code === "KeyH" && activeModal === "inventory") { e.preventDefault(); useFirstAid(true); return; }
      if ((code === "Enter" || code === "Space") && activeModal === "clock" && tag !== "BUTTON") {
        e.preventDefault();
        if (!flags.clockSolved) trySolveClock();
        return;
      }
      return;
    }

    if (state === "paused") {
      if (code === "Escape" && !e.repeat) {
        e.preventDefault();
        const subOpen = !ui.pauseControls.classList.contains("hidden") || !ui.pauseSettings.classList.contains("hidden");
        if (subOpen) showPausePanel(null);
        else resumeGame();
      }
      return;
    }

    if (state === "dead") {
      if ((code === "Enter" || code === "Space" || code === "KeyE") && !e.repeat) {
        e.preventDefault();
        if (deathTimer <= 0) respawn();
      }
      return;
    }
  }

  function bindUI() {
    /* Title */
    $("begin-btn").addEventListener("click", beginFromTitle);
    $("controls-btn").addEventListener("click", function () { audio.click(); ui.titleControls.classList.remove("hidden"); });
    $("title-controls-close").addEventListener("click", function () { audio.click(); ui.titleControls.classList.add("hidden"); });
    $("title-settings-btn").addEventListener("click", function () { audio.click(); syncSettingsUI(); ui.titleSettings.classList.remove("hidden"); });
    $("title-settings-close").addEventListener("click", function () { audio.click(); ui.titleSettings.classList.add("hidden"); });

    /* Intro */
    $("enter-btn").addEventListener("click", startGameFromIntro);
    $("skip-intro-btn").addEventListener("click", startGameFromIntro);

    /* Inventory / notes / clock */
    ui.invClose.addEventListener("click", closeActiveModal);
    ui.invModal.addEventListener("click", function (e) { if (e.target === ui.invModal) closeActiveModal(); });
    ui.noteClose.addEventListener("click", closeNoteModal);
    ui.clockClose.addEventListener("click", closeActiveModal);
    ui.clockModal.addEventListener("click", function (e) { if (e.target === ui.clockModal) closeActiveModal(); });
    ui.hourMinus.addEventListener("click", function () { clockAdjust("hour", -1); });
    ui.hourPlus.addEventListener("click", function () { clockAdjust("hour", 1); });
    ui.minuteMinus.addEventListener("click", function () { clockAdjust("minute", -5); });
    ui.minutePlus.addEventListener("click", function () { clockAdjust("minute", 5); });
    ui.clockSolve.addEventListener("click", trySolveClock);

    /* Pause */
    $("resume-btn").addEventListener("click", resumeGame);
    ui.pauseControlsBtn.addEventListener("click", function () { audio.click(); togglePausePanel("controls"); });
    ui.pauseSettingsBtn.addEventListener("click", function () { audio.click(); togglePausePanel("settings"); });
    $("quit-btn").addEventListener("click", abandonRun);

    /* Death / ending */
    $("retry-btn").addEventListener("click", function () { if (deathTimer <= 0) respawn(); });
    $("death-quit-btn").addEventListener("click", abandonRun);
    $("ending-restart").addEventListener("click", abandonRun);

    /* Keyboard */
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", function (e) { keys[e.code] = false; });
    window.addEventListener("blur", function () { keysClear(); mouseLeft = false; mouseRight = false; });

    /* Mouse look */
    document.addEventListener("mousemove", function (e) {
      if (state !== "playing" || transitioning) return;
      const locked = document.pointerLockElement === canvas;
      if (!locked && lockSupported) return;
      const sens = 0.0021 * (settings.sensitivity / 100);
      const mx = e.movementX || 0;
      const my = e.movementY || 0;
      player.yaw -= mx * sens;
      player.pitch -= my * sens * (settings.invertY ? -1 : 1);
      player.pitch = clamp(player.pitch, -1.35, 1.35);
      if (gun.owned) {
        gun.swayX = clamp(gun.swayX - mx * 0.00016, -0.028, 0.028);
        gun.swayY = clamp(gun.swayY - my * 0.00016, -0.028, 0.028);
      }
    });

    /* Firing / aiming */
    document.addEventListener("mousedown", function (e) {
      if (state !== "playing" || transitioning || flags.ending) return;
      if (lockSupported && document.pointerLockElement !== canvas) return;
      if (e.button === 0) {
        mouseLeft = true;
        if (gun.owned && !gun.reloading && gun.cooldown <= 0) fireGun();
      } else if (e.button === 2) {
        mouseRight = true;
      }
    });
    document.addEventListener("mouseup", function (e) {
      if (e.button === 0) mouseLeft = false;
      else if (e.button === 2) mouseRight = false;
    });
    document.addEventListener("contextmenu", function (e) {
      if (state === "playing" || state === "modal") e.preventDefault();
    });
  }

  /* ---------------------------------------------------------------------- */
  /* HUD timers, clock ticks, main loop                                     */
  /* ---------------------------------------------------------------------- */

  function updateHudTimers(dt) {
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) ui.toast.classList.add("hidden");
    }
    if (objectiveHideTimer > 0) {
      objectiveHideTimer -= dt;
      if (objectiveHideTimer <= 0) ui.objective.classList.remove("visible");
    }
  }

  function updateClockTicks(dt) {
    if (!flags.studyOpened || flags.clockSolved || flags.inBasement) return;
    const dx = 22.95 - player.pos.x, dz = 14.8 - player.pos.z;
    if (dx * dx + dz * dz > 46) return;
    clockTickTimer -= dt;
    if (clockTickTimer <= 0) {
      clockTickTimer = 1.0;
      audio.clockTick();
    }
  }

  function tick(dt) {
    const st = state;
    if (st !== "paused" && st !== "dead") time += dt;

    if (st !== "playing") { mouseLeft = false; mouseRight = false; }
    if (st === "playing" && !transitioning) {
      ui.crosshair.classList.add("visible");
      ui.crosshair.classList.toggle("aiming", gun.aimBlend > 0.45);
    } else if (st !== "dead") {
      ui.crosshair.classList.remove("visible", "aiming");
    }

    if (st === "playing") {
      if (!flags.ending) stats.elapsed += dt;
      updatePlayer(dt);
      updateCamera(dt);
      updateGun(dt);
      updateFlashlight(dt);
      updateHudTimers(dt);
      if (mouseLeft && gun.owned && gun.cooldown <= 0 && !gun.reloading && gun.loaded > 0 && !transitioning && !flags.ending) {
        fireGun();
      }
      updateInteractables();
      updateEnemy(dt);
      updateTweens(dt);
      updateTimers(dt);
      if (powerSurge > 0) powerSurge = Math.max(0, powerSurge - dt);
      updateClockTicks(dt);
      updateAmbient(dt);
      audio.update(dt);
      renderer.render(scene, camera);
      return;
    }

    if (st === "modal") {
      updateCamera(dt);
      updateGun(dt);
      updateFlashlight(dt);
      updateHudTimers(dt);
      updateTweens(dt);
      updateTimers(dt);
      if (powerSurge > 0) powerSurge = Math.max(0, powerSurge - dt);
      if (activeModal === "clock" && clockReturnTimer > 0) {
        clockReturnTimer -= dt;
        if (clockReturnTimer <= 0) closeActiveModal();
      }
      updateAmbient(dt);
      audio.update(dt);
      renderer.render(scene, camera);
      return;
    }

    if (st === "title" || st === "intro" || st === "loading") {
      updateTitleCamera();
      updateTweens(dt);
      updateAmbient(dt);
      audio.update(dt);
      renderer.render(scene, camera);
      return;
    }

    if (st === "dead") {
      if (deathTimer > 0) deathTimer -= dt;
      // Sink slowly toward the floorboards
      deathFall = Math.min(1, deathFall + dt * 0.85);
      const k = 1 - Math.pow(1 - deathFall, 2.2);
      camera.position.y = lerp(camera.position.y, groundY(player.level) + 0.42, Math.min(1, dt * 2.4));
      camera.rotation.z = lerp(camera.rotation.z, 1.02, Math.min(1, dt * 2.2));
      camera.rotation.x = lerp(camera.rotation.x, 0.22, Math.min(1, dt * 1.6));
      if (k > 0) { /* keeps camera settled */ }
      renderer.render(scene, camera);
      return;
    }

    if (st === "paused") {
      renderer.render(scene, camera);
      return;
    }

    // ending (crawl overlay visible; keep atmosphere alive underneath)
    updateTweens(dt);
    updateAmbient(dt);
    audio.update(dt);
    renderer.render(scene, camera);
  }

  let lastFrame = 0;
  let frameCount = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    if (!lastFrame) lastFrame = now;
    let dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0.0001) dt = 0.0001;
    frameCount++;
    try {
      tick(dt);
    } catch (err) {
      if (!frame._errAt || now - frame._errAt > 3000) {
        frame._errAt = now;
        console.error(err);
      }
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Debug / tinkering handle (used by automated tests; safe to ignore)     */
  /* ---------------------------------------------------------------------- */

  window.BLACKWATER = {
    get state() { return state; },
    get frameCount() { return frameCount; },
    get world() { return world; },
    get camera() { return camera; },
    get audio() { return audio; },
    get activeModal() { return activeModal; },
    get transitioning() { return transitioning; },
    get settings() { return settings; },
    get flags() { return flags; },
    get player() { return player; },
    get inventory() { return inventory; },
    get enemy() { return enemy; },
    get stats() { return stats; },
    get gun() { return gun; },
    get checkpoint() { return checkpoint; },
    get objective() { return currentObjective; },
    get battery() { return battery; },
    get flashOn() { return flashOn; },
    get interactable() { return currentInteractable ? currentInteractable.id : null; },
    get doors() { return world.doors; },
    get clock() { return { hour: clockHour, minute: clockMinute, solved: flags.clockSolved }; },
    teleport: function (x, z, yaw, pitch) {
      player.pos.x = x; player.pos.z = z;
      if (yaw !== undefined) player.yaw = yaw;
      if (pitch !== undefined) player.pitch = pitch;
      updateCamera(0.016);
    },
    lookAt: function (x, y, z) {
      const dx = x - camera.position.x, dy = y - camera.position.y, dz = z - camera.position.z;
      player.yaw = Math.atan2(-dx, -dz);
      player.pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.35, 1.35);
      updateCamera(0.016);
    },
    give: function (id, n) {
      addItem(id, n || 1);
      if (id === "handgun") { gun.owned = true; gun.loaded = Math.max(gun.loaded, 6); gunGroup.visible = true; }
      if (id === "battery") { battery = Math.min(100, battery + 45); flashOn = true; }
      updateHUD(); updateObjective();
    },
    interactWith: function (id) {
      const it = getInter(id);
      if (it && it.enabled !== false && typeof it.action === "function") { it.action(); return true; }
      return false;
    },
    setClock: function (h, m) { clockHour = h; clockMinute = m; updateClockDisplay(); },
    fire: fireGun,
    hurt: function (n) { player.invuln = 0; damagePlayer(n || 10); },
    toggleCrouch: function () { crouchToggle = !crouchToggle; },
    toggleFlashlight: toggleFlashlight,
    refreshNav: function () { if (enemy) enemy.invalidateNav(); }
  };

  /* ---------------------------------------------------------------------- */
  /* Boot                                                                   */
  /* ---------------------------------------------------------------------- */

  function boot() {
    loadSettings();
    try {
      initRenderer();
    } catch (err) {
      console.error(err);
      ui.loading.classList.add("hidden");
      ui.unsupported.classList.remove("hidden");
      return;
    }
    audio = new window.AudioEngine();
    audio.setMasterVolume(settings.master / 100);
    initCameraAndWorld();
    buildViewmodel();
    setupWorldObjects();
    buildClockFace();
    initAmbientRefs();
    createEnemy();
    buildSettingsUI();
    bindUI();
    initPointerLock();
    camera.fov = 66;
    camera.updateProjectionMatrix();
    updateTitleCamera();
    requestAnimationFrame(frame);
    setTimeout(function () {
      if (state === "loading") showTitle();
    }, 1100);
  }

  boot();
})();
