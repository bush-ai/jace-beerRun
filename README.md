# Bush Minigames

A browser arcade for the Telluride Bush, starting with Jace Beer Run.

## Local development

Choose **Play Beer Run**. Jace runs automatically. Tap **A/D** or **Left/Right** to switch lanes, press **Space**, **W**, or **Up** to jump, and tap or hold **Down** or **S** to duck. Ducks end automatically after a short hold; release and press again to duck again. Grab beers as you go. Three missed beers or obstacle hits combined end the run.

Use Node.js 22.12 or newer.

```sh
npm install
npm run dev
npm test
npm run build
npm run preview
```

Open the local URL printed by Vite. Music starts when you begin a run. Use the sound control to mute or unmute it.

## Project structure

- `src/Home.tsx` renders the arcade home screen.
- `src/beer` holds Beer Run's fixed-step simulation, canvas scenery, character animation, and controls.
- `src/art/hq.png` is the generated Bush HQ backdrop.

The earlier simulator and Mook episode remain in source. The arcade borrows their character artwork, styling, and audio cues.

## Cloudflare Pages

Connect a **private** GitHub repository to a Pages project. Set the project root to the repository root, the build command to `npm run build`, the build output directory to `dist`, and the build environment to Node.js 22. For direct upload, run the build locally and upload only `dist`.

The build disables Vite’s automatic public directory copying. Only approved gameplay content should be imported by the frontend because bundled data can be inspected in the browser. Keep credentials, internal documentation, raw archives, research notes, and scraping tooling outside frontend imports and deployment artifacts. No runtime environment variables or server bindings are required.
