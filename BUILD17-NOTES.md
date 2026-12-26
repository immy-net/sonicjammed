# Build 17 — Sonic CD openings and endings

This update bundles the six MP4s supplied in this conversation, compressed for
the public GitHub Pages site. There is no video-import step. RSDK/ROM imports
and saves remain browser-local as before. No other game archives are bundled.

## Compression

All six originals total 195,551,756 bytes. The compressed movies total 44,238,996
bytes: 77.4% smaller. Each file is between 4.6 and 8.9 MB (decimal units).

- 480x360, original 4:3 shape, original 30 fps and complete runtime.
- H.264 Main / yuv420p, animation tuning, CRF 28, two-second keyframe interval.
- AAC stereo at approximately 96 kb/s, 44.1 kHz.
- Two-pass loudness target -18 LUFS, true-peak ceiling -2 dBTP. Measured outputs
  are -17.83 to -17.92 LUFS, with peaks between -4.70 and -2.12 dBTP.
- Fast-start MP4 metadata precedes media data, supporting progressive playback.

The player initially uses 80% movie volume, adjustable through native video
controls. It retains that choice for subsequent movies during the same session.
This does not change the game's music/SFX settings or the Build 16 effects fix.

videos/cd/ contains the six named compressed MP4s plus reports with original and
output byte counts, hashes, complete decode results and measured audio levels.
The originals remain untouched. tools/compress-cd-videos.py reproduces the encode
with ffmpeg/ffprobe. A 24-second opening sample measured SSIM 0.976824 against the
source resized to the same output resolution; this is not a full-film perceptual
quality score or a measurement of the resolution reduction.

## Integration

The supplied CD WASM includes a Theora video path that requires an unavailable
thread-creation implementation. Its PlayVideoFile(char*) function is replaced
by a small EM_ASM call into the owned browser wrapper. No function indices,
function/section sizes, data segments, other WASM functions or engine imports
change. tools/patch-cd-video.py rejects unknown input hashes and documents the
patch. native-engines.json records input/output, function-body, prefix/suffix and
script hashes. The new CD engine lives in vendor/native-v17/cd/ for cache safety.
Sonic 1/2 retain their Build 15 engines and frame-delay fixes unchanged.

The wrapper maps the six game-requested names to their corresponding bundled
MP4s, including the requested JP/US variant. It does not infer an ending from
Return to Menu, a timer, score or save data. A request pauses the game loop and
suspends game audio; the HTML video plays in a contained 4:3 overlay. The game
continues after the movie ends or is skipped, with its previous pause state
respected. Native video-wait mode and the unsupported decoder are not entered.

The media element starts without src and has preload=none. Only the requested
movie receives a URL; the other five do not download at game startup. Resetting
the element on completion/skip/close releases the current source. Requests are
limited to the six catalogue slots. There is no arbitrary URL input or remote
asset search. All movie files are served from the uploaded videos/cd/ folder.

## Controls and recovery

- The CD start screen offers PREVIEW CUTSCENE for all six videos.
- SKIP CUTSCENE, Enter, Space and Escape continue to the game. Repeated opening
  key presses are ignored; keyboard skip has a short initial guard.
- The shared PAUSE/RESUME and ENABLE AUDIO buttons operate on the active movie.
  They do not resume the game behind it.
- Browser autoplay blocking leaves an in-frame PLAY CUTSCENE button. Missing or
  undecodable media offers Retry/Skip; the game is not destroyed or restarted.
- Hidden tabs pause movies, including a pause that occurs while media is loading.
- Return to Menu cancels movie playback and retains the acknowledged game-save
  flow. A close/save failure allows game recovery. Movie requests and status
  appear in CONTROLS → SAVE PLAYER REPORT.

## Verification and limits

89 Node regression checks pass. Movie cases cover distinct regional mappings,
no startup media fetch, one requested source, duplicate requests, autoplay
rejection/retry, movie pause/resume, skip/end, media errors, pending-load close
cancellation, hidden/loading pause and source cleanup. An actual-engine test
instantiates the patched CD WASM and calls its real replaced function for all
six original names. It verifies delivery to JavaScript, preserved native mode
and recovery after a handled callback failure. Prefix/suffix hashes confirm no
other WASM bytes change. Packaged MP4 hashes and fast-start box order are checked.

All six complete compressed files decode successfully with ffmpeg. Durations,
frame counts, 4:3 shape, H.264/AAC streams and audio loudness have been checked.
The changed CD engine still produces non-zero game PCM in the controlled audio
probe. Existing tests cover the retained catalogue, covers, storage keys,
native settings, scaling, WebRetro key profiles and other hosted entries.

These are controlled media/engine and simulated DOM tests. This workspace has
no working browser executable. Real browser playback, natural opening/ending
timing through the supplied game scripts and subjective image/audio quality
remain live checks. The three native ports retain their Experimental labels.

## Upload and check

Upload the extracted site files to the existing repository root first, leaving
the videos folder for a second upload. Then upload the complete videos/cd/ folder. Include vendor/native-v17/cd/, native-engines.json and all updated player
modules in the site-file upload. Retain older vendor/player files in the repository.
Do not upload the original MP4s or any ROM/RSDK archives. Keep the same Pages URL
and browser site data, then hard-refresh after deployment until BUILD 17 appears.

Open Sonic CD and try all six start-screen previews, including pause and skip.
Then test the game's normal opening. Good/bad endings should follow their actual
game requests and region names; completing those paths still needs a live test.
