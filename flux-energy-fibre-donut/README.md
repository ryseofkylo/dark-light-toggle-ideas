# Flux — energy donut chart made of glowing fibres

A donut chart of home energy use inside a glass orb on a near-black navy page. Each of the five slices is thousands of glowing optical fibres curling out of a dark core ringed with sparks, with the total (31.6 kWh today) in the middle and each slice holding its percentage, name and kWh. The fibres burst out of the core while the numbers count up, the hovered slice reaches further and brightens, the data morphs from day to evening (EV charging 24% to 34%) with the fibres spreading and compressing, then everything pulls back into the core. Good for energy, smart home and analytics dashboards.

## Run

```
npm install
npm run dev      # open the printed local address
npm run build    # production build in dist/
```

## How it works

A self-playing 14-second loop drawn with WebGL in three passes: the background and glass orb, 3,600 fibre line strips with additive blending (their shape computed in the vertex shader from per-strand seeds), and the tip and spark points. Labels are HTML over the canvas. `?rec` stops the clock and `window.__render(t)` draws second `t`, the same `t` always giving the same frame.

## Make it yours

The slices (name, kWh, tint) are in `DAY` with their evening values next to them, and the timeline moments (burst, hover, morph, retract) are numbers in `render(t)` in `src/main.js`. `?rec` stops the clock; `?rec&q=2` captures at 2x.

## Screens

The 1080 × 1080 stage is scaled to fit the window and centred.

## Files

- `index.html`: the page.
- `src/main.js`: the shaders, the fibre geometry, the labels and the timeline.
- `src/style.css`: page, labels and the font.
- `public/assets/`: the font and its licence.
