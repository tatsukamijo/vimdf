<p align="center">
  <img src="assets/branding/logo.png" alt="VimDF logo" width="160">
</p>

<h1 align="center">VimDF: Vim for PDFs</h1>

<p align="center">
  <strong>Vim keybindings for PDF viewing in Chrome</strong><br>
  Scroll, jump, search, select and highlight — all without leaving the home row.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/vimdf/ljjchallgifapclnhgoilmlijmncbahn">
    <img src="https://img.shields.io/chrome-web-store/users/ljjchallgifapclnhgoilmlijmncbahn?style=flat-square&logo=googlechrome&logoColor=white&label=users&color=4285F4">
  </a>
  <a href="https://developer.chrome.com/docs/extensions/mv3/intro/">
    <img src="https://img.shields.io/badge/manifest-v3-4285F4?style=flat-square&logo=googlechrome&logoColor=white">
  </a>
  <a href="https://www.typescriptlang.org/">
    <img src="https://img.shields.io/badge/typescript-5.5-3178c6?style=flat-square&logo=typescript&logoColor=white">
  </a>
  <a href="https://mozilla.github.io/pdf.js/">
    <img src="https://img.shields.io/badge/pdf.js-4.7-red?style=flat-square">
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-555?style=flat-square">
  </a>
</p>

## 📖 About

VimDF replaces Chrome's built-in PDF viewer with a modal, keyboard-driven one. It renders PDFs with [PDF.js](https://mozilla.github.io/pdf.js/) and wraps them in a Vim-style input layer — so reading a paper, thesis, or spec feels like editing in Vim: motions, marks, jump list, visual selection, hints, and all.

## ✨ Features

- **Vim-style navigation** — `j`/`k`/`h`/`l`, `gg`/`G`/`{n}G`, `Ctrl-d`/`Ctrl-u`/`Ctrl-f`/`Ctrl-b`
- **Tab navigation** (Vimium-compatible) — `J`/`K` previous/next tab, `g0`/`g$` first/last, `t` new tab, `x` close. Fills the gap left by Vimium not being able to bind keys on Chrome's PDF viewer
- **Search** — `/` to query, `n`/`N` to cycle matches
- **Fuzzy finder** (`T`) — Telescope-style picker across outline, figure/table captions, marks, highlights, and full text. Live preview with page thumbnail and highlighted snippet

  <p align="center">
    <img src="assets/store-screenshots/02-fuzzy-finder.png" alt="VimDF fuzzy finder with page preview" width="720">
  </p>

- **Marks** — `m{a-z}` to set, `'{a-z}` to jump back
- **Link hints** — `f` shows two-letter hint labels on every link in view, `F` opens in a new tab. After following a citation / internal link, `Ctrl-O` jumps back and `Ctrl-I` / `Tab` jumps forward through the history

  <p align="center">
    <img src="assets/store-screenshots/03-link-hints.png" alt="VimDF link hints over a PDF page" width="720">
  </p>
