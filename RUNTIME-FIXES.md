> Historical Build 12 notes. The native compatibility wrapper below is superseded
> by the supplied-engine player in Build 14; see BUILD14-NOTES.md.

# Runtime compatibility update — Build 12

This is a tested code update, not a claim of verified live gameplay or audible
sound. The existing installed native engine binaries and original native runner
modules are retained. This workspace could not read them from the live site;
the compatibility helpers run before them in the browser.

## Sonic 1 and 2 audio

The old helper resumed AudioContexts only after their creation. That does not
ensure a legacy engine sees an unlocked device during asynchronous startup.

The collection now creates/resumes a 44.1 kHz audio device in the trusted START
click. Only that game's same-origin child can claim it. The native helper reuses
it only for a matching requested sample rate and direct AudioContext construction;
it does not substitute it for subclasses or an incompatible requested rate.
The device is released on exit. A click inside the native player can provide a
local warmup device too. CD's existing automatic audio path is retained.

Blocked HTMLMediaElement playback is tracked and retried on a gesture or ENABLE
AUDIO. Manually paused media is not restarted. No game-volume values are changed,
no silent test buffers/tones are injected, and an AudioContext state of running
is not treated as proof of audible output. Missing or unsupported game-audio
assets cannot be created by this helper.

## Sonic CD display

The supplied screenshot has a smaller image at the lower-left of a larger
canvas. That pattern is consistent with a logical-pixel viewport in a larger
device-pixel drawing buffer. It is an inference, not a verified engine trace.

The canvas is contained in the full player viewport without stretching its
aspect ratio. Before CD creates WebGL, the helper wraps viewport/scissor calls.
A rectangle is expanded only when all of these apply:

- It begins at (0,0), has the same aspect as the drawing buffer, and is smaller.
- Both scale ratios match the display's devicePixelRatio within tolerance.
- The default screen framebuffer is active, not an off-screen render target.

Normal-DPI rendering, deliberate sub-viewports and other render targets are
preserved. No new frame timer or game-speed change is introduced here.

## Pause/resume

The old footer clicked guessed `suspend` / `pause` IDs. That was unsafe because
those names do not establish a control's meaning across different engines.

The new bridge calls only a module exposing both pauseMainLoop and resumeMainLoop.
It preserves the engine instance and never saves, resets, quits or navigates as
part of pausing. It pauses associated audio without auto-unlocking it while the
player is paused. The footer button stays disabled when the safe API is absent;
use Enter or the game's own pause control in that case.

## Keyboard defaults

| Player | Directions | Actions | Shoulders | Start / Select |
| --- | --- | --- | --- | --- |
| Native Sonic 1/2/CD | Arrow keys | A / S / D / Z: jump/action | — | Enter / — |
| Mega Drive | Arrow keys | A / B / C = A / S / D | Q / E if exposed | Enter / Right Shift |
| Master System / Game Gear | Arrow keys | 1 / 2 = A / S | — | Enter / Right Shift |
| Game Boy Advance | Arrow keys | A / B = A / S | L / R = Q / E | Enter / Right Shift |
| Neo Geo Pocket | Arrow keys | Core buttons 1 / 2 = A / S | — | Enter / Right Shift |

The four requested face keys are available to the default RetroPad profile;
consoles with fewer physical buttons use the applicable subset. Native actions
are routed to the launcher's existing Z-jump contract. X is also accepted as a
legacy jump alias, bypassing the previous X/pause collision. Multiple held face keys release only after the last is lifted.
Text fields and browser shortcuts are excluded.

WebRetro's base script is fetched as code, and its default-binding object is
wrapped before execution. It uses the upstream script's existing key encoding
(string names, browser keycodes or recognised SDL keycodes/scancodes). Saved
custom bindings can override defaults through WebRetro's normal path. If the
upstream script changes to an unsupported format, playback remains available,
the footer reports that it could not apply defaults, and Controls → Keybinds
shows the actual settings. No global localStorage or save namespace is rewritten.

## Chrome performance advice

The owned WebRetro frame filters only messages mentioning Chrome together with
best/better/recommended performance or experience. Other alerts and confirmations
are forwarded unchanged. A narrow DOM observer handles matching advice dialogs.
No browser identification is falsified. Hosted A.I.R./Sonic 4/Mania are cross-origin
and are not modified by these helpers.

## Test on Pages

1. Upload this update over the existing repository, retaining vendor/ and the
   installed native runner modules. Wait for Pages to finish deploying.
2. Hard refresh (Ctrl+Shift+R) and confirm BUILD 12. Keep browser site data.
3. Start Sonic 1 and Sonic 2 normally, then check both music and sound effects.
   ENABLE AUDIO can retry playback if browser policy still blocks it.
4. Start CD; check that the game fills the player with proportional letterboxing.
   Try resizing and the display scale used in the failing screenshot.
5. Check arrows, action keys, Enter and Q/E in a GBA game. Existing custom
   WebRetro mappings keep priority; Controls → Keybinds shows the active table.
6. Use the footer pause button only when enabled; it should freeze/resume the
   same engine instance. Enter is still the in-game pause control.

If a critical issue remains, open CONTROLS and choose SAVE PLAYER REPORT while
the affected game is open. Attach the JSON report and a screenshot. It contains
engine state, audio device state, viewport dimensions and applied-fix counters;
it contains no ROM, RSDK, save-file contents or audio samples.

## Verification

55 Node tests pass, including audio startup/ownership, blocked-media retries,
DPR viewport/scissor handling, off-screen render-target preservation, held-key
release, safe pause APIs, binding adaptation and narrowly filtered advice.
Native and WebRetro gameplay, actual sound and live high-DPI rendering have not
been verified in a browser in this workspace. Those limits also apply to the
upstream binding-object fixture tests and custom upstream dialog styling.
