# Artwork and presentation

40 supplied covers are bundled and mapped to all 48 catalogue entries.
The menu is organised under Ports, Mega Drive, Master System, Game Gear,
Game Boy Advance, Neo Geo Pocket and Nintendo DS headings, with counts for the current search.
Platform filtering, keyboard selection and existing game IDs are preserved.

The uploaded copies are 267×400 or 284×400 WebP files in portrait format.
They are copied byte-for-byte, without resizing or recompression. FIT is the
published default so the full cover stays visible. If you send higher-resolution
600×900 versions later, the files can be replaced without changing the mapping.

## Included covers

| Supplied cover | Collection slots |
| --- | --- |
| Sonic 1, modern cover | Sonic 1 (2013) |
| Sonic 2, modern cover | Sonic 2 (2013) |
| Sonic CD | Sonic CD (2011) |
| Sonic 3 A.I.R. | Sonic 3 A.I.R. |
| Sonic 4 Episode I | Sonic 4 Episode I |
| Sonic Mania Plus | Sonic Mania (hosted web port) |
| Sonic 1, Mega Drive cover | Mega Drive Sonic 1 |
| Sonic 2, Mega Drive cover | Mega Drive Sonic 2 |
| Sonic 3 | Mega Drive Sonic 3 |
| Sonic & Knuckles | Mega Drive Sonic & Knuckles |
| Sonic 3 & Knuckles | Mega Drive Sonic 3 & Knuckles |
| Sonic 3D Blast | Mega Drive Sonic 3D Blast |
| Sonic Spinball | Mega Drive, Master System and Game Gear Spinball |
| Mean Bean Machine | Mega Drive, Master System and Game Gear Mean Bean Machine |
| Sonic 1, 8-bit cover | Master System and Game Gear Sonic 1 |
| Sonic 2, 8-bit cover | Master System and Game Gear Sonic 2 |
| Sonic Chaos | Master System and Game Gear Sonic Chaos |
| Sonic Triple Trouble | Game Gear Sonic Triple Trouble |
| Sonic Blast | Master System and Game Gear Sonic Blast |
| Sonic Drift | Game Gear Sonic Drift |
| Sonic Drift 2 | Game Gear Sonic Drift 2 |
| Sonic Labyrinth | Game Gear Sonic Labyrinth |
| Tails Adventure | Game Gear Tails Adventure |
| Tails’ Skypatrol | Game Gear Tails’ Skypatrol |
| Sonic Advance | Game Boy Advance Sonic Advance |
| Sonic Advance 2 | Game Boy Advance Sonic Advance 2 |
| Sonic Advance 3 | Game Boy Advance Sonic Advance 3 |
| Sonic Battle | Game Boy Advance Sonic Battle |
| Sonic Pinball Party | Game Boy Advance Sonic Pinball Party |
| Sonic the Hedgehog Genesis | Game Boy Advance Sonic the Hedgehog Genesis |
| Sonic Pocket Adventure | Neo Geo Pocket Color Sonic Pocket Adventure |
| Sonic Rush | Nintendo DS Sonic Rush |
| Sonic Rush Adventure | Nintendo DS Sonic Rush Adventure |
| Mario & Sonic at the Olympic Games | Nintendo DS Mario & Sonic at the Olympic Games |
| SEGA Superstars Tennis | Nintendo DS SEGA Superstars Tennis |
| Sonic Chronicles: The Dark Brotherhood | Nintendo DS Sonic Chronicles: The Dark Brotherhood |
| Mario & Sonic at the Olympic Winter Games | Nintendo DS Mario & Sonic at the Olympic Winter Games |
| Sonic & SEGA All-Stars Racing | Nintendo DS Sonic & SEGA All-Stars Racing |
| Sonic Classic Collection | Nintendo DS Sonic Classic Collection |
| Sonic Colors | Nintendo DS Sonic Colors |

Shared art is intentional; each platform retains its own game, ROM and saves.
Spinball and Mean Bean Machine currently share their supplied covers across all
three consoles. These can be replaced separately later. ARTWORK-MAPPING.json
records original upload filenames, image hashes, output filenames and game IDs.

## Coverage complete

All 48 entries have supplied cover artwork. There are 40 unique images, with
shared covers across console editions as listed above. Sonic Drift and Sonic
Drift 2 each use their own cover. Mania now opens the supplied hosted browser port.

## Add personal artwork inside the collection

Select a game and press ADD ARTWORK. Choose a PNG, JPG, WebP or AVIF up to 10 MB
and 40 megapixels. The image is validated and saved only in this browser, under
a separate artwork settings key. Your original file is not changed. It does not
count as a ROM or alter game-data records.

FIT shows the whole image. Click it to switch to FILL, which crops the preview
to the artwork frame; click again to return to FIT. The stored original image
is retained in both modes. RESET ART removes your browser override and returns
to the published cover, or the title card if no cover is published.

Personal artwork overrides the bundled covers. Clearing site data removes these
personal images along with other browser-local files. Use RESET ART to see the
bundled cover without clearing your games or saves.

## Publish collection artwork

Place images in artwork/ and map game IDs to paths in artwork.json:

```json
{
  "s1": {"src":"./artwork/sonic-1-2013.webp","fit":"contain"}
}
```

Multiple game IDs can refer to the same image. Keep any custom artwork.json
entries when applying updates. The complete stable IDs are in collection.mjs.
Image paths must remain inside ./artwork/. No external image service is used.

## Typography and lighting

The collection uses bundled Inter Regular and Bold, with upright game names and
larger labels. A soft blue selected-row edge and low-intensity cover spotlight
make the current choice clear. The cover stays in FIT mode by default. Fonts
load locally from fonts/; their license is included there.

## Motion

The artwork stage uses a soft image backdrop, short selection/detail transitions,
animated filtering and restrained mouse tilt. Menu buttons are reused when
selection changes, preserving keyboard focus and scroll position. Animations
respect Reduce Motion and the system setting, and stop behind an active game.
No game-frame or audio timing changes are made by the artwork integration.

No RSDK archives, cartridge ROMs, game soundtracks or Android packages are bundled.
