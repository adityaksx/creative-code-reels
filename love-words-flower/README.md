# Apna Damask Rose

The original bloom spells “aditya” in English and the 22 Indian Eighth Schedule languages. Drag to orbit it and pinch or scroll to zoom. The customizer starts with a built-in “I love you” preset. Choose the languages, text, and colors of the petals, center, leaves, stem, and sepals.

The flower is built from shaped text quads on parametric surfaces. React Three Fiber and Three.js render those quads in two passes. The browser shapes each phrase into a texture atlas. GSAP animates the growth.

## Run

```bash
npm ci
npm run dev
npm run build
npm run build:single
```

The standalone HTML supports local previews and the built-in translations. The live site provides automatic translation and shared links.

## Vercel

Use `love-words-flower` as the project Root Directory. The build command is `npm run build` and the output directory is `dist`. Set these server-only environment variables and redeploy.

| Variable | Value |
| --- | --- |
| `UPSTASH_REDIS_REST_URL` | REST URL of an Upstash Redis database |
| `UPSTASH_REDIS_REST_TOKEN` | Write-capable REST token |
| `GOOGLE_TRANSLATE_API_KEY` | API key restricted to Google Cloud Translation Basic v2 in a project with the Translation API and billing enabled |

Upstash stores the rose ID, creator name, text, translations, colors, and expiry. Each link uses a generated UUID such as `/8c0ae974-92cb-405c-9ba0-d4e902648acc`. Creator names can repeat and are kept in the rose data. Links expire after 72 hours, and Redis deletes their records. Publishing and translation each have a per-IP request limit.

Google Translate generates text for supported languages. Bodo, Kashmiri, and Santali support the built-in phrase and manual entries. Other generated translations are editable too. The public link exposes the creator name and the chosen rose text. Only automatic translation sends the entered phrase to Google.

Use `vercel dev` with the environment configured to test server routes locally. The Vite dev server runs the scene and customizer UI.

## Fonts

`tools/build_fonts.py` rebuilds the bundled fonts for the homepage and built-in preset from the extracted Fontsource packages. Custom phrases load full script fonts when online. Bundled font copyright and licenses are in [OFL.txt](./src/fonts/OFL.txt).

The original rose scene is by Arpita Tech AI.
