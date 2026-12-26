# Build 16 — sharp pixel scaling and gentler native effects

The approved collection design and all covers are retained. This update targets
native Sonic 1, Sonic 2 and Sonic CD. WebRetro and hosted ports retain their own
graphics/audio settings and existing saved controls.

## Pixel scaling

Build 15's Fit mode chose arbitrary fractional display dimensions. Its canvas
also used CSS pixelated, which permits an additional smooth interpolation step
at fractional sizes. Percentage centring could put the canvas between physical
pixels. Separately, Sonic 1/2's supplied engines default to ScalingMode=2 and
FlipScreen creates a linear-filtered intermediate texture for non-zero modes.

Build 16 addresses these stages:

- Both Standard and Fit choose a whole number of physical display pixels for
  each logical source pixel whenever at least 1x fits. The calculation accounts
  for devicePixelRatio, browser zoom and doubled/quadrupled SDL backing buffers.
- Absolute positions snap to the display-pixel grid. Percentage/transform
  centring is removed. Dimensions and positions update on resize, engine canvas
  changes and screen-density changes, with no per-frame resizing loop.
- CSS crisp-edges requests nearest-style filtering; Firefox's older spelling
  and pixelated remain fallbacks. SDL's inline important sizes are still replaced.
- ScalingMode=0 is written to all three native engines' actual settings.ini.
  This selects Sonic 1/2's direct nearest-neighbour rendering route. CD already
  used that setting. No GL calls, shaders, game textures or engine binaries are
  patched by this update.

Standard keeps Build 15's 1272x720 CSS-size ceiling. Fit selects the largest whole
scale inside the window with margins. They can look the same where the window
cannot fit the next whole scale. Black borders are expected. Very small windows
that cannot hold a complete 1x picture use contained nearest-style downscaling.
Reports include display density, logical resolution, pixel scale and placement.

Technical references:
- https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/image-rendering
- https://wiki.libsdl.org/SDL2/SDL_HINT_RENDER_SCALE_QUALITY

## Ring pickup / effects level

Native SFXVolume starts at 0.7 instead of 1.0. On the first use of this audio
profile, existing louder values are capped at 0.7; quieter values stay unchanged.
This lowers all native sound effects, including ring pickups. It is an amplitude
setting, not a measurement of perceived loudness. Music volume is retained.

A separate audioProfile=16 marker in the existing native snapshot prevents the
adjustment from repeatedly overriding later in-game volume changes. The marker
is included in save export/restore. The snapshot format and native-state-v14
keys are retained, as are the keyboard profile, imports and older save stores.
No sound assets, EQ, compressor, test tones or replacement audio are introduced.

## Verification

79 regression checks pass. New cases cover physical pixel blocks and snapped
positions at device ratios 0.8, 1, 1.25, 1.5, 1.75, 2, 2.5 and 3; multiple
window sizes; doubled/quadrupled backing buffers; small-window containment;
nearest-engine settings; and effects defaults, quieter settings, music levels,
one-time adjustment and preserved later volume edits.

The exact release engines were run with the Build 16 native settings and the
user-supplied local archives in the controlled probe. Sonic 1/2 read ScalingMode
0 and SFX 70%, while BGM remains 100% for a fresh profile. All three produce
non-zero PCM. Sonic 1/2's sound-effect-0 peak amplitudes are about 70% of their
Build 15 probe values. This is not a ring-specific listening test or a diagnosis
of the reported harshness. NATIVE-ENGINE-AUDIT.json contains the measurements.

Graphics are mocked in these probes. Actual browser image quality, audio output
and perceived loudness still need a deployed check. The native ports retain
their Experimental labels. Build 15's frame-delay fix and engine hashes are
unchanged. tools/probe-native-audio.cjs now uses the real nativeSettings profile
so the documented probe reproduces the current defaults.

## Upload

Upload all extracted contents over the existing repository root, retain older
vendor folders and player files, then hard-refresh after Pages deploys. Confirm
BUILD 16. vendor/native-v15 remains the current engine folder because these
binaries are byte-for-byte unchanged from Build 15. Keep the same Pages URL and
browser site data. Do not upload any game data or ROM files.
