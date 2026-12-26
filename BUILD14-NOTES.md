# Build 14 — supplied native engines and first-use keyboard profiles

## Status

Sonic 1, Sonic 2 and Sonic CD are marked **Experimental** in the collection and
the native player. The supplied compiled engines have been inspected and adapted.
Their sound assets are not absent: controlled tests of all three release engines
with the supplied archives generated non-zero sound-effect samples. See
NATIVE-ENGINE-AUDIT.json for measurements, warnings and limits.

A controlled audio probe is not a real browser test. Graphics were mocked, the
SDL audio subsystem was explicitly initialised, and sound effect 0 was requested.
This establishes a usable engine/audio-data path, not complete gameplay, music,
speaker output, browser input, save migration or frame pacing on a real display.

## What is in the update

- vendor/native-v14/{s1,s2,cd}/engine.js and engine.wasm come from the uploaded
  packages. Debug sections are removed, while audio/save APIs are additively
  exported from the existing WASM functions. Gameplay functions are not rebuilt.
- The generated file-package metadata uses the local import's actual byte count.
  The native player supplies that ArrayBuffer synchronously. Missing data gives
  an import error; it does not fetch a game archive from a remote site.
- The uploaded index.data files and all other game archives are excluded from
  the site ZIP. Each supplied package's index.data is exactly its Data.rsdk file,
  so it may be imported directly in the appropriate game's Files page.
- The newest imported native archive is selected. Earlier browser copies are
  retained and remain manageable in Files.

## Native player replacement

The earlier native wrapper guessed at runtime state and applied fixed-canvas
styles before the original start UI had finished. That could obscure its button.
Build 14 uses a dedicated start screen and a hidden canvas until engine startup.
The full-screen boot layer is removed only after a main loop is registered.

The player configures the actual supplied Module interface:

1. A Web Audio device is opened/resumed in the in-frame START GAME click.
2. Module.SDL2.audioContext is populated directly; no AudioContext constructor
   proxy or cross-frame parent audio lease is used for these native titles.
3. ENV.SDL_AUDIODRIVER selects the Emscripten backend before runtime startup.
4. SDL_InitSubSystem(SDL_INIT_AUDIO) is called before main. If the game creates
   no playback node, its existing InitAudioPlayback is attempted once.
5. The real SDL ScriptProcessor callback is observed for non-zero output. No
   test tones or replacement soundtracks are injected into the playable game.

SFXVolume and BGMVolume default to 1.0 in the actual engine settings format.
Existing values in the new player's saved settings are retained. Keyboard
scancodes map arrows, A/S/D, Q/E shoulders, Enter and Right Shift. Z and legacy X
are jump aliases, with aggregated held-key release.

CD retains an engine-owned native drawing buffer and fits it with CSS. Its JS
bridge reports device pixel ratio 1, avoiding logical/device-pixel disagreement
in this low-resolution pixel-art port. The main loop is set to a 60Hz timeout
scheduler after main registers it, independent of requestAnimationFrame refresh.
The old gl.viewport/scissor monkeypatch and fixed-canvas startup injection are
not used by this player.

Pause/resume uses the engine's actual exported main-loop functions and the audio
device. Return to Menu writes save RAM, snapshots writable save/config files,
and acknowledges completion only after browser storage finishes. A failed
engine save or storage write sends an error rather than a successful close.

## Native save compatibility

New snapshots live at native-state-v14:<game> in the existing project-scoped
settings database. Imported game archives keep their original store and keys.
The game archive, device files and temporary files are excluded from snapshots.

Older native-save databases are not deleted or overwritten. Automatic migration
from the previous runner is not confirmed. The start screen links that previous
player for access to older saves. New snapshots have JSON export/restore in the
start screen. Restore a snapshot before starting the engine. User changes to
new-player keyboard settings survive subsequent starts through a stored profile
marker, even when the C++ engine rewrites settings.ini.

## WebRetro first-use keys

The old default-object patch could lose to a previously saved keyboard record.
Build 14 adds a scoped storage adapter in the owned WebRetro frame:

- One profile is kept per Pages path and console category.
- On its first recognised read/write, older key values are replaced with arrows,
  ASDZ face actions where applicable, Q/E shoulders, Enter and Right Shift.
- That installation is marked once. Later custom edits are stored verbatim and
  survive a new frame, page reload and switching to another console.
- Named-property storage (localStorage.keybinds) and getItem/setItem both use
  the same adapter. Resetting the scoped profile falls back to the adapted
  defaults rather than the old global record.
- The previous global keyboard record remains intact. Other storage keys are
  forwarded, sessionStorage is not changed, and ROM/save IndexedDB names remain
  unchanged. The footer's binding cache is now per console rather than per core.

The adapter recognises named keyboard records and supported object encodings.
It does not claim to understand every future upstream storage format. If the
format is unsupported, the footer reports it and Controls → Keybinds remains
available. Live upstream/browser testing is still needed.

## Reproduce the controlled audio probe

With Node and the update extracted, use a game archive from your own upload:

```sh
node tools/probe-native-audio.cjs s1 /path/to/Sonic-1-WASM-main/index.data
```

Use s2 or cd with the corresponding local file. This reads the exact release
engine and reports numerical PCM statistics only. Graphics are mocked. It
neither plays a speaker nor stores decoded audio files or uploads game data.
The native startup helper can also save a player report through the collection's
CONTROLS button for diagnosis of actual deployed-browser behaviour.
