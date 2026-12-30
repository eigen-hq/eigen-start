# Eigen Start

The page for everyone who works at a company that runs on the
[platform](https://github.com/eigen-hq/eigen-platform): their apps, their computer, and one line that
finds things, answers and gets things done. The console is for those who run the cell; this page is
for all the others.

The name is a working title. It stands in one place, `src/brand.ts`.

## What it does

- **Apps.** Every app the person may open, by what it is for. One they asked for shows how far it is
  and who decides; one that is new to them arrives on the open page by itself.
- **One line.** Opens an app, finds what is in all of them at once, answers questions, takes on a task.
  Whoever turned on an assistant of their own speaks with that one, watches its screen while it works at a website, and takes it over to sign in there.
- **Their own assistant, large.** A second page (`assistant.html`) for whoever wants more room than the laptop
  has: the same conversations with its computer beside them, what it does by itself, its files, what it remembers, its tools.
- **What waits for them.** One list out of every app and the platform itself, most urgent first, answered
  right there. The number stands on the first page, on the app's tile and in the tab.
- **A word on their phone.** Whoever connects a phone or browser hears there what waits while no page is
  open: once in the morning, and at once what cannot wait. A phone puts the page on its home screen.
- **Their computer.** How it is, what to do about it, and locking it when it is gone.
- **Themselves.** Sign-in, where and how the agent writes them, what it remembers, their own AI, and all
  that is kept about them in one file.

It only shows what the platform's API gives this person. There is no server of its own, no database
and no key: static files that the platform hands out on `start.<domain>` and, the assistant's page, on `assistant.<domain>`. `public/sw.js` only shows what
the platform sends to a phone or browser; it keeps no page and no answer.

## Work on it

```
npm ci
npm run dev        # http://localhost:5220, without a cell; the assistant's page: http://assistant.localhost:5220/?scene=mate
npm run check      # types and unit tests
npm run e2e        # the ways people take and whether everybody can take them, in a browser
KEYS=1 npm run e2e -- ways   # the same ways without a mouse, for who only listens
npm run build
```

`npm run dev` answers from a made-up bakery (`mock/`). `?scene=` shows another day there: `normal`,
`first`, `many`, `two`, `broken`, `update`, `empty`, `nodev`, `noai`, `connect` (`noai` for an admin), `guest`, `mate` (their own assistant answers), `asleep` (it is signed out). Opening `/mock-open` in a second tab
gives Lena the cash book, as an admin would, to see how it arrives; `/mock-close` closes her account, or
locks it with `?as=locked`; `/mock-ai` connects the AI that `noai` lacks; `/mock-old` has her signed in for days, so what does lasting harm asks for it once more. A question with "Urlaub" waits for money for AI, one with "Hefe" for the AI
itself, until `/mock-on` is opened.

When the platform's API changes: `npm run api -- ../eigen-platform` takes over the calls listed in
`api/operations.txt`; the type check says what no longer fits.

To release, raise `version` in `package.json` and merge to `main`: the workflow puts the built page into
`start.tar.gz` of that release, and the platform's `Dockerfile` names the release it builds in.

## Where things are

| Folder | What is in it |
|---|---|
| `src/start` | The page: `world` is what it knows, `ui` where the person is, the rest are views |
| `src/mate` | The assistant's own page: `desk` is what it knows and where the person is, `work` what it has in hand, the rest are views. `figures` holds what it can look like: models in 3D (`Model`, `stage`, `fur`, files in `models`), the names of what any figure can do (`states`), and those people bring: films of one colour that is taken away live (`Clips`, `keyer`, `player`), Codex pets (`Sheet`), GLB and VRM (`guest`) |
| `tools/figures` | Sculpts the models: `sculpt.py` is what they share, one script each (`fluff.py`, `blob.py`, `flip.py`, `line.py`) writes the GLB, `stage.html` shows it on a sheet (`npm run dev`, then `/tools/figures/stage.html?s=idle,hello`), `pictures.cjs` takes its picture in each colour; `minka.ts` draws the cat that plays the AI's work in `mock/figure` |
| `src/lib` | Sign-in, the API, live news, dates, prose; `words/` holds every word people read |
| `src/ds` | Building blocks only this page has; the shared ones are in `@cell/ui` |
| `mock` | The made-up bakery behind `npm run dev` |

## License

[AGPL-3.0](LICENSE)
