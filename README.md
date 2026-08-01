# interascii

The oversized animated ASCII wordmark footer, rebuilt from
[pols.dev/slop](https://pols.dev/slop) and made parametric. Feed it any word and
it renders that word as a field of flickering, glowing ASCII glyphs at the
bottom of your page, pixel-for-pixel faithful to the original.

![wordmark](wordmark.gif)

## Live demo

https://interascii.ideatr.dev

Open `index.html`, type any word in the top bar and it re-renders live. The
`scan` button sweeps the brightness scan line across the word. The URL keeps
your word, so you can share it — `?w=yourword`.

## How it works (the engine)

`wordmark.js` is dependency-free and reproduces the original drawing loop:

1. Rasterize the word in bold monospace onto a tiny hidden grid, sized so the
   word fills the width of the footer.
2. Read back the alpha channel and map every lit pixel to an ASCII ramp
   (`" .·:-+=*ox%#@"`) — denser glyphs where the stroke is brighter.
3. Draw each glyph dot on an offscreen canvas (the resting state of the
   wordmark).
4. Each animation frame re-draws the dots with:
   - a dim idle brightness, per-dot jitter and slow character cycling;
   - brightness fed by the cursor (`pointermove` proximity glow);
   - a scan line sweep (`interascii:scan` event) that lights dots as it passes;
   - chromatic aberration — teal and red ghost copies of the brightest dots;
   - a rare random spark that flashes a dot to full brightness.

## Use it for your word

Embed anywhere — no build step:

```html
<script src="https://unpkg.com/interascii/wordmark.js"></script>
<script>
  const root = document.getElementById("wordmark");
  mountWordmark(root, "yourword");
</script>
```

`mountWordmark(root, word, options)` is a global (`window.mountWordmark`) and
also a CommonJS export (`require("interascii/wordmark.js")`). It returns a
teardown function you can call to unmount. Options:

| option    | type    | default | meaning                                  |
| --------- | ------- | ------- | ---------------------------------------- |
| `reduced` | boolean | `false` | force the static (reduced-motion) state  |

Reduced motion is also honored automatically via
`prefers-reduced-motion: reduce`.

### The footer markup

The footer section itself is plain HTML — copy it and adjust the two text nodes:

```html
<footer class="ias-footer">
  <div class="ias-footGrain" aria-hidden="true"></div>
  <div class="ias-footTop">
    <a class="ias-footLink" href="#top">yourword</a>
    <p class="ias-colophon">a line of your choosing.</p>
  </div>
  <div class="ias-wordmark" id="wordmark"></div>
</footer>
```

The `#wordmark` element is where `mountWordmark` injects the canvas. `style.css`
contains the root palette variables (`--bg`, `--mono`, `--glyph-hot`, ...) the
footer depends on.

## Files

```
wordmark.js   the engine — mountWordmark(root, word, opts)
index.html    demo page with a live word input (?w=)
style.css     the footer + palette, faithful to the source
grain.png     film-grain overlay texture (from the original)
```

## Credits

The design, drawing loop and palette are by the original author of
[pols.dev/slop](https://pols.dev/slop) (used with respect). This project is an
independent, cleaned-up re-implementation of the footer as a reusable engine for
any word.

## License

MIT
