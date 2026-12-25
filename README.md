# UglyLinks

Uglify links you don't like.

Right-click a link and choose **Uglify / restore this link**. From then on it looks ugly on every
page where it appears, so you don't waste time on it again. Handy when shopping and comparing.

- Add a note saying why you rejected it. It shows when you hover over the link.
- Uglify every link to a site.
- The same product counts as the same link even if its address carries different tracking
  parameters. You can add your own parameters to ignore in the options.
- Turn it off on specific sites, and export or import your list.

Everything is stored in your browser. Nothing is sent anywhere.

## Build

Needs Node 22.12 or later.

```
npm install
npm run build
```

The extension is created in `dist/`, and the same folder works in both browsers.

- **Chrome** (121+): open `chrome://extensions`, turn on *Developer mode*, choose *Load unpacked*
  and select `dist/`.
- **Firefox** (128+): open `about:debugging#/runtime/this-firefox`, choose *Load Temporary Add-on*
  and select `dist/manifest.json`. Firefox removes it when it closes.

`npm test` runs the tests.

## Code

| File | What it does |
|---|---|
| `src/url.ts` | Decides when two addresses are the same link |
| `src/store.ts` | Saved links, sites and settings |
| `src/content.ts` | Uglifies the links on each page |
| `src/toast.ts` | The message shown after using the context menu |
| `src/tooltip.ts` | Shows your note when hovering over a link |
| `src/overlay.ts` | Keeps the message and the note out of reach of the page |
| `src/background.ts` | The context menu |
| `src/migrate.ts` | Brings over the links saved by version 0.1 |
| `src/ui/` | Popup and options page (Vue 3) |

## License

GPL-3.0-or-later
