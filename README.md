# True size and map projections

An ad-free map tool with two modes. It runs in the browser with no server and no tracking.

**True size.** Search for a country or a first-level subdivision (a US state, a Canadian province and so on) and drag it across a Mercator map. The shape is moved on the globe, not on the flat map, so it changes as it moves and shows its real area. You can add many shapes, set a colour and opacity for each, tick shapes to move them together, line them up on the equator, and copy a link that holds the whole layout.

**Projections.** The same world in one, two or four projections, chosen from 25. Drag any map to turn the globe; the maps turn together if rotation is linked. Red circles (Tissot's indicatrices) show how each projection distorts shape and area. Each projection has a short note on what it keeps.

Live page: https://myceliation.github.io/true-size/

## Data

- Natural Earth (public domain): countries at 1:50m, first-level subdivisions at 1:10m, land at 1:50m and 1:110m.
- Outlines were simplified with mapshaper. Areas were computed on a sphere of radius 6371.0088 km from the unsimplified outlines before simplifying.
- `data/countries.json`, `data/admin1/<ISO>.json` (one file per country, loaded when needed), `data/admin1-index.json` (search list).

## Code

- `vendor/` holds d3 v7 and d3-geo-projection v4 (ISC licence), copied from npm.
- `tools/prep.cjs` and `tools/assemble.cjs` rebuild the data from Natural Earth GeoJSON and mapshaper output.
- Share links use the URL hash: `#size?s=ID~lon~lat~colour~opacity,...&v=lon~lat~zoom` and `#compare?n=2&p=mercator,equalearth&r=lon~lat~roll&t=1&l=1&g=1`.

## Licence

Viral Public License. See `LICENSE`.
