# Thung Lũng Linh Tuyền — Art Upgrade v1.1

## Graphics
- Background: high-resolution hand-painted isometric fantasy forest scene (`assets/linh-tuyen-forest-bg.jpg`).
- Player: anime swordsman cutout with transparency (`assets/hero-linh-tuyen.png`).
- Monsters: distinct wolf/boar emoji glyphs with shadows and health bars (temporary placeholders; replace with animated sprite sheets in the next art pass).
- The previous flat procedural green arena is no longer used for the main background.
- Hero now renders from a transparent character image instead of simple Canvas body shapes.

## Gameplay foundation
The existing new-project gameplay code is retained. This package does not import Blade Survivor code.
Level-up queue, pause simulation, combat loop and mobile controls remain from v1.0.

## Run
Serve the `thung-lung-linh-tuyen` folder with a local HTTP server or publish its contents to GitHub Pages. Keep the `assets` folder beside `index.html`.
