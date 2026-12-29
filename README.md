# LaserVerse

Run `python3 serve.py` (Windows users can run `py serve.py`) from this directory, then open http://localhost:3000/ in a current browser. The server uses only Python's standard library. The game needs no build step, accounts, external APIs or CDN. Camera access and installation require a secure context such as HTTPS or localhost. A plain HTTP address on another computer will generally block the camera.

## Play

Select Play Now or open a mode card. Practice includes an animated aiming guide. Tap, click or drag over objects. Camera controls register contact automatically. Pause with the top-left button or Escape. Multiplayer uses two simultaneous laser colors across the arena or two sides of one touchscreen. XP, records, achievements and settings are stored in local browser storage.

Use Install app or the browser install menu. For iPhone or iPad use Safari's Share menu and Add to Home Screen. Allow one online visit to finish caching before playing offline. Fullscreen and external display mirroring depend on OS and browser support. On iOS use the Home Screen version for a standalone view.

## Projector setup

1. Use only certified low-power Class 2 visible pointers. Use a matte surface. Never direct the beam toward anyone, animals, camera lenses or reflective objects. Never stare into the beam. Keep the play area clear and below eye level.
2. Mirror your display or move the browser window to the projector. Set the final orientation and fullscreen state. Mount the camera firmly beside the player facing the entire projection. Leave a margin around every edge.
3. Open Laser Setup. Leave the lasers off until calibration finishes. Select Both for multiplayer. Automatic calibration compares dark and bright frames. If auto misses the screen, select Adjust and tap the projection corners in the video clockwise from the upper left.
4. Aim at each white ring for a quarter second. Check the live distance and mean error of successful hits in CSS pixels. Adjust the threshold up for stray lights and down for weak signals. Higher smoothing reduces jitter but adds lag. Select Use controls to play. Choose Mouse & Touch to shut down the camera. Recalibrate after moving the camera, changing the display dimensions or rotating a device.
5. If detection is intermittent, reduce ambient light and reflections, and bring the projection closer in the camera frame. Tiny dots and fully white overexposed spots without a colored edge cannot be identified reliably. The projector image is dimmed and desaturated in laser play to limit false hits.

Hand tracking is an experimental skin-color and silhouette heuristic. Hold one finger upright, use an uncluttered background, and keep faces out of frame. The preview shows what is tracked. Camera frames stay in memory and are never recorded or transmitted.

## Checks and assets

Run `node test.mjs` for deterministic synthetic frame and perspective tests. The animation loop uses requestAnimationFrame and adaptive resolution and effects. Physical latency, calibration error and frame rate depend on camera, projector and device. Test on the intended installation before live play.

Artwork and instrumental music were generated for LaserVerse. The game draws its animated objects on canvas and synthesizes sound effects locally. Bundled Orbitron, Exo 2 and Space Grotesk fonts include their open-source licenses. When modifying cached files, change the cache version in sw.js.
