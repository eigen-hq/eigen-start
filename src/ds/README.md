# Building blocks of this page

What the console has too comes from [`@cell/ui`](https://github.com/eigen-hq/eigen-ui): the colors and
sizes, buttons, the icons, the mark and the mascot. A missing icon or a change to one of those goes
there, not here. In this folder is what only this page has so far, without data, words or a page:

| Block | What it is |
|---|---|
| `AppIcon.svelte`, `logos.ts` | An app's tile with its logo; `ask`, `new` and `down` say what is up with it |
| `Laptop.svelte` | A small computer whose light says how it is |
| `base.css` | The page's own base beside the library's |

Once a second interface needs one of them, it moves to `@cell/ui`.
