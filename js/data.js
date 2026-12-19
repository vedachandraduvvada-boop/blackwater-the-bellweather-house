/* ==========================================================================
   BLACKWATER — static game data: items, documents, icons, ending text
   ========================================================================== */

(function () {
  "use strict";

  const ICONS = {
    handgun: '<path d="M4 8h21l3 4-3 4h-7l-1 3 2 10h-5l-3-9-4-1v-3h3V8z"/><path d="M9 15h9"/><path d="M13 16c-1.4 2.4-1.2 5 1.2 5.2"/><circle cx="24" cy="12" r="1.4"/>',
    key: '<circle cx="7.5" cy="16" r="4.5"/><circle cx="7.5" cy="16" r="1.2"/><path d="M12 16h16"/><path d="M22 16v5.5"/><path d="M26.5 16v4"/><path d="M19 16v3"/>',
    fuse: '<rect x="9" y="10" width="14" height="12" rx="1.6"/><path d="M3 13h6M3 19h6M23 13h6M23 19h6"/><path d="M12.5 16c1.8-3.4 5.2-3.4 7 0"/><path d="M12.5 16c1.8 3.4 5.2 3.4 7 0"/>',
    ammo: '<path d="M8 27V13l2.5-7 2.5 7v14z"/><path d="M15 27V13l2.5-7 2.5 7v14z"/><path d="M22 27V13l2.5-7 2.5 7v14z"/><path d="M5.5 27h22"/><path d="M8 19h5M15 19h5M22 19h5"/>',
    firstaid: '<rect x="5" y="10" width="22" height="16" rx="2.2"/><path d="M12 10V6.5h8V10"/><path d="M16 14v8M12 18h8"/>',
    battery: '<rect x="10.5" y="7" width="11" height="21" rx="1.6"/><path d="M14 4h4v3h-4z"/><path d="M10.5 13h11M10.5 22h11"/><path d="M16 16.5l-2 3.5h4l-2 3.5"/>',
    cutters: '<path d="M4 28l10-12M28 28L18 16"/><path d="M5 11l9 4-2 2 4 1-1 3-4-2 1 3-7-4z"/><path d="M27 11l-9 4 2 2-4 1 1 3 4-2-1 3 7-4z"/>',
    camera: '<rect x="4" y="10" width="24" height="16" rx="2.4"/><path d="M10 10l2.2-3.5h7.6L22 10"/><circle cx="16" cy="18" r="5.2"/><circle cx="16" cy="18" r="2"/><path d="M24 13.5h1.5"/><path d="M4 15h3"/>',
    note: '<path d="M8 4h11l5 5v19H8z"/><path d="M19 4v5h5"/><path d="M11.5 15h9M11.5 19h9M11.5 23h5.5"/>'
  };

  const ITEMS = {
    handgun: {
      name: "Service Revolver",
      icon: "handgun",
      kind: "weapon",
      desc: "An old six-shot revolver, oiled and loaded. It will not kill what walks these halls — but four good hits will bring it to its knees, and a few seconds is a long time in this house."
    },
    brassKey: {
      name: "Brass Key",
      icon: "key",
      kind: "key",
      desc: "Small and warm from the drawer. The bow is stamped with a book and a quill — a scholar's key. The study door, most likely."
    },
    ironKey: {
      name: "Cellar Key",
      icon: "key",
      kind: "key",
      desc: "A heavy black key, cold as cellar stone. The grandfather clock kept it hidden behind its case. It must open the door marked CELLAR at the end of the hall."
    },
    fuse: {
      name: "Ceramic Fuse",
      icon: "fuse",
      kind: "key",
      desc: "A heavy screw-in fuse, intact. The fuse box on the hall wall is missing one. Restoring power might wake more than the lights."
    },
    cutters: {
      name: "Bolt Cutters",
      icon: "cutters",
      kind: "key",
      desc: "Rusted jaws, long handles. Enough leverage to snap a chain — if you find one keeping a door shut."
    },
    camera: {
      name: "Mara's Camera",
      icon: "camera",
      kind: "key",
      desc: "Her film camera. The counter reads 27 exposures — the roll is finished. The last photo was taken tonight. Whatever happens, this comes with me."
    },
    firstaid: {
      name: "First Aid Kit",
      icon: "firstaid",
      kind: "heal",
      desc: "Gauze, iodine, and a roll of tape. Restores 50 condition.",
      usable: true
    },
    ammo: {
      name: "Revolver Rounds",
      icon: "ammo",
      kind: "ammo",
      desc: "A box of .38 rounds. Six to a box. Spent brass is worth more than gold down here."
    },
    battery: {
      name: "Battery",
      icon: "battery",
      kind: "tool",
      desc: "A heavy D-cell for the flashlight."
    }
  };

  // Documents are shown in the inventory and read in the note overlay.
  const NOTES = {
    doc_foyer: {
      itemName: "Odile's Note",
      title: "A Note Left on the Console",
      signature: "— Odile Bellweather",
      body:
        "To whoever comes looking for the Bellweathers —\n\n" +
        "They are all still here. That is the trouble.\n\n" +
        "Everett keeps the study locked. He thinks I do not know where he hides the key: the top drawer of the kitchen dresser, under the tea towels, where he thinks a wife would never look.\n\n" +
        "And if you are reading this in the dark, the house has lost its power again. There is a fuse in the right-hand nightstand of our bedroom, and the box is on the hall wall. Mind the wiring. It bites."
    },
    doc_kitchen: {
      itemName: "Recipe Card",
      title: "For a Long Night",
      signature: "— O. B.",
      body:
        "One fuse is all this old house asks for, and it is upstairs, in the right-hand nightstand beside our bed. Bring it to the hall box and throw the lever.\n\n" +
        "When the lights come back, the house wakes with them. Do not be standing in the hall when it does.\n\n" +
        "As for Everett's clock — it keeps its own counsel. He stopped it at a quarter past three, the hour the water took him. Set the hands back to that hour and the case opens. He always hid what mattered most inside it.\n\n" +
        "A quarter past three. Do not forget."
    },
    doc_study: {
      itemName: "Everett's Journal",
      title: "Everett's Last Entry",
      signature: "— E. Bellweather",
      body:
        "October 14th. The surveyors will not come back. Neither will the priest.\n\n" +
        "Mara came tonight with her camera. She photographed the cellar door, and something in the glass photographed her back. I heard her go down at midnight. God forgive me — I locked the door behind her.\n\n" +
        "If anyone reads this: the cellar key is inside the clock. Take the fuse from the bedroom, restore the power, and the black key will open the cellar.\n\n" +
        "And if you hear singing in the walls, do not let it see your light burning.\n\n" +
        "The storm hatch in the storage room still opens. Odile chained it when the water rose."
    },
    doc_bedroom: {
      itemName: "Mara's Field Notes",
      title: "Mara's Field Notes",
      signature: "— Mara",
      body:
        "Day three at the Bellweather house.\n\n" +
        "The family portrait in the study has four figures. Every time I photograph it, there are five.\n\n" +
        "My flash keeps dying. I left spare batteries on the console table downstairs and one on the study desk. There should be another on the cellar workbench.\n\n" +
        "There is a shape in the hall that stands where the light does not reach. It does not walk. It arrives.\n\n" +
        "If I go down to the cellar, I am taking the camera. If I do not come back — whoever finds this, finish the roll. Someone has to see what I saw."
    },
    doc_bath: {
      itemName: "Prescription Slip",
      title: "Dr. Whitlow's Slip",
      signature: "— Dr. A. Whitlow",
      body:
        "For Mrs. Bellweather — for the insomnia, the nightmares, and the particular drowning dream: one tablet at dusk. Do not take with alcohol. Do not take with the house.\n\n" +
        "If the knocking returns, keep a first aid kit close. I have left one in your bathroom cabinet; there is another in the kitchen, and one on the workbench down in the cellar for the men who work there.\n\n" +
        "And Mrs. Bellweather — leave the hall light burning."
    },
    doc_basement: {
      itemName: "The Cellar Ledger",
      title: "Ledger of the Bellweather Cellar",
      signature: "— entry dated October 14th, in another hand",
      body:
        "Whatever the water gives back, we keep below.\n\n" +
        "It does not eat. It does not sleep. It walks the halls when the lights are on and stands still when they are not. Four shots will not kill it — nothing here kills it — but four shots bring it to its knees, and a few breaths are enough to run.\n\n" +
        "The storm hatch in the storage room is the only door in this house that opens outward. Odile chained it when the water rose. The bolt cutters are on the storage bench.\n\n" +
        "If you take what belongs to the girl from the stone table, it will know. It always knows. Then you run."
    }
  };

  // Note items are generated from documents so the inventory stays in sync.
  Object.keys(NOTES).forEach(function (id) {
    const n = NOTES[id];
    ITEMS[id] = {
      name: n.itemName,
      icon: "note",
      kind: "doc",
      docId: id,
      desc: n.title + " — select “Read” to read the full page."
    };
  });

  const ITEM_ORDER = [
    "handgun", "brassKey", "ironKey", "fuse", "cutters", "camera",
    "firstaid", "ammo", "battery",
    "doc_foyer", "doc_kitchen", "doc_study", "doc_bedroom", "doc_bath", "doc_basement"
  ];

  const OBJECTIVES = {
    start: "Find a way into the study.",
    kitchen: "Search the kitchen for the study key.",
    unlockStudy: "Unlock the study door in the east hall.",
    searchStudy: "Search the study. The grandfather clock is hiding something.",
    findFuse: "Search the bedroom upstairs for a fuse.",
    installFuse: "Restore power at the hall fuse box.",
    unlockCellar: "Unlock the cellar door at the north end of the hall.",
    findExit: "Find a way out of the cellar.",
    findCamera: "Search the ritual room for Mara's camera.",
    run: "RUN. Take the storm hatch in the storage room.",
    escape: "Cut the chain on the storm hatch."
  };

  const CRAWL = [
    "The chain gives way. Rain hits my face like a hand.",
    "Behind me, the Bellweather house folds into the dark as if it had never been.",
    "The camera is still warm.",
    "I develop the film in the morning. Twenty-six photographs of empty rooms. Dust. Doors. The back of my own head in the hall mirror.",
    "The twenty-seventh is the front door — from the inside. Chained.",
    "And in the corner of every frame, closer each time, a pale face in a black coat.",
    "The last exposure was taken from the yard. At me. Standing here. Smiling.",
    "The bayou remembers."
  ];

  const DEATH_LINES = [
    "It found you in the dark.",
    "The house keeps what it takes.",
    "You should have run when the camera clicked.",
    "The water closes over your name.",
    "Somewhere below, a clock begins to tick."
  ];

  window.GameData = {
    ICONS: ICONS,
    ITEMS: ITEMS,
    NOTES: NOTES,
    ITEM_ORDER: ITEM_ORDER,
    OBJECTIVES: OBJECTIVES,
    CRAWL: CRAWL,
    DEATH_LINES: DEATH_LINES
  };
})();
