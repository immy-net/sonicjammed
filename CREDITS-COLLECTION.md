# Collection integration credits

Sonic and Sonic Jam are SEGA trademarks. This frontend is unofficial and has no
endorsement from SEGA or the authors of the ports. Retain the existing CREDITS.md
from the native browser build.

The hosted ports were explicitly selected by the user:

- Sonic 3 A.I.R. web beta, Sappharad / Eukaryot:
  https://projects.sappharad.com/s3air_ios/20260328_beta/sonic3air_web.html
- Sonic 4 Episode I web port, WamWooWam:
  https://wamwoowam.co.uk/sonic4/

- Sonic Mania hosted browser port, user-selected URL:
  https://ugbontop.github.io/Sonic-Mania-InYourBrowser/

WebRetro (BinBashBanana; MIT frontend; emulator cores have their own licenses):
https://github.com/BinBashBanana/webretro

Its interface, original notices and core binaries load from the upstream CDN at
runtime. They are not repackaged here. The frontend implements its own wrapper
and local File handoff. WebRetro's optional bundled assets are disabled.

ROM identification metadata: Libretro database, No-Intro metadata directory:
https://github.com/libretro/libretro-database/tree/master/metadat/no-intro
The repository's metadata license is CC BY-SA 4.0. Cached identification rows
retain their origin; adaptations are game-title aliases and filtering to this
collection's supported slots. No ROM bytes are obtained from that repository.

There are no ROM/RSDK downloads in this package. Except for the supplied Build 17
cutscenes described below, game content and game audio must
come from the user's own selected files. The collection menu is silent.

Audio activation follows the AudioContext.resume() approach documented by Chrome:
https://developer.chrome.com/blog/web-audio-autoplay/

A.I.R. keyboard defaults are documented in the project's manual (Controls):
https://sonic3air.org/Manual.pdf

The audio helper observes/resumes existing user-game contexts. It does not
supply audio recordings, generate tones or download additional soundtracks.

Cover artwork was supplied by the user for this collection. Original game artwork
and logos belong to their respective rights holders, including SEGA. The Sonic 3
A.I.R. cover identifies that fan project. These images do not imply endorsement.
See ARTWORK-MAPPING.json for the upload-to-cover mapping. Images are retained
without alteration; no new game artwork or music was generated.

Interface typography: Inter, by Rasmus Andersson and contributors, distributed
under the SIL Open Font License 1.1. Regular and Bold are bundled as WOFF files.
The full copyright and license notice is in fonts/OFL-Inter.txt.

Native Build 14 engines are derived from the three WASM packages uploaded by the
user. Their Emscripten JavaScript notices are retained. Additive WASM exports
provide audio/save APIs, and DWARF debug sections are stripped. Original engine
authorship remains with its authors. The uploaded index.data game archives are
used only for local testing and are not included in this site update.

Build 17 includes six Sonic CD cutscene MP4s supplied by the user. These videos
and their audio remain the work of their original creators and rights holders.
They are compressed and loudness-adjusted for this integration; no new music,
shots or missing animation were generated. ROM/RSDK archives remain excluded.
