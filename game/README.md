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
| Camera | Mouse, Q looks back. C on foot changes the distance; in a car it cycles chase, far, driver's seat and bonnet |
| Sprint | Shift |
| Jump / handbrake | Space |
| Enter, steal or leave a vehicle | E |
| Talk, buy, sleep, start a job, respray | F |
| Punch or fire / kick or aim | Left / right mouse button (or J / K) |
| Weapon / reload | 1 to 6, wheel, G / T |
| Turn signals / hazard lights | Z left, X right / V |
| Horn / radio | H / R |
| Map / pause | M / Esc (wheel or pinch zooms the map, drag moves it) |

Phones and tablets get on-screen controls. Gamepads work too.

## Your house

The house on the Corniche (H on the map) saves the game when you sleep. Any car parked in one of its four bays is kept, and comes back repaired if you lose it. The Wazir L and the Najm X are there from the start.

## Code

| File | Holds |
| --- | --- |
| `js/main.js` | Start-up, main loop, saving, menu |
| `js/city.js`, `js/textures.js`, `js/sky.js` | City, materials, day and night, weather |
| `js/land.js` | The country outside the town: terrain, highway network, village, airfield, routes |
| `js/human.js`, `js/player.js` | Movement, balance and ragdoll, player control and camera |
| `js/people.js`, `people/` | Loads the body models: the protagonist with three outfits, and 21 other people with a near and a far version |
| `js/cartypes.js` | Every vehicle: body lines, details and drivetrain data |
| `js/carshape.js`, `js/carskin.js`, `js/carparts.js`, `js/carmat.js` | Body surfaces, panel and paint atlas, cabin and trim, materials |
| `js/vehicle.js` | Tyres, engine, gearbox, suspension, damage |
| `js/weapons.js` | Guns, aiming, hits, reloads |
| `js/life.js` | House, garage, arms shop, wardrobe, police desk |
| `js/places.js`, `js/kit.js`, `js/lamps.js` | House, police station and shops you can enter; facade relief; street lamp light |
| `js/dash.js` | Driver's seat: gauges, screen, mirror, head movement |
| `js/ai.js` | Traffic, pedestrians, police |
| `js/missions.js` | Jobs |
| `js/carbody.js` | Motorcycle body, wheels, shared shape helpers |
| `js/post.js` | Ambient occlusion, bloom, colour, live street reflections for paint, glass and chrome |
| `js/audio.js`, `js/bank.js`, `audio/` | Mixing, sound sprites, music |
| `js/leaves.js`, `js/trees.js` | Painted leaf sheet; trees, shrubs and grass with real limbs, three grades by distance, wind that bends trunk, branch and leaf |
| `js/dress.js` | What people add to a building: railings, washing, dishes, pots, pipes, roof boilers, strings of lamps |
| `js/wild.js` | Meadow round the player, leaves on the wind, gulls and pigeons |
| `tex/` | Ground, wall and water textures |

## Licences

Code, vehicles, city, facades and music are original. The people are adapted from CC0 MakeHuman assets. Recorded sounds and ground textures come from free-licensed libraries (CC0, CC-BY, CC-BY-SA); authors and licences are in [`CREDITS.md`](CREDITS.md). Other third-party parts: three.js (MIT, `vendor/three-LICENSE.txt`), the Lalezar and Readex Pro fonts (SIL OFL, `fonts/*-LICENSE.txt`).
