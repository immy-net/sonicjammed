# Sonic Jammed controller update — Build 19

Built from your current sonicjammed-main.zip. Your music integration and artwork
are retained byte for byte.

- Blue gradient controller focus, matching the Sonic CD selection card.
- Right-stick cursor hides after one idle second.
- Active controllers are handed to WebRetro as Player 1, including pads already
  connected before launch, with input recovery and disconnect handling.
- Quick menus neutralise input without disconnecting the pad.
- Hold **Select + Start** (View + Menu / Create + Options) for one second to
  return to Games. **Ctrl + Shift + Backspace** also works in owned players.
  Native save acknowledgement is retained; save in WebRetro before exiting.

Upload the extracted contents over your existing repository, keep browser site
data, and hard-refresh to **BUILD 19**. See BUILD19-NOTES.md for the file list,
controller details and verification limits. 109 regression checks pass; physical
controller behaviour and the visual changes still need a live browser test.

---

## Previous release notes

# Sonic Jammed music and pixel update — Build 18

The new Music tab has the supplied 2,586-track catalogue grouped into 46 game
and soundtrack collections. Import or link local audio, shuffle a game or the
series, build custom soundtracks, and use previous/next, seek, volume and
**repeat one / repeat queue / repeat off**. Music continues when games open.
Native and WebRetro players have a game mute button; hosted games use their own
volume settings. Audio imports and music preferences stay in their own browser
storage, separate from game imports and saves.

Sonic 1/2 now present completed native frames through a physical-pixel canvas,
using integer nearest-neighbour enlargement. All game iframes use untransformed,
pixel-aligned outer bounds. Another website's internal canvas remains under its
own control. The six compressed CD movies and existing game/save behaviour are
retained. No catalogue MP3s, ROMs or RSDK archives are included.

