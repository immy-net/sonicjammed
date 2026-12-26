# Build 15 — contained display, native frame timing and a controls introduction

The catalogue, logo, covers and approved design are retained. Native games remain
Experimental. Imports, native-state-v14 snapshots and WebRetro v14 key profiles
keep their existing storage keys. Custom control edits are not reset again.

## Display

The native canvas now sits in the centre of its stage. Standard mode limits the
picture to 1272×720 (three times 424×240), with 16 pixels of room at each edge.
Smaller windows scale it down proportionately. The limit uses logical picture
dimensions, so a doubled SDL backing buffer cannot double the default size.
The SIZE button switches between Standard and a larger contained window fit.
It starts at Standard whenever the player opens.

SDL can write inline !important width/height values. A coalesced resize/style
observer replaces those display sizes after engine changes. It does not change
canvas.width, canvas.height, the WebGL viewport or the game's rendering buffer.
There is no continuous sizing loop or per-frame layout measurement.

## Sonic 1/2 performance

In both supplied engines, main_loop calls RetroEngine::Run, whose opening timing
code calls SDL_Delay for roughly 16 milliseconds. The non-Asyncify SDL fallback
reaches nanosleep → emscripten_thread_sleep, which repeatedly polls the clock.
That busy wait occupies the same browser thread as SDL's ScriptProcessor audio
callback. The wrapper also scheduled Run at 60 Hz, making this inner wait
redundant and leaving less thread time for gameplay and audio.

The two exact Build 14 binaries are patched at one verified instruction each:
the call to SDL_Delay inside RetroEngine::Run becomes drop; nop; nop. The drop
consumes its delay argument. No section or function length changes. All other
bytes, including every other SDL_Delay call, are identical to Build 14. The
60 Hz timeout scheduler remains responsible for pacing; high-refresh monitors
do not determine game speed. CD's WASM is unchanged.

New asset URLs under vendor/native-v15 prevent stale JS/WASM pairs after upload.
native-engines.json records input/output hashes and exact patch locations.
tools/patch-native-frame-delay.py reproduces the patch and rejects unknown input
builds. Tests validate the compiled WASM and reconstruct each original hash by
reversing only those three bytes.

Audio remains enabled. Its observer now times only one callback in 64 and stops
extra PCM scans after confirming output. It performs no DOM updates or messages
inside the audio callback. Status messages are deduplicated outside that path.
The player report includes sampled callback costs, not a claimed game FPS.
Full save snapshots run once a minute through idle scheduling instead of every
15 seconds. Return to Menu still waits for an immediate acknowledged save.

## WebRetro

Before opening the emulator, its existing start screen now explains:
**Controls → Keybinds in the top-left menu**, configure keys, save, then click
the game to play. CONTINUE TO GAME uses the existing local-ROM handoff.
The screen uses the bundled Inter fonts. A malformed duplicate version query
on its script URL is fixed. Existing saved profiles retain priority.

The shared audio footer now displays the child's actual detail rather than
claiming the user needs to start a game whose audio device is already running.

## Verification and limits

72 regression checks pass, including small-window fitting, doubled drawing
buffers, inline-style replacement without buffer changes, low-overhead audio
observation, original engine hash reconstruction and compiled WASM validation.

Controlled probes of the exact release engines and your supplied local archives
still produce non-zero PCM for all three games. An additional timing-only probe
temporarily exports Run in memory, disables gameplay/rendering with gameSpeed=0,
sets refreshRate=60 and measures 20 calls. The baseline is reconstructed from the
manifest's verified bytes. NATIVE-ENGINE-AUDIT.json records the measured results.
These probes mock graphics; they establish the redundant wait and preserved
audio output, not full browser FPS, complete music playback or speaker output.

Reproduce with your own supplied archive, without uploading it anywhere:

```sh
node tools/probe-native-audio.cjs s1 /path/to/index.data
node tools/probe-native-audio.cjs s1 /path/to/index.data --frame-delay --baseline
node tools/probe-native-audio.cjs s1 /path/to/index.data --frame-delay
```

Use s2 with its corresponding archive for the timing comparison. CD supports
the audio probe but has no frame-delay patch. No game data or audio files are
included in this update. Browser playback cannot be run in this workspace;
use CONTROLS → SAVE PLAYER REPORT if the deployed build still has trouble.

## Upload

Upload the extracted contents at the existing repository root, including the
complete vendor/native-v15 folder and native-engines.json. Merge vendor rather
than removing older folders. Wait for Pages to deploy and hard-refresh until
the collection shows BUILD 15. Keep the same Pages URL and do not clear site data.
