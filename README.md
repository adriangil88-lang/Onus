# ONUS! Digital

Versión digital (PWA) de ONUS! (Despertaferro / Draco Ideas): humano vs humano o vs IA con autoaprendizaje, en línea (WebRTC) y sin conexión.

- Abrir `index.html` desde un servidor estático (`python3 -m http.server`) o publicar en GitHub Pages.
- Tras la primera carga, el service worker guarda todo (incluidos los PDF del reglamento) y se juega sin conexión.
- Tests: `node test/smoke.mjs`, `node test/selflearn.mjs`; regenerar caché: `python3 tools/gen_sw.py`.
