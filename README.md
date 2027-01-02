<div align="center">

# Tidebound

**A 3D boating game on Lake Vela**

[Play online](https://tidebound-one.vercel.app/) · [Download the offline game](https://github.com/ahmadkhan-csbs/Tidebound/raw/refs/heads/potfolio-webside/Tidebound.html) · [Controls](#controls) · [Run locally](#run-locally)

![A wooden speedboat trails a white wake past Cape Vela lighthouse, with pine-covered islands and snow-capped mountains across the lake.](docs/lake-vela.jpg)

*Lake Vela in daylight, rendered with the game's shaders and the instruments hidden.*

</div>

Take the wheel of a wooden runabout and explore 14 islands on a fictional alpine lake. Cruise past the lighthouse, thread between the buoys, or switch to the helm and watch the bow rise as you accelerate.

For a first trip, set **Light** to **Sunset** and **Wave height** to **Gentle**. Follow the shoreline around the lighthouse, then switch to the wide camera and make a tight turn to see your wake spread across the water.

## Play

- **Online** — [Launch Tidebound](https://tidebound-one.vercel.app/).
- **Offline** — Download [Tidebound.html](https://github.com/ahmadkhan-csbs/Tidebound/raw/refs/heads/potfolio-webside/Tidebound.html) and open it in a modern desktop browser. The single file includes the game, scenery and fonts. You can play without an account, an internet connection or a local server.
- **Touch** — Hold **GO** or **REV** and use the left and right arrows to steer. Drag across the lake to look around.

## Controls

| Action | Keyboard or mouse |
| --- | --- |
| Accelerate / reverse | `W` / `S` or `↑` / `↓` |
| Steer left / right | `A` / `D` or `←` / `→` |
| Brake | `Space` |
| Look around | Click and drag |
| Cycle Chase, Helm and Wide cameras | `C` |
| Open the lake map | `L` or click the minimap |
| Move between controls | `Tab` / `Shift+Tab` |
| Toggle engine and water sounds | `M` |
| Show or hide instruments | `H` |
| Pause / resume | `P` |
| Return to Vela Point | `R` |

### Graphics

Open **Settings** using the sliders in the upper-right corner. The Graphics row shows the active renderer and render resolution.

| Mode | When to use it |
| --- | --- |
| **Eco** | For lower GPU load or smoother play on the CPU renderer |
| **Auto** | The default for everyday play. On WebGL 2, reflection resolution adapts to frame time while the main view stays sharp. |
| **High** | For finer edges, more detailed reflections and screenshots |

The game uses WebGL 2 when available and falls back to a JavaScript software renderer on Canvas 2D. If Settings shows **CPU** and steering feels slow, try **Eco**. Lighting options include Day, Sunset and Mist.

## How the water works

Five waves move across the lake in different directions. The game samples their combined height at the bow, stern, center and both sides of the hull. Damped springs turn those readings into vertical movement, pitch and roll. During a turn, steering and speed also affect how far the boat leans.

The water shader uses the same wave parameters. Smaller ripples distort a mirrored view of the scene, and the viewing angle changes how much sky and shoreline the water reflects. Recent boat positions feed a moving foam grid, so a curved wake stays behind as you steer away. Spray droplets follow short arcs under gravity.

This is a real-time approximation designed for gameplay. The model uses a wave height field and simplified buoyancy, drag and collisions.

## Run locally

The ready-to-serve build is in [dist/](dist/). To run it from a local checkout, use Git and Python 3.

```sh
git clone https://github.com/ahmadkhan-csbs/Tidebound.git
cd Tidebound
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). On Windows, you can use `py` in place of `python`. To deploy to a static host, use `dist` as the publish directory.

### Rebuild after editing

The build scripts use only Node.js built-in modules. Run them from the repository root with Node.js 18 or newer.

```sh
node tools/standalone.cjs
node --check dist/lake.js
node tests/controls.cjs
```

The first command combines the source files into `dist/lake.js` and embeds the assets in `Tidebound.html`. The second checks the bundle's JavaScript syntax. The last exercises keyboard and touch input without a renderer. For a faster development loop, run `node tools/pack.cjs` to rebuild only the browser bundle, then refresh the page.

### Project guide

| File | What it does |
| --- | --- |
| [src/game.js](src/game.js) | Handles controls, boat motion, collisions, cameras, audio and instruments |
| [src/water.js](src/water.js) | Computes waves, wake history, spray and software water shading |
| [src/gpu.js](src/gpu.js) | Sets up WebGL 2, GLSL shaders, shadows, reflections and water geometry |
| [src/models.js](src/models.js) | Builds the boat, driver, islands, lighthouse, docks and sailboats |
| [src/engine.js](src/engine.js) | Provides mesh helpers, pine textures and the software rasterizer |
| [dist/index.html](dist/index.html) and [dist/style.css](dist/style.css) | Define the game interface and responsive layout |
| [tools/range.cpp](tools/range.cpp) | Generates the panoramic sky and distant mountains |
| [tools/pack.cjs](tools/pack.cjs) and [tools/standalone.cjs](tools/standalone.cjs) | Build the web and offline versions |

<details>
<summary>Regenerate the mountain panorama</summary>

The repository includes the finished 8192 × 1100 panorama. To change the terrain, edit the C++ generator and run the following in a Bash shell with a C++17 compiler and ImageMagick 7.

```sh
g++ -std=c++17 -O3 tools/range.cpp -o range
./range > range.ppm
magick range.ppm -quality 91 dist/range.jpg
node tools/standalone.cjs
```

</details>

## Credits and license

Created by [Ahmad Khan](https://github.com/ahmadkhan-csbs). The project is available under the [MIT License](LICENSE). The bundled Montserrat, DM Sans, DM Mono and Barlow fonts are distributed under the [SIL Open Font License](dist/font-licenses.txt).