Upload the extracted files over the repository root, including the music files,
player-viewport files, game-audio-mute.js and **vendor/native-v18/**. CD still uses
**vendor/native-v17/cd/**. Keep older repository files and browser site data.
The unchanged videos/cd/ folder need not be uploaded again if Build 17's movies
are already online. Hard-refresh after Pages deploys until **BUILD 18** appears.

102 regression checks pass, including the actual-engine frame callback and
repeat modes. Controlled S1/S2 probes retain non-zero sound-effect output. Live
browser image quality, playback and performance still need your test; native
ports remain Experimental. See BUILD18-NOTES.md for behaviour and limits.

---

## Earlier release notes

# Sonic Jammed Sonic CD cutscene update — Build 17

This ZIP updates the dark GitHub Pages build supplied earlier in this conversation.
It includes the frontend and the three supplied native engine code/WASM builds.
Their bundled index.data game archives are excluded.

## What changed in Build 17

The six supplied CD videos are now compressed and included in **videos/cd/**
inside this public site ZIP. Combined movie size: **195.6 MB → 44.2 MB**, a
**77.4% reduction**. They retain the complete runtime, 4:3 shape and 30 fps at
480x360, with browser-friendly H.264/AAC and balanced audio levels.

The CD engine forwards actual opening/good-ending/bad-ending requests to browser
video playback, including the requested JP/US version. It pauses game audio and
the loop until playback ends or is skipped. The start screen has a preview
selector; the shared pause/audio controls also work during movies. Each movie
loads only when requested. There is no extra video-import step.

Upload all extracted files, especially **videos/cd/**, **vendor/native-v17/cd/**
and **native-engines.json**, over the existing repository root. Keep older
folders and browser site data. Hard-refresh after Pages deploys to **BUILD 17**.
The remaining native engines still live under vendor/native-v15/.

89 regression checks pass; all six compressed movies decode fully. The actual
patched WASM forwards all six names correctly in a controlled test. Live browser
playback and natural in-game cutscene timing still need your test. See
BUILD17-NOTES.md for instructions and limits. Native ports remain Experimental.

## What changed in Build 16

- Standard and Fit now use whole display-pixel magnification, with snapped
  positioning and nearest-style filtering. Fit may leave more black border.
- Sonic 1/2 now explicitly select their native nearest-neighbour engine mode,
  bypassing the default smoothing route. CD retains its nearest setting.
- Native sound effects, including rings, start at 70%. Quieter saved levels and
  music volume are retained. The one-time adjustment preserves later edits.
- Existing saves, imports, keys, artwork and the approved design are retained.
  The three native ports remain Experimental. Build 15's performance fix stays.

Upload all extracted files over the existing repository root. Keep the existing
vendor folders, including **vendor/native-v15/**. Wait for Pages and hard-refresh
until **BUILD 16** appears. Keep browser site data and the same Pages URL.

79 checks pass. Controlled native probes confirm the new profile and continuing
non-zero audio output; browser image quality and listening still need your test.
See BUILD16-NOTES.md for the changes and NATIVE-ENGINE-AUDIT.json for evidence.

## What changed in Build 15

- Native games open centred at a smaller Standard size, capped at 1272×720 and
  scaled down to fit smaller screens. SIZE switches to a larger contained fit.
- Sonic 1/2 no longer busy-wait for about 16 ms inside each frame. Their existing
  60 Hz scheduler supplies the timing, leaving that thread time for game/audio
  work. Audio monitoring and autosave overhead are reduced as well.
- WebRetro shows a short controls introduction before launch, directing players
  to **Controls → Keybinds in the top-left menu**. Saved custom keys are retained.
- All covers, the approved design, existing imports and Build 14 save/profile
  storage keys are retained. All three native titles remain Experimental.

Upload every extracted file over the existing repository root, including the
new **vendor/native-v15/** folder and **native-engines.json**. Keep older vendor
folders. Wait for Pages and hard-refresh to **BUILD 15**; do not clear site data.

72 regression checks pass. Controlled tests confirm that the redundant frame
wait is removed and all three release engines still output non-zero audio
samples. Full browser performance and speaker playback still need your test.
See BUILD15-NOTES.md and NATIVE-ENGINE-AUDIT.json for evidence and limitations.

## What changed in Build 14

Use this complete update in place of Build 13. It retains Mania, all covers,
the approved design and the other hosted/emulated entries.

- Sonic 1, Sonic 2 and Sonic CD are visibly labelled Experimental.
- Their new native player uses the actual engine JS/WASM files supplied by you.
  It passes an audio device directly to SDL2, selects the Emscripten audio driver,
  and explicitly initialises the SDL audio subsystem before starting the game.
- CD's canvas stays hidden behind the start screen until startup. Its drawing
  buffer remains engine-owned; CSS fits it to the player. CD reports a native
  device pixel ratio of 1 and its loop is scheduled at 60Hz.
- WebRetro gets one saved ASDZ / arrow-key profile, with Q/E shoulders, per
  console and site path. That one-time migration supersedes older key values;
  custom edits after migration persist. The old global record is retained.
- You can import the supplied index.data directly: each uploaded package contains
  one Data.rsdk archive. The newest native archive imported for a game is used.

**Native save compatibility:** the new player stores snapshots separately from
older native players. Old databases are not deleted; automatic migration is not
confirmed. The boot screen links the previous player for older saves, and the
new player offers its own JSON export/restore. Keep the same Pages URL.

66 regression checks pass. Controlled probes using the exact release code and
uploaded archives produced non-zero sound-effect samples for all three games.
Those probes mock graphics and do not establish live browser gameplay or audible
music. The three ports remain Experimental pending your live test. Details and
measured values are in NATIVE-ENGINE-AUDIT.json.

### Upload and test Build 14

1. Upload all extracted contents over the repository root, including the new
   vendor/native-v14/ folder, native-engines.json and native-state.mjs. Merge
   vendor/ and retain old files for the previous-player fallback.
2. Wait for Pages, hard-refresh and confirm BUILD 14. Do not clear site data.
3. Start a native title, then press START GAME in its own player. This click
   opens its audio device. Test music and sound effects as well as display size.
4. To test the exact provided data, import the relevant package's index.data in
   that game's Files page. It remains in browser storage, not in the repository.
5. Try a WebRetro game: the first open installs the recommended keys. Change a
   key through Controls → Keybinds, save it, return and reopen to check persistence.
6. If a native problem remains, use CONTROLS → SAVE PLAYER REPORT. The report
   distinguishes audio-device readiness from actual non-zero sample output.

See BUILD14-NOTES.md for the technical changes and remaining limitations.

## What changed in Build 13

Sonic Mania now opens the user-selected hosted port inside the shared iframe
player at https://ugbontop.github.io/Sonic-Mania-InYourBrowser/ . The existing
Mania entry and cover are retained, so the catalogue still has 39 entries.
START is enabled without a frontend-side file import or native-engine check.

The shared footer offers controls help, audio help and OPEN SEPARATELY. Mania's
own controls, setup and saves belong to the hosted port; save in-game before
RETURN TO MENU. The launcher does not claim to apply WebRetro's ASDZ/QE default
profile or its native audio helper across a different website's origin.

The page HTML was reachable during this update. Live iframe framing, third-party
storage, keyboard mappings and gameplay still need a deployed browser check.
OPEN SEPARATELY is available if the host cannot run inside a frame.

This package also includes the Build 12 compatibility changes and all covers.
Upload over the existing repository, keep vendor/ and the native engine files,
then hard refresh after deployment and confirm BUILD 13.

## What changed in Build 12

This update targets the reported silent Sonic 1/2 audio, small/lower-left CD
picture, destructive pause button, Chrome-performance advice and default keys.
See RUNTIME-FIXES.md for the implementation, limits and test steps.

The START click unlocks an audio device before asynchronous Sonic 1/2 startup.
The intended child engine can reuse it at the matching sample rate. Blocked
HTML game-audio playback can also retry after a trusted click. These are browser
compatibility changes; actual audible playback remains unverified here.

CD uses a full-window contained canvas. Its WebGL viewport/scissor helper fixes
only a matching logical/device-pixel mismatch on the default render target.
This targets the lower-left image pattern in the supplied screenshot; a real
rendering check on the deployed site is still needed.

The footer no longer clicks elements called suspend/pause. It uses exported
engine pause/resume methods, and stays disabled when those methods are absent.
Enter remains the in-game Start/Pause key.

Default keyboard layout: arrow-key D-pad; ASDZ face buttons where the console
has those buttons; Q/E for L/R; Enter for Start; Right Shift for Select.
Native Sonic actions all map to the existing safe Z action, avoiding X's older
pause collision. WebRetro's upstream default object is adapted before startup;
stored custom WebRetro bindings retain priority. The footer reads its binding
table when opened. A changed/unsupported upstream default format is reported,
and that version's Controls → Keybinds remains available.

Chrome performance advice is filtered in the owned WebRetro frame. Actual error
and destructive confirmation dialogs are retained. No user-agent spoofing is
used. Custom upstream dialog styling still needs a browser check.

Upload the extracted contents over the repository root. Keep the installed
vendor/ engines and original native runner files. Confirm BUILD 12 on the page
after deployment and a hard refresh. Do not clear site data: existing imports
and game saves retain their database names.

## What changed in Build 11b

The header now reads Sonic Jammed in the earlier bold italic logo style. Its
cream and muted gold treatment is retained. The rest of the approved Build 11
interface still uses Inter with the same layout, covers and selection lighting.

## What changed in Build 11

Inter replaces the italic headings and monospace labels. Both font weights are
bundled in fonts/ with the SIL Open Font License, so the site does not need a
font service. Game names use their normal title casing; metadata and control
instructions are larger, with more comfortable line spacing and contrast.

The dark navy layout now uses softer panel borders, a lit blue selection edge,
and a restrained spotlight behind the selected cover. Focus rings are visible
for keyboard navigation. Lighting is static; the existing short transitions
still respect Reduce Motion. Cover artwork and game/save IDs are retained.

Upload fonts/ and theme.css along with the other files in this ZIP. This package
includes all 31 covers from the previous combined artwork update.

## What changed in Build 10

A larger artwork stage replaces the repeated decorative disc. Add personal
covers through ADD ARTWORK, or publish collection-wide artwork in artwork.json.
Selection, filtering, details, hover and dialogs animate with reduced-motion
support. Menu selection preserves the existing button elements and focus.
Animations stop behind an active game. See ARTWORK.md for the upload workflow.

This package includes all 31 supplied covers, mapped to all 39 catalogue
entries. Master System and Game Gear share covers where appropriate; Spinball
and Mean Bean Machine also reuse their supplied Mega Drive covers. The game
list has platform headings and counts. See ARTWORK.md for details and
ARTWORK-MAPPING.json for the exact source-to-game mapping.

The received files are 267×400 WebP images. They are preserved without resizing
or recompression and displayed with the full cover visible. Existing personal
artwork takes priority; use RESET ART on a game to show its bundled cover.

## What changed in Build 09

- One persistent control bar beneath every player, including the native games.
  It uses the same labelled layout for movement, actions, start/pause and saves.
- Sonic 1/2 install audio-context tracking before their native engine starts.
  Trusted clicks, key presses and the ENABLE AUDIO action resume suspended game
  audio contexts. This does not restart the engine or change saved volume levels.
- CD keeps its existing automatic audio behaviour. The shared footer and explicit
  recovery action are available there too.
- If browser policy rejects a parent-button request, an ENABLE AUDIO button also
  appears inside the owned game frame so the click can occur in that realm.
- Audio recovery respects manual pause and hidden tabs. It never resumes the game
  loop. Status distinguishes waiting, blocked, running, paused and closed audio.
- WebRetro's CONTROLS button opens the real keybind manager. The footer reads its
  displayed bindings and caches them for that emulator core. It does not impose
  a second guessed keyboard map over user settings.
- A.I.R. shows its documented default keys. Sonic 4 points to Help & Options for
  action keys because this launcher cannot inspect its cross-origin controls.
- Hosted ports show AUDIO HELP and OPEN SEPARATELY. Their audio contexts belong
  to a different website and cannot be resumed directly by this launcher.

For Sonic 1/2, start the game and use ENABLE AUDIO if it remains silent. If the
status says **Audio engine running** but nothing is audible, check the game's
music/SFX levels, browser tab mute and system output. Running is the browser's
context state, not a measurement of audible samples. Report the game, browser
and displayed audio status if sound still fails. No test tones or extra music
are generated by this update.

## Install on your existing Pages site

1. Extract the ZIP.
2. Open your existing GitHub repository → Add file → Upload files.
3. Upload the extracted contents, including the artwork/ folder, to the repository
   root and overwrite the matching files. Keep your existing vendor/ folder, engines.json, runner.html and the
   existing native runtime modules. Do not delete the repository or its old files.
4. Commit to main, wait for the Pages deployment, then hard-refresh the site
   (Ctrl+Shift+R on Windows/Linux, Cmd+Shift+R on Mac).

Use the previously supplied dark-controls build as the base if you have not
uploaded it yet. This update needs no new native engine downloads. Keeping the
same Pages URL retains the prior browser imports. Older native-save databases
remain intact; the Build 14 player uses its separate snapshot store described above.

No ROMs, RSDK archives or Android packages are included. Build 17 includes the
six compressed, user-provided CD cutscene MP4s with their supplied audio.

## Collection

There are 39 entries: the three native mobile ports; hosted Sonic 3 A.I.R.,
Sonic 4 Episode I and Sonic Mania; and 33 cartridge games across Mega
Drive, Master System, Game Gear, Game Boy Advance and Neo Geo Pocket Color.

The list is grouped by console. Use PLATFORM and search to find a game. The cartridge list includes Sonic 1/2/3,
Sonic & Knuckles, Sonic 3 & Knuckles, 3D Blast, Spinball, Mean Bean Machine, Chaos,
Triple Trouble, Blast, Drift 1/2, Labyrinth, Tails Adventure, Tails' Skypatrol,
Advance 1/2/3, Battle, Pinball Party, Genesis and Pocket Adventure, on the listed
systems. Sonic 3D Blast here is the Mega Drive version. Mania uses the supplied
hosted port. Forever and Absolute mod integration remains pending.

### Sonic 3 A.I.R., Sonic 4 and Sonic Mania

Press START to open the supplied hosted port inside the frontend. Select your
files inside that port; the frontend does not require an import first. Their
file selection, controls and saves are handled by their own websites. The older
Sonic 3 BIN copy in your frontend storage is retained, but is not automatically
sent into the other origin's file picker.

A cross-origin iframe cannot expose its save API to this launcher. Save in-game
before RETURN TO MENU. That button closes the hosted player without claiming an
acknowledged save. Third-party storage restrictions or framing headers may require
OPEN SEPARATELY, provided below the player. The hosted URLs are fixed in the
catalogue to the three links supplied by you.

### Cartridge ROMs / WebRetro

1. Select the correct game and platform.
2. Press IMPORT ROM and choose an extracted cartridge file. ZIP/7z files need
   extracting first. Files are identified from bytes, not filenames.
3. The app downloads that system's Libretro No-Intro metadata, matches the ROM's
   SHA-1 and size to the selected game, and stores the recognised ROM in IndexedDB.
4. Press START, then START GAME in the player. The remembered local File is
   supplied to WebRetro's normal local file picker.

All database-listed regions and revisions of the supported titles are eligible.
There is no US/Europe/Japan restriction. Japanese alternate names such as Sonic
& Tails, Sonic & Tails 2 and G Sonic are mapped to their shared game slots.
Unknown, patched, interleaved SMD and multi-game compilation ROMs are not yet
catalogued; an unknown dump does not unlock a different game based on filename.
The optional 512-byte SMS/GG copier header is removed before identification.

One recognised ROM is kept per slot. To change versions, remove that browser
copy in FILES and import the replacement. WebRetro save names use the game ID and
ROM identity, so renaming the original file does not create a new save namespace.
Different regional ROM versions keep separate emulator saves.

The frontend stores ROMs in IndexedDB (browser-local storage suited to large
files), not small string-only localStorage entries. Clearing site data, moving
to another URL, or switching browsers/devices can remove access to these copies.
Keep your original files. Use REQUEST PERSISTENT STORAGE where supported.

WebRetro controls are available through CONTROLS in the shared footer or Controls → Keybinds. Use Saves → Save Game
or States → Save State in WebRetro before returning. Its save files are separate
from the frontend's remembered ROMs. The wrapper scopes its IndexedDB database
names to this Pages project path. It does not claim that RETURN TO MENU flushes
WebRetro's internal save queue. The original native players retain their existing
acknowledged save-and-close flow.

## Runtime dependencies

WebRetro's interface and core files load from its upstream jsDelivr mirror; no
upstream code or core binary is redistributed in this ZIP. Its optional asset
bundle and PWA registration are disabled in this wrapper. The wrapper keeps the
local site origin and passes a File object to the local file picker. There is
no remote ROM URL or ROM upload in the integration.

The identification metadata is fetched per system from Libretro's No-Intro DATs
and cached in the existing settings store. REFRESH ROM DATABASES clears that
cache for the next import. Internet access is needed for hosted games, the first
database lookup and emulator assets that are not already browser-cached. This
is not an offline emulator distribution.

## Verification and limits

Run `node --test tests/*.test.mjs` for the supplied tests. They exercise catalogue
coverage, multiple regions/revisions, Japanese aliases, wrong-game rejection,
byte-based identity, database retry, header normalisation, stable save names,
menu filtering/search, the local File handoff using simulated browser APIs,
project-scoped emulator database names, and the native/hosted close behaviour.

The tests do not establish live emulator gameplay. This workspace has no working
Chromium binary, and direct downloads from the two hosted ports and GitHub/CDN
hosts were blocked. Live iframe headers, third-party storage, CDN metadata/HTML
availability and compatibility with the current upstream WebRetro picker still
need testing from your deployed Pages link. Runtime messages report missing or
changed upstream resources; hosted players have an OPEN SEPARATELY fallback.

Build 15 uses the supplied native engines with the precisely scoped Sonic 1/2
frame-delay patch described above. The older runner remains available for older
saves. Controlled native probes and their limits are recorded in the audit.
