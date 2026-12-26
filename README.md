# Sonic Jammed — GitHub Pages edition

This folder is a static GitHub Pages site. It includes the three compiled browser
engines, but no APKs, RSDK archives, music packs or ROMs. Game data is selected
locally and remembered by the browser. No Python server, npm installation or build
step is needed to use the published site.

## Publish once using GitHub's website

1. Create a GitHub repository, for example `sonic-jam`.
2. Extract this ZIP on your computer.
3. In the repository, choose **Add file → Upload files**. Upload the **contents**
   of this extracted folder, including `vendor/`, and commit to `main`.
   `index.html` must be at the repository root. Do not upload the ZIP itself.
4. Open **Settings → Pages**. Select **Deploy from a branch**, `main`, `/(root)`
   and Save.
5. GitHub displays the published address under Pages after deployment completes.
   Open that address. No local server is needed.

GitHub's instructions:
https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

The `.nojekyll` file disables Jekyll processing. No Actions workflow or custom
HTTP headers are required for these single-threaded engine builds. The relative
paths support both a user-site root and a project path such as `/sonic-jam/`.
The deployment has not been published or tested on live GitHub Pages by the
authoring agent: the session has no authenticated GitHub connection.

## First visit: import each game's data once

Choose Sonic 1, Sonic 2 or Sonic CD and press **SET UP GAME**. Select the matching
`Data.rsdk` (or `Data.rsdk.xmf`) from your own copy. For the files already extracted
in the earlier private browser build, use:

| Selected game | File in the earlier private package |
| --- | --- |
| Sonic 1 | sonic-jam/app/data/s1/Data.rsdk |
| Sonic 2 | sonic-jam/app/data/s2/Data.rsdk |
| Sonic CD | sonic-jam/app/data/cd/Data.rsdk |

Close the import dialog after the save completes, then press START. The data is
stored in IndexedDB on your device. Future visits to the same Pages URL in the
same browser can launch without selecting the archive again.

If you have the original APKM uploads instead of extracted data, the game files
are in `base.apk → assets/Data.rsdk.xmf` for Sonic 1/2, and
`split_packs.apk → assets/Data.rsdk.xmf` for CD. APKM extraction is not implemented
in this site's import screen; use the previously extracted Data.rsdk files.

No archive bytes are uploaded. An import that fails structural validation is not
stored. The older `Sonic1u`, `Sonic2u` and `SonicCDu` Origins-format packs are not
supported by these mobile-data runtime targets.

## Play and saves

Controls: arrow keys, A/S/D and Enter. Click the game canvas if the browser blocks
audio. Use RETURN TO MENU to complete a local save backup before leaving.

Native save files are backed up in IndexedDB, separately for each game. Data and
save databases are scoped to this Pages project path. Clearing site data, using a
private session, changing browser/device, or moving to a different project URL
can require importing data again and may remove access to existing local saves.
Keep your original game files. Saves do not sync between devices.

These are base Sonic 1/2/CD ports. Forever and Absolute mods are not integrated;
Mania and A.I.R. remain deferred in the menu.

## Verification

The unchanged uploaded WASM binaries previously initialized with the supplied
Android data and produced frame buffers in a Node harness with simulated browser
APIs. This does not constitute a real browser graphics/audio test.

The Pages export is checked as static files under a project subdirectory without
custom isolation headers. Its package excludes game data and includes every
referenced engine/module file. Actual live GitHub Pages deployment, browser
rendering/audio, browser IndexedDB persistence and extensive gameplay remain
unverified because the authoring workspace has no working Chromium binary or
GitHub authentication.

Engine sources and credits are in CREDITS.md. This is an unofficial fan project. 
