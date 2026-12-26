# Build 18 — Music library and native pixel presentation

## Music

The new Music tab groups the supplied catalogue's 2,586 tracks into 46 game and
soundtrack collections. Catalogue titles, artists and durations are included.
Import your audio files, or choose LINK AUDIO on a track. Playback uses only
these browser-local files. External MP3 links are not connected to the player.

- Previous, play/pause, next, stop, seek and volume controls.
- Shuffle the selected game or soundtrack, or all imported series tracks.
- Repeat off, repeat queue and repeat one. The preference is remembered. Repeat
  one uses the audio element's native loop mode.
- Create, rename, delete, reorder and export custom soundtrack lists; add tracks
  to the current queue. Exported JSON contains track metadata, not audio files.
- Audio imports and soundtrack lists are stored separately from ROMs and saves.
  An unambiguous filename/title match links an import to the selected game's
  catalogue; LINK AUDIO chooses the association explicitly.
- The mini-player continues while browsing and moves into the game footer when
  launching a game. Return to Menu leaves the music playing.
- MUTE GAME is available for the owned native and WebRetro players. The Music
  page can apply this automatically while music plays. Muting changes output
  gain rather than suspending the game. Hosted games such as Mania use their
  own audio settings because their frames belong to another website.

No catalogue audio is fetched on startup. Imported audio remains in this browser;
keep your original files. The six previously supplied CD movie files remain
bundled in videos/cd/ and retain their existing compression and game integration.

## Pixel presentation

Sonic 1/2 now notify the owned player immediately after their actual FlipScreen
function finishes. The callback supplies the engine's current width and native
240-pixel height. The completed native-resolution canvas is copied immediately,
then enlarged by an integer factor into a physical-pixel-backed canvas with
image smoothing disabled. Display density is handled by this presenter; the
engine drawing buffer stays at native resolution. A source-size mismatch is
reported rather than silently resampling an already enlarged surface.

Fit chooses the largest whole-pixel factor that fits; Standard applies the
smaller size cap. Black borders preserve uniform source pixels. Below 1x, very
small windows must reduce the image. Paused resizing uses the last captured
native frame, avoiding reads from a discarded WebGL drawing buffer. This uses
an additional frame copy and has not been performance-profiled in a browser.

The shared iframe stage, including Mania, has explicit untransformed styling
and bounds aligned to physical pixels at common display/zoom densities. This
prevents fractional outer-frame placement; it cannot change a different site's
internal canvas, shaders or filtering. Mania's internal pixel quality remains
unverified. Controls → SAVE PLAYER REPORT includes frame and density diagnostics.

The exact S1/S2 JS/WASM changes are recorded in native-engines.json pixelPatch.
tools/patch-native-presenter.py rejects unknown inputs and preserves function
indices, function-body lengths and section lengths. Original function
instructions are retained; only local declarations are compacted to make room
for the completed-frame callback. SDL's nearest texture-quality environment
hint is set before engine startup. The earlier frame-delay and audio changes
remain in place. CD retains its Build 17 engine and movie bridge.

## Verification

102 Node regression tests pass. New cases cover repeat-one/queue/off, shuffle,
playlist persistence and editing, explicit local-file linking, audio-source
cleanup, continued playback across game launch, gain muting without suspension,
frame alignment, native pixel-block replication and paused resizing. A controlled
actual-WASM test executes the S1/S2 FlipScreen functions and receives the actual
424x240 frame dimensions twice; graphics locking is mocked for this test.

The release S1/S2 engines still produce non-zero sound-effect samples in the
controlled audio probe. Existing tests also verify the six retained MP4 hashes
and fast-start metadata. No ROMs, RSDK archives or catalogue MP3s are bundled.
Game save keys, import databases and WebRetro keyboard profile keys are retained.

These are controlled engine tests and simulated DOM/audio tests. This workspace
has no working browser executable. Visual sharpness in motion, browser playback,
real game muting and device performance still need a deployed browser test.
The three native ports retain their Experimental labels.

## Upload

Extract the ZIP and upload its contents over the existing repository root,
including the new music files, player-viewport files, game-audio-mute.js and
vendor/native-v18/s1/ and s2/. CD still uses vendor/native-v17/cd/. Retain older
repository files and browser site data. Keep the same Pages URL and hard-refresh
after deployment until BUILD 18 appears. If the unchanged videos/cd/ folder is
already uploaded from Build 17, it does not need uploading again.

Open Music, select a game and import/link audio. Test repeat-one and repeat-queue,
create a soundtrack, then launch a native or WebRetro game while music plays.
Check MUTE GAME, pause and Return to Menu. Test native Fit/Standard and motion;
if pixels remain uneven, export a player report with the current browser zoom.