- **Jump list** — `Ctrl-O` / `Ctrl-I` / `Tab` to traverse your jump history (like Vim's `''` stack)
- **Outline sidebar** — `o` toggles table of contents, auto-focuses the section you're currently reading; `j`/`k` moves selection, `Enter` jumps
- **Caret mode** — `i` enters a Vim-modal caret over the text layer:
  - `h`/`l`/`w`/`b`/`e` for char/word motion, `W`/`B`/`E` for WORD motion
  - `j`/`k` column-aware line motion, `Ctrl-h`/`Ctrl-l` for column jumps
  - `0`/`^`/`$` line ends, `zz`/`zt`/`zb` caret-recentering
  - `v` / `V` / `Ctrl-V` for char / line / block VISUAL modes
  - `y` yank to clipboard, `H` save selection as persistent highlight
  - both operators take a motion or a text object, with counts:
    `yiw`, `yaw`, `yw`, `y$`, `2y3w`, `yy`, `Y` (= `y$`), and `Hiw` / `HH`
    to highlight the same ranges; `viw` / `vaw` select one in VISUAL
- **Download / Print** — `Ctrl-S` opens a finder-styled save dialog (defaults to `~/Downloads/`, remembers your last subfolder, `Ctrl-↵` for a native "Save as…" picker). `Ctrl-P` prints with page sizes matched to the PDF

  <p align="center">
    <img src="assets/store-screenshots/04-save-dialog.png" alt="VimDF save dialog" width="720">
  </p>

- **Publisher shims** — auto-redirects Science / OpenReview / ACM / arXiv viewer pages to the raw PDF so you stay in VimDF
- **Remembers last page** per document (toggleable). Also keeps within-page scroll position across **livereload reloads** — when a watcher regenerates a PDF and the iframe URL gets a cache-bust `?t=…`, VimDF treats it as the same document and restores your previous page + scroll offset, so the view doesn't jump on every recompile
- **Theming** — Auto/Dark/Light; customizable hint & status-bar colors
- **Keymap aliases** — bind your own keys to half/full-page scroll commands
- **Scrollable & searchable help** — `?` opens the keybinding reference; `j`/`k` to scroll, `/` to filter live

Press `?` inside the viewer for the full keybinding reference.

## 🚀 Installation

### From the Chrome Web Store

Install from the [**Chrome Web Store**](https://chromewebstore.google.com/detail/vimdf/ljjchallgifapclnhgoilmlijmncbahn).

On **Chrome 151+** that is the whole setup — local PDFs included. On older
builds, see [Local PDFs](#local-pdfs).

### From source (developer mode)

```bash
git clone https://github.com/tatsukamijo/vimdf.git
cd vimdf
npm install
npm run build
```

Then in Chrome:

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked** and select the `dist/` folder

> **Testing local PDFs?** Unpacked extensions are granted file access
> automatically, Web Store installs are not. A `file://` regression will pass
> in `dist/` and fail for every real user — so verify with **Details** →
> **Allow access to file URLs** turned *off*.

## 💡 Usage

Once installed, any PDF you open — over `http(s)` or `file://` — is automatically handled by VimDF. It catches PDFs whether they open as their own tab or are embedded in a page's `<iframe>` (e.g. a live-preview server), and whether or not the URL ends in `.pdf` (it also inspects the response `Content-Type`). Press `?` to see all keybindings.

Settings live in the extension's Options page (right-click the toolbar icon → Options). Theme, scroll steps, zoom step, page-scroll aliases, link-hint colors, status-bar colors, and per-document last-page persistence are all configurable and sync across Chrome profiles.

### Local PDFs

On **Chrome 151+**, VimDF registers itself as the browser's handler for
`application/pdf`, so PDFs on your disk open in VimDF with nothing to
configure. The Options page has an **Open PDFs in VimDF** switch if you ever
want PDFs — local and web — back in Chrome's viewer.

On **older builds** the only route to a `file://` URL is the
**Allow access to file URLs** checkbox on VimDF's `chrome://extensions` card.
Chrome leaves it off for every Web Store install and refuses to evaluate any
interception rule against a local file until it is on — silently, which is
why a local PDF used to just open in Chrome's viewer with no explanation.
VimDF now says so, and offers a way to the checkbox.

Either way, you can always **drop a PDF onto the viewer** or pick one from
the prompt. Reading a file you hand over directly needs no permission at all,
and the document keeps its marks, highlights and last page.

### Using an AI side panel (Claude in Chrome, …) with a PDF

Chrome does not let one extension look inside another's pages, so a
page-reading assistant cannot see into the viewer itself. On **Chrome 151+**
VimDF works around that: a web PDF stays on its own URL, and VimDF copies the
document's text — all pages, the title, and which page you are on — into the
tab, off-screen, where such tools read it like any web page. Open the side
panel on a PDF and ask away.

- It is the **text** only. Figures, equations rendered as images, and layout
  are not visible to the assistant.
- Nothing leaves your machine because of this; the text sits in the tab, and
  only tools you have allowed to read that tab see it. It is not done for
  PDFs embedded inside another site's page.
- PDFs on GitHub, `.pdf` links a server labels as something other than a
  PDF, and PDFs inside an `<iframe>` still open at a `chrome-extension://`
  address and stay unreadable. Local files are readable only if both VimDF
  and the assistant have **Allow access to file URLs** turned on.

## 🛠 Development

```bash
npm run dev        # Vite dev server with HMR
npm run build      # production bundle in dist/
npm run typecheck  # tsc --noEmit
```

The codebase is roughly:

```
src/
├── background/service-worker.ts   # DNR rules to intercept PDF navigations
├── common/settings.ts             # chrome.storage.sync schema + migrations
├── options/                       # options page (HTML/CSS/TS)
└── viewer/                        # the viewer itself
    ├── viewer.ts                  # PDF.js integration, state persistence
    ├── vim-controller.ts          # root keydown dispatcher
    ├── caret-mode.ts              # modal text-caret navigation & selection
    ├── finder.ts                  # Telescope-style fuzzy finder (T)
    ├── hints.ts                   # link-hint overlay
    ├── outline.ts                 # sidebar TOC
    ├── search.ts                  # / search controller (PDF.js find)
    ├── marks.ts                   # per-doc mark persistence
    ├── highlights.ts              # user-saved highlights layer
    ├── print.ts                   # rasterised print + PDF download
    ├── save-dialog.ts             # modal filename picker for Ctrl-S
    └── continuous-scroll.ts       # rAF-driven smooth scroll for held keys
```

## 🔧 Tech

- [PDF.js](https://github.com/mozilla/pdf.js) for rendering
- [@crxjs/vite-plugin](https://crxjs.dev/vite-plugin/) for MV3 bundling
- TypeScript, Vite, Chrome Extension Manifest V3

## 👤 Author

Tatsuya Kamijo — <tatsukamijo@icloud.com>

## 📝 License

[MIT](LICENSE)
