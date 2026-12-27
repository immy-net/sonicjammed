# Build 19 — Controller handoff and selection styling

This update starts from the sonicjammed-main.zip supplied on 27 December 2026.
Your current music integration, catalogue, artwork, save manager, play history,
controller mappings, native engine files and six videos are retained. No music
or other media was fetched. BUILD19-ASSET-CHECKS.json records the original ZIP
hash and 74 retained asset hashes; the regression suite verifies those bytes.

## Selection and pointer

Controller focus now uses a soft blue gradient, pale side light and readable
white text, matching the Sonic CD selection card. The yellow controller outline
is overridden on tabs, track titles and other focused controls. Keyboard focus
on navigation tabs uses the same style. The right-stick cursor has a softer
blue appearance and hides after one second without stick movement. Moving the
stick brings it back; using a mouse hides it immediately.

## Controllers

- The site polls the available controllers in the parent and owned game frame,
  including sparse browser indices. A newly connected controller is selected
  immediately; otherwise the active controller stays selected. Using another
  controller while the current one is idle switches the active device.
- The early gamepad bridge presents the selected device in slot zero / Player 1
  to WebRetro before the core loads. It provides both polling state and matching
  connection events, including a replay for a core that attaches its listener
  after the controller was connected. The other controllers retain separate
  slots. Standard left-stick directions also feed the D-pad for these 2D games.
- Parent input is forwarded into the owned frame if its own browser API has not
  exposed the pad yet. Disconnect events clear stale frame input. A new game or
  active-controller change focuses the game when no site dialog is open.
- The runtime initializer adds a preRun hook for RetroArch configuration. It
  sets input_player1_joypad_index to zero and enables input_autodetect_enable,
  retaining keyboard and unrelated settings. String and UTF-8 config writes are
  handled; unknown initializer syntax is left intact, with late runtime
  discovery as a fallback. Diagnostics report module hook/config-write state.
- Quick menus send neutral buttons/axes while preserving the connected device.
  The old replacement of getGamepads with an empty list is removed. Closing a
  menu waits for held controls to be released before returning game input.
  Hidden tabs also neutralise input. Native key mirroring releases held keys.

The browser must expose a controller before JavaScript can use it. If it is
not visible yet, press a controller button once; physical reconnection should
not be the normal setup step. Unmapped devices still depend on their browser
and WebRetro mapping. Browser/OS permissions are not bypassed.

## Return command

Hold Select + Start for one continuous second to return to the Games menu.
Equivalent labels are View + Menu on Xbox and Create + Options on DualSense.
It triggers once per hold. The keyboard command is Ctrl + Shift + Backspace in
the site or an owned native/WebRetro frame. The touchpad / held-Select quick
menu retains its Exit to main menu action.

All routes use the existing Return to Menu handler. Native games still wait
for the save acknowledgement; a forged/cross-origin frame message is ignored.
WebRetro retains its existing save behaviour: use Saves / States before exiting.
The shortcut does not create a savestate or promise an automatic emulator save.

Hosted games such as Mania remain controlled by their own website. The site can
read an exposed controller and its return hold, but cannot inject the bridge,
neutralise hosted input or intercept keyboard events inside a different origin.
Pause a hosted game before using the site quick menu.

## Validation and upload

109 regression tests and 56 first-party JavaScript syntax checks pass. New cases
cover sparse/preconnected controllers, late core listeners, parent handoff,
disconnect/switching, quick-menu neutralisation, held-button release, config
preservation, listener once/removal/abort, cursor timing, exit hold/message
validation, native key release and the retained user assets. Two stale checks in
the supplied ZIP were refreshed: the viewport test fixture and the movie hashes
for the user's current files. No movies were changed to satisfy those checks.

These tests use simulated browser APIs and controlled runtimes. This workspace
has no usable browser executable or physical controller; live hardware detection,
the current upstream WebRetro core and visual appearance still need your test.

Upload the extracted ZIP contents over the existing repository root. Include
controller.css, controller.mjs, gamepad-state.mjs, gamepad-bridge.js and the
updated launcher/native/WebRetro files. Keep browser site data and the same
Pages URL. Hard-refresh after deployment until BUILD 19 appears. Existing
music, artwork, video and engine assets are unchanged and need no re-upload if
they already match your supplied ZIP.
