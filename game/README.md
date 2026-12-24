# My Own Life: Qamar Bay

An original 3D open-world game for the browser. No build step, no downloads at runtime.

## Run

```
cd game
python3 -m http.server 8000
```

Open http://localhost:8000. Opening `index.html` directly from disk does not work, because browsers block ES modules there.

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move / drive | W A S D |
| Camera | Mouse, C changes distance, Q looks back |
| Sprint | Shift |
| Jump / handbrake | Space |
| Enter, steal or leave a vehicle | E |
| Talk, buy, start a job, respray | F |
| Punch / kick | Left / right mouse button (or J / K) |
| Horn / radio | H / R |
| Map / pause | M / Esc |

Phones and tablets get on-screen controls. Gamepads work too.

## Code

| File | Holds |
| --- | --- |
| `js/main.js` | Start-up, main loop, saving, menu |
| `js/city.js`, `js/textures.js`, `js/sky.js` | City, materials, day and night, weather |
| `js/human.js`, `js/head.js`, `js/player.js` | Characters, the protagonist's face, player control and camera |
| `js/vehicle.js` | Vehicle shapes, handling, damage (`TYPES` holds the tuning) |
| `js/ai.js` | Traffic, pedestrians, police |
| `js/missions.js` | Jobs |
| `js/carbody.js` | Car and motorcycle bodies |
| `js/post.js` | Ambient occlusion, bloom, colour, reflections |
| `js/audio.js`, `js/bank.js`, `audio/` | Mixing, sound sprites, music |
| `tex/` | Ground, bark, leaf and water textures |

## Licences

Code, 3D models, facades and music are original. Recorded sounds and ground textures come from free-licensed libraries (CC0, CC-BY, CC-BY-SA); authors and licences are in [`CREDITS.md`](CREDITS.md). Other third-party parts: three.js (MIT, `vendor/three-LICENSE.txt`), the Lalezar and Readex Pro fonts (SIL OFL, `fonts/*-LICENSE.txt`).
