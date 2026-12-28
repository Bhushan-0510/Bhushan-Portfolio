# Combined version
Copy `index.html`, `style.css`, `script.js`, `tony.js` into your project root and merge the CONTENTS of `assets/`
into your existing `assets/` folder (screenshots, resume and favicon stay there).

    python3 -m http.server 8000      # then open http://localhost:8000

- Your photo: replace `assets/photo.png` with another picture of the same name. It must be a PNG with the
  background removed, cropped at the bottom edge (waist or arms), ideally 1400px tall or more. Hard-refresh afterwards.
- Wave speed: `WAVE_MS` in script.js.
- Colours: the theme variables at the top of style.css.
- Tony: put a rigged model at assets/tony.glb and set data-tony-model="assets/tony.glb" in index.html.
