# BLACKWATER — The Bellweather House

A self-contained first-person survival horror game for the browser, inspired by the slow, cramped dread of *Resident Evil 7*. You play Mara's brother, searching a flooded Louisiana house for the sister who never came home.

Everything you see and hear is generated at runtime: the textures are drawn on canvases, the soundscape is synthesized with the Web Audio API, and the house is built from low-poly geometry. There are no external assets and no network requests.

## Running the game

**Option 1 — just open it**

Double-click `index.html` (or drag it into Chrome, Edge, or Firefox). The game is written with classic scripts so it runs directly from `file://`.

**Option 2 — serve it locally** (recommended if your browser is strict about local files)

```powershell
cd "path\to\Default Project"
python -m http.server 8000
```

Then open <http://localhost:8000>.

### Requirements

- A desktop browser with WebGL enabled (Chrome, Edge, Firefox, Safari).
- Keyboard and mouse. Pointer lock is used for mouse-look; click the screen if the cursor appears.
- Headphones strongly recommended. The game uses directional audio, a heartbeat, and sounds behind you.
- Sound starts only after you click **Begin** (browser autoplay rules).

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / arrows | Move |
| Mouse | Look |
| `Shift` | Sprint (loud) |
| `C` or `Ctrl` | Crouch (quiet, slower) |
| `E` | Interact / take / read |
| `F` | Flashlight on/off |
| `Tab` or `I` | Inventory |
| `R` | Reload revolver |
| `H` | Use first aid kit |
| Left mouse | Fire |
| Right mouse | Aim (tighter spread) |
| `Esc` | Pause / close a panel |

## The house

- **Find a way into the study.** A brass key is hidden in the kitchen; the study holds a grandfather clock with a secret.
- **The clock.** Its hands are stuck at 11:40. A note in the kitchen says Everett stopped it at a quarter past three. Set the hands and turn them.
- **Power.** The cellar door is held by an electric bolt. The fuse box is on the hall wall; a spare fuse is in the bedroom nightstand. Restoring power wakes something else in the house.
- **The cellar.** Below the house: storage, a ritual room, and a storm hatch. Mara's camera is down there. Taking it is not a quiet act.
- **Escape.** The storm hatch is chained. Bolt cutters are on the storage workbench. Cut the chain and climb.

The Mourner cannot be killed. Four hits from the revolver will drop it to one knee for a few seconds — use that time. It hears footsteps, gunshots, and the click of the flashlight; crouching and standing still are quiet. Its eyes are better than its ears.

Ammo is scarce. First aid restores 50 condition. The flashlight battery drains slowly; batteries recharge it. Death returns you to the last checkpoint with 60 condition, keeping your progress.

## Saving and settings

There is no save file. A run lasts roughly 20–35 minutes. Settings (master volume, mouse sensitivity, invert Y, reduced flashing) are saved in `localStorage` under `blackwater_settings_v1` and can be changed from the title screen or the pause menu.

## Accessibility

- **Reduce flashing & lightning** dims the storm flashes and the power-surge stutter.
- Master volume and mouse sensitivity are adjustable at any time.
- Content warning: flashing light, sudden loud sounds, blood, and psychological horror.

## Troubleshooting

**Black screen / "WebGL required"** — enable hardware acceleration in your browser, update your graphics drivers, or try another browser. Very old integrated GPUs may struggle.

**The mouse doesn't look around** — click the game once to capture the pointer. If your browser blocks pointer lock (some embedded viewers do), the game falls back to mouse-move look, but a normal tab is best.

**No sound** — click **Begin** first; browsers block audio until a user gesture. Check the master volume in Settings, and check the OS output device.

**Low frame rate** — close other tabs and windows. The game caps the pixel ratio at 1.5 and uses lightweight geometry, but integrated GPUs can still struggle with the flashlight shadow map. Reducing the browser window size helps.

**Stuck on a door** — doors open by interacting, not by walking into them. If a prompt doesn't appear, step back and look directly at the handle.

## Project layout

```
index.html            DOM, screens, HUD
css/style.css         interface, title, modals, overlays
vendor/three.min.js   Three.js r128 (vendored)
js/audio.js           procedural Web Audio engine
js/textures.js        canvas-generated materials
js/world.js           house shell, doors, windows, dust
js/world-props.js     kitchen, living room, bedroom
js/world-props2.js    bathroom, study, clock, hall, foyer
js/world-basement.js  cellar, ritual room, storm hatch
js/data.js            items, documents, objectives, ending text
js/enemy.js           The Mourner: navigation, senses, animation
js/game.js            player, interactions, puzzles, UI, main loop
```

## Spoiler walkthrough

<details>
<summary>Click to reveal the full route</summary>

1. **Foyer.** Read Odile's note on the console. It names the kitchen dresser and the bedroom fuse.
2. **Kitchen (west wing).** Open the drawer under the counter; take the **brass key**. Read the recipe card for the clock hint: a quarter past three.
3. **Study (east hall, south).** Unlock the door with the brass key. Inside, set the grandfather clock to **3:15** and press "Turn the hands". The hidden panel opens; take the **cellar key**.
4. **Bedroom (east wing, north).** Open the east nightstand and take the **ceramic fuse**.
5. **Hall fuse box (west wall).** Install the fuse. The lights return and the Mourner begins to stalk the house. It enters through the north hall.
6. **Cellar door (north end of the hall).** Unlock it with the cellar key and descend.
7. **Cellar storage (west).** Take the **bolt cutters** from the workbench. Optionally take the ammo, first aid, battery, and read the ledger.
8. **Ritual room (east).** Take **Mara's camera**. The shutter fires; the Mourner rises in the cellar and will chase you relentlessly. Run.
9. **Storm hatch (storage room, west wall).** Use the bolt cutters on the chain and climb out.
10. **Ending.** Watch the crawl, then the stats.

Combat tips: aim for the head with right mouse; four hits stagger it. It is faster than your walk but slower than your sprint. Break line of sight, crouch, and circle through rooms — do not corner yourself in the ritual room.

</details>
