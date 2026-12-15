# Julio's

## Game icons

Every game icon, everywhere, is drawn with `<Thumb>` (`src/components/GameCard.jsx`).
Pass it a `size` and nothing else about its shape.

- **One corner radius.** It's 12px on the 150px icons on the home page, and scales down
  with the icon, getting only slightly rounder for its size: `iconRadius(size)` (about
  5px at 44, 3px at 22). Never pass or hard-code another radius, and never wrap an icon
  in something rounder.
- **Always the 10% stroke** on its edge: 10% white on dark, 5% black on light (`--icon-stroke`
  in `styles.css`; the player stays dark, so its icons keep white). `Thumb` draws it.
- An empty icon slot uses `iconRadius(size)` too.
