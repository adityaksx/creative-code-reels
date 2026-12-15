# Apna Damask Rose

The original bloom spells “aditya” in English and the 22 Indian Eighth Schedule languages. Drag to orbit it and pinch or scroll to zoom. The customizer starts with a built-in “I love you” preset. Enter or paste translations for custom phrases, or use the original phrase by itself. Choose the languages, text, caption, background color, and colors of the petals, center, leaves, stem, and sepals.

Open **Music** in the customizer to choose a library track or a local MP3. Set a clip of 30, 40, or 50 seconds and move its start along the track. Music starts automatically when the browser permits and repeats the selected clip until paused. If the browser requires interaction, tap the play control. Optional LRC files let you select a start from timed lyrics. Shared links save the library track and clip. Local audio and timed lyrics stay in the creator’s tab.

The flower is built from shaped text quads on parametric surfaces. React Three Fiber and Three.js render those quads in two passes. The browser shapes each phrase into a texture atlas. GSAP animates the growth.

## Run

```bash
npm ci
npm run dev
npm run build
npm run build:single
```

The standalone HTML supports local previews and the built-in translations. Built-in music streams from the live site. Local MP3s play offline. The live site provides shared links.

## Vercel

Use `love-words-flower` as the project Root Directory. The build command is `npm run build` and the output directory is `dist`. Set these server-only environment variables and redeploy.

| Variable | Value |
| --- | --- |
| `UPSTASH_REDIS_REST_URL` | REST URL of an Upstash Redis database |
| `UPSTASH_REDIS_REST_TOKEN` | Write-capable REST token |

Upstash stores the rose ID, creator name, text, translations, colors, caption, and expiry. New links use an eight-character ID such as `/r7K4pQ2m`. Existing UUID links work until they expire. Creator names can repeat and are kept in the rose data. Links expire after 72 hours, and Redis deletes their records. Publishing has a per-IP request limit.

The public link exposes the creator name and the chosen rose text. Translations are edited directly in the browser.

Use `vercel dev` with the environment configured to test server routes locally. The Vite dev server runs the scene and customizer UI.

## Fonts

`tools/build_fonts.py` rebuilds the bundled fonts for the homepage and built-in preset from the extracted Fontsource packages. Custom phrases load full script fonts when online. Bundled font copyright and licenses are in [OFL.txt](./src/fonts/OFL.txt).

The original rose scene is by Arpita Tech AI.
