# Changelog

All notable changes to VimDF will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.8.1] - 2026-12-05

### Changed
- VimDF no longer requests the `tabs` permission. The tab commands
  (`J`, `K`, `t`, `x`, …) only switch, open and close tabs, which needs no
  access to other tabs' URLs or titles

## [0.8.0] - 2026-12-05

### Added
- **Other extensions can read the PDF you have open** (Chrome 151+). An AI
  side panel such as Claude in Chrome used to see a VimDF tab as an
  off-limits `chrome-extension://` page and had to go find the paper
  elsewhere. Web PDFs now stay on their real URL, and VimDF publishes the
  document's text — every page, plus its title and the page you are on —
  into the tab where page-reading tools can pick it up
  - Text only: Chrome still keeps other extensions out of the viewer
    itself, so figures and layout stay invisible to them
  - Never done for a PDF embedded in someone else's page, and withdrawn when
    you drop a different file onto the viewer
  - PDFs on GitHub, `.pdf` links a server labels as something other than
    a PDF, PDFs served with `Content-Security-Policy: sandbox` (OpenReview
    does this), and PDFs inside an `<iframe>` still open at the old
    `viewer.html?file=…` address and stay unreadable to other extensions.
    So do local files, unless both VimDF and the other extension have
    "Allow access to file URLs" turned on

### Changed
- On Chrome 151+ a web PDF opens through VimDF's `application/pdf` handler
  registration instead of a redirect, the way local files already did. The
  address bar keeps the document's own URL, and reload, bookmarks and
  "copy link" all refer to the PDF rather than to the extension
  - The whole file is fetched before the first page appears, so a very large
    PDF on a slow connection shows `Loading…` for longer than before
  - A PDF the server marks as a download (`Content-Disposition:
    attachment`) now downloads, as the server asked. So does an arXiv,
    OpenReview or ACM link answered with a type other than
    `application/pdf`
- The **Open PDFs in VimDF** switch in Options now covers web PDFs too. It
  only ever affected local files before — web PDFs kept opening in VimDF
  with it off
- On Chrome 151+, links out of a full-tab PDF navigate the tab rather than
  the frame the viewer now sits in

## [0.7.1] - 2026-10-20

### Fixed
- `gg`, `G`, `{n}G` and `:{n}` did nothing once a pane was zoomed wider
  than itself — easy to hit in the narrower split pane. Marks, finder page
  jumps and caret-mode `gg` / `G` had the same problem

## [0.7.0] - 2026-10-18

### Added
- **Split view.** `Ctrl-w v` opens a second view of the same PDF side by
  side, `Ctrl-w s` stacks it — for keeping a figure, table or equation in
  sight while reading elsewhere. The new pane starts at the current view
  and shares the open document, so it costs rendering only
  - Move between panes with `Ctrl-w w` / `Ctrl-w h j k l`, or just
    `Ctrl-h j k l` (vim-tmux-navigator style). `Ctrl-w c` / `Ctrl-w o`
    close this pane / keep only this one, `Ctrl-w x` swaps the two views.
    `W` stands in for `Ctrl-w` on Windows / Linux, where Chrome keeps it
  - Scroll, zoom, `gg` / `G`, marks, the finder, caret mode (`i`, visual,
    `y` / `H`) and `Ctrl-O` / `Ctrl-I` act on the focused pane. Each pane
    keeps its own jump list, as Vim does per window. Search and the
    outline stay with the main pane
  - `f` / `F` hint links in both panes; following one moves focus to the
    pane that jumped
- **`:` command line.** `:q` / `:wq` / `:x` / `:close` close the pane,
  `:only` keeps just this one, `:vsp` / `:sp` split, `:{n}` goes to page n.
  Vim's abbreviations work (`:clo`, `:on`, `:vs`), `Up` / `Down` recall
  earlier commands, and full-width IME input is folded to ASCII

## [0.6.2] - 2026-10-18

### Added
- **Option to swap the `J` / `K` tab direction**, for vertical tabs. `J` / `K`
  follow Vimium's horizontal-strip convention — `J` previous, `K` next — which
  reads upside down in a vertical tab list, where the previous tab sits above.
  Ticking "Swap J / K tab direction" in Options makes `J` move to the tab below
  and `K` to the one above. Takes effect immediately in open PDFs

## [0.6.1] - 2026-10-17

### Fixed
- **`w` / `b` / `e` ran across line ends into the next row's first word.**
  pdf.js drops the whitespace between two rows, so the last word of one row
  and the first of the next looked like a single word — `e` on "Srinivasa"
  landed at the end of "University" on the line below. Word motions now
  break where the text layer shows a gap or a row change, the same rule
  `iw` / `aw` already used. Covers `W` / `B` / `E` and operator forms like
  `yw` / `ye`

## [0.6.0] - 2026-09-11

### Added
- **`y` and `H` now take a motion or a text object**, in caret mode and not
  just over a visual selection. `yiw` yanks the word under the caret, `yaw`
  takes its trailing space too, `yw` / `ye` / `yb` / `y0` / `y$` / `yj` / `yk`
  operate over the matching motion, `yy` takes whole rows and `Y` yanks to the
  end of the row (Neovim's default, not classic Vim's `Y` == `yy`). Counts
  work on both sides and multiply, so `2y3w` takes six words. Every form works
  with `H` as well, which saves the same range as a highlight — `Hiw`, `HH`
- **`iw` / `aw` / `iW` / `aW` in visual mode.** `viw` selects the word under
  the caret; from V-LINE it drops to charwise, as in Vim. The object replaces
  the selection rather than extending it
- **`W` / `B` / `E` motions** (punctuation folded into the word) and **`^`**
  as a row-start motion
- **The half-typed command is now visible** next to the mode label, the way
  Vim's `showcmd` shows it, and a completed operator briefly paints the range
  it took. `Esc` cancels a pending command and stays in caret mode

### Fixed
- **`{n}G` jumped to the last page instead of page n.** A bare `Shift`
  keydown reaches the caret dispatcher, where it fell through to the count
  consumer and cleared the digits — so the Shift needed to type `G` always
  ate the count that preceded it

### Notes
- Three places the text layer can't match Vim exactly, all deliberate: `j`/`k`
  are geometric display-line moves, so a linewise yank over them is really
  Vim's `gj`/`gk`; a linewise yank appends no trailing newline, because the
  document contains no newline character to take; and `aw` synthesises its
  trailing space when pdf.js left no space character between two words

## [0.5.1] - 2026-09-10

### Fixed
- **`y` now yanks on publisher sites that wrap the PDF in an iframe** — IEEE
  Xplore and every site shaped like it. `/stamp/stamp.jsp` is an HTML shell
  whose whole body is one full-viewport `<iframe>` pointing at the PDF, so
  VimDF's viewer commits inside that iframe rather than as the tab's own
  document. Chrome disables `navigator.clipboard.writeText()` by default in
  a frame cross-origin to its parent — the `clipboard-write` permissions
  policy defaults to `'self'`, and only the *embedding* page can grant it
  back with `allow="clipboard-write"`, which these pages don't. No extension
  permission can override it, because the check runs before any extension
  permission is consulted. VimDF now falls back to a copy path that isn't
  policy-gated, so yanking works in an embedded viewer as it does in a
  top-level one
- **A failed yank no longer throws the selection away.** `y` used to drop
  back to caret mode either way, so a blocked copy cost the selection too;
  it now stays put for a retry

## [0.5.0] - 2026-09-08

### Added
- **Local PDFs open in VimDF with no setup on Chrome 151+.** VimDF now
  registers as the browser's handler for `application/pdf` via the
  `mime_types_handler` manifest key, so Chrome hands it the document
  directly rather than VimDF having to intercept the request. Where that
  path is taken the address bar keeps the document's real URL — local PDFs
  now read `file:///…` instead of `viewer.html?file=…` — and Chrome passes
  on the response it already fetched instead of VimDF issuing a second
  request, so single-use URLs and PDFs delivered by POST work too. The
  existing redirect rules still fire first for the `http(s)` URLs they match,
  which keeps those on the old `viewer.html?file=…` form. A new **Open PDFs
  in VimDF** switch on the options page hands PDFs back to Chrome's viewer
  without uninstalling
- **Drop a PDF onto the viewer to open it**, or pick one from the prompt.
  Reading a file handed over directly needs no permission of any kind, so
  this works regardless of Chrome version or file-access setting. The
  document keeps its marks, highlights and last page
- **The options page reports whether local PDFs will actually open**, instead
  of unconditional prose telling you to tick a box you may not need, with a
  button through to the setting when you do

### Fixed
- **Local PDFs silently opened in Chrome's viewer instead of VimDF.**
  Chromium skips declarativeNetRequest evaluation entirely for `file://`
  requests unless the user has enabled "Allow access to file URLs" — nothing
  is logged and the rule still shows up in `getDynamicRules()`, so the
  failure was invisible. That checkbox is off by default for Web Store
  installs and **on** by default for unpacked ones, which is why local PDFs
  worked in a development build and not in the published extension. VimDF now
  detects the state and explains it, and on Chrome 151+ no longer needs it
- **A local PDF that couldn't be read left a blank page.** pdf.js reports
  every `file://` failure as `MissingPDFException`, which VimDF's bot-check
  heuristic read as "the server sent an interstitial" and bounced out to
  Chrome's viewer without writing a status message — or, on a second attempt
  within 30 seconds, blamed a login wall for a file on disk. Local files are
  now excluded from that path and get a real explanation plus a file picker
- **`file://` PDFs with a query or fragment were never intercepted.** The
  local rule anchored `$` immediately after `.pdf`, unlike the `http` rule, so
  a cache-busted livereload URL (`paper.pdf?t=…`) or a deep link
  (`paper.pdf#page=3`) fell through to Chrome's viewer
- Case-insensitive URL matching is now stated explicitly on every redirect
  rule rather than relying on a default that changed in Chrome 118
- `withCredentials` is no longer set on the `file://` and in-memory load
  paths, where it means nothing
- **Every page load logged two warnings on the extension's error card.** Vite
  emits `<link rel="modulepreload" crossorigin>` for shared chunks; on an
  extension page Chrome then declines to reuse the preload ("cross-world
  extension resource mismatch") and follows up with "preloaded ... but not
  used". The hint bought nothing — these modules load from local disk — so it
  is no longer emitted

## [0.4.6] - 2026-07-21

### Added
- **Arrow keys navigate the outline.** With the outline focused, `↓`/`↑` move
  the selection just like `j`/`k` instead of scrolling the document away
  from under the focus (#4)
- **Outline sections collapse and expand.** With the outline focused, `h`/`←`
  collapses the selected section (on a leaf or collapsed section, jumps to
  the parent) and `l`/`→` expands it (on an expanded section, steps into the
  first child) — VS Code / ARIA tree-view semantics. Sections with children
  show a `▾`/`▸` marker. Vim's fold commands work too: `za`/`zo`/`zc`
  (toggle/open/close, `zc` from inside closes the enclosing section),
  `zA`/`zO`/`zC` (recursive), `zm`/`zr` (fold more/less by level),
  `zM`/`zR` (close/open all) (#4)
- **Paging keys stay inside a focused outline.** `Ctrl-d`/`Ctrl-u`/
  `Ctrl-f`/`Ctrl-b` (and their user-defined aliases) move the selection by
  half / full sidebar pages, and `gg`/`G` jump to the first / last section —
  instead of scrolling the document out from under the outline focus
- **`o` on an open-but-unfocused outline is configurable.** Default keeps
  the existing toggle (close). A new option in the settings page switches
  it to refocus the outline instead — `Ctrl-h` refocuses in either mode (#4)

## [0.4.5] - 2026-07-21

### Fixed
- **PDF links behind a bot-check interstitial (e.g. ScienceDirect) no longer
  dead-end at "Invalid PDF structure".** Two changes:
  - The generic `.pdf` redirect rule now only matches a `.pdf` at the end of
    the URL *path*, not inside the query string. ScienceDirect's
    `…/pdfft?md5=…&pid=…-main.pdf` links answer the first navigation with a
    Cloudflare "Are you a robot?" page; the old rule redirected at the
    request stage, so the viewer fetched that HTML and failed — and the user
    never saw the challenge. Now the challenge renders natively, and once
    solved the real `application/pdf` response is picked up by the existing
    Content-Type catch-all and opens in VimDF. Query-only `.pdf` URLs that
    do serve PDF bytes are still caught by the same catch-all
  - When the viewer's fetch comes back as something that isn't a PDF (bot
    check, login wall, HTML at a `.pdf` path, 404), it now installs a
    one-shot session bypass rule — scoped to that tab and exact URL — and
    re-navigates, letting the browser show the page the server actually
    served. The bypass disarms once that page finishes loading, so the
    follow-up visit — post-captcha, now carrying the clearance cookie — is
    intercepted by VimDF again. A per-tab guard stops the viewer from
    bouncing in a loop on URLs that persistently serve non-PDF content.
    Embedded viewers (e.g. a LaTeX livereload iframe reloading a
    half-written PDF mid-compile) never bypass — there the transient error
    is correct, and the next reload lands back in VimDF

## [0.4.4] - 2026-06-22

### Fixed
- **GitHub `/blob/` PDF links no longer fail with "invalid PDF structure".**
  A URL like `github.com/<owner>/<repo>/blob/<path>.pdf` is GitHub's HTML
  viewer page (`Content-Type: text/html`), not the PDF bytes — the generic
  `.pdf` rule matched the suffix and handed that HTML to the viewer. A new,
  higher-priority redirect rule rewrites such links to the raw host
  (`raw.githubusercontent.com/<owner>/<repo>/<path>.pdf`), which serves the
  actual file. Same shape as the existing Science.org rewrite

## [0.4.3] - 2026-05-26

### Fixed
- **`Cmd`-modified keys no longer trigger plain-key Vim bindings.** `Cmd+O`
  used to open the outline (the dispatcher matched on `e.key === "o"`
  without checking modifiers); same story for `Cmd+F` entering hint mode,
  `Cmd+T` double-firing "new tab", `Cmd+±` / `Cmd+0` overriding browser
  zoom, etc. The plain-key switch now skips when Ctrl / Meta (Cmd) / Alt is
  held, so browser and system shortcuts pass through. Shift is still
  allowed — it's how we get `T` / `J` / `K` / `H` / `L` / `G` / `N` from
  their lowercase counterparts. `Ctrl-{d,u,f,b,o,i}` and user-defined
  aliases are matched earlier and unaffected
- **One-shot download-CGI links no longer fail with "Invalid PDF
  structure".** The 0.4.1 Content-Type catch-all was intercepting *every*
  `application/pdf` response, including endpoints that send
  `Content-Disposition: attachment` — single-use download tokens, signed-
  once URLs, etc. The redirect happens after the original response, so the
  viewer's subsequent `getDocument()` was a fresh request the server
  rejected with HTML, which PDF.js then tried to parse as a PDF. The
  catch-all now sets `excludedResponseHeaders: content-disposition:
  attachment*` so the browser handles those natively (downloads them).
  URL-pattern rules (`.pdf` suffix, arXiv, OpenReview, etc.) are unchanged

## [0.4.2] - 2026-05-23

### Changed
- **Livereload-friendly position preservation.** When a PDF is regenerated
  and re-opened with a cache-busted query (`paper.pdf?t=...`, common for
  LaTeX watchers / live-preview servers), VimDF now treats it as the same
  document. The page-state storage key strips well-known cache-bust params
  (`t`, `_`, `v`, `cb`, `ts`, `r`) and the URL fragment, and the persisted
  state now includes within-page `scrollTop` in addition to page number —
  so a recompile no longer jumps the view back to page 1 / top. Saves are
  trailing-debounced (150 ms) on both `pagechanging` and the container's
  `scroll` event so continuous scrolling doesn't hammer `chrome.storage`

### Fixed
- **Embedded PDFs needed a click before keys worked.** A PDF loaded in an
  `<iframe>` (the case 0.4.1 started intercepting) kept keyboard focus on
  the host page, so `j` / `k` scrolled the host until the user clicked the
  PDF. Cross-origin iframes can't grab focus on themselves; a tiny content
  script on the host page now listens for a `postMessage` from the viewer
  and calls `iframe.focus()` on the originating iframe. No new permission
  required — `matches: ["<all_urls>"]` is covered by the existing
  `<all_urls>` host permission, so existing users aren't auto-disabled

## [0.4.1] - 2026-05-23

### Changed
- **VimDF now also takes over PDFs that aren't plain top-level `.pdf` tabs.**
  Two cases that previously fell through to Chrome's built-in viewer:
  - **PDFs embedded in an `<iframe>`** — e.g. a live-preview server whose page
    is a thin HTML shell around `<iframe src="paper.pdf">`. The
    declarativeNetRequest rules were scoped to `MAIN_FRAME` only; they now also
    match `SUB_FRAME`
  - **PDFs served at extensionless URLs** — a new catch-all rule redirects any
    main- or sub-frame navigation whose response carries
    `Content-Type: application/pdf`, regardless of how the URL looks (local dev
    servers, object-store keys, endpoints that stream a PDF). Uses a
    `responseHeaders` rule condition (Chrome 128+), falling back to the
    URL-pattern rules on older Chrome

## [0.4.0] - 2026-05-16

### Added
- **Vimium-compatible browser history navigation**: `H` goes back, `L` goes forward in the active tab's history. Rounds out the Vimium-on-PDFs story started in 0.3.0 — Vimium itself can't bind these keys on Chrome's PDF viewer, so VimDF now mirrors them. Driven via `chrome.tabs.goBack` / `goForward` in the service worker; history-edge errors are swallowed so pressing `H` at the start of history is a silent no-op
  - Caret-mode `H` (save selection as highlight) is unaffected — caret mode handles its own keys before the normal-mode switch sees them

## [0.3.2] - 2026-05-12

### Fixed
- **Embedded images stopped rendering on many PDFs**: page backgrounds and vector boxes drew fine but raster figures (JBIG2 / JPEG2000 / OpenJPEG) came up blank, with `Warning: Dependent image isn't ready yet` flooding the console. Root cause: PDF.js 4.x compiles its image decoders as WebAssembly modules, and MV3's default CSP (`script-src 'self'`) blocks WASM compilation in extension pages. Added `'wasm-unsafe-eval'` to `content_security_policy.extension_pages` — the MV3-sanctioned keyword that allows WASM but not `eval()`, so the Web Store policy stays clean

## [0.3.1] - 2026-05-03

### Fixed
- **Notion (and other multi-param signed URLs) failed with HTTP 400**: clicking a PDF attachment in a Notion page surfaced `UnexpectedResponseException: Unexpected server response (400)`. The DNR redirect builds `viewer.html?file=<original-url>` by splicing the matched URL in verbatim (no percent-encoding), and the viewer was reading that back with `URLSearchParams.get("file")` — which silently truncates at the first `&` inside the URL. Notion's signed URL carries `?table=…&id=…&spaceId=…&userId=…&cache=v2` and 400s when those are missing. The viewer now grabs the raw tail of `location.search` after `?file=` so the full URL reaches PDF.js intact. Same fix unblocks any other signed URL that uses multiple query params (Drive previews, S3 with extra params, etc.)
- **Cookie-authenticated PDF fetches**: `withCredentials` was hard-coded `false`, so `getDocument` made anonymous cross-origin requests and any URL behind a session check (Notion attachments, Drive previews) failed. Now `true`, so cookies for the destination domain ride along on the fetch. Anonymous PDFs are unaffected — `withCredentials` only controls whether credentials are sent, not whether they're required

## [0.3.0] - 2026-05-03

### Added
- **Vimium-compatible tab navigation**: Vimium can't bind keys on Chrome's PDF viewer, so Vimium users had to drop back to `Ctrl+Tab` for tab moves while reading a PDF. VimDF now covers that gap with Vimium's tab keys (Web Store review feedback)
  - `J` / `K` — previous / next tab
  - `g0` / `g$` — first / last tab
  - `t` — new tab
  - `x` — close current tab
  - Intentionally **not** bound: `gt` / `gT` (would conflict with `T` for the fuzzy finder); `^`, `X`, `yt`, `<a-p>`, `W` (low-frequency or require extra permissions like `sessions`)

### Changed
- **Permissions**: Added `tabs` to `manifest.json` (required for `chrome.tabs.*` from the service worker)

## [0.2.0] - 2026-04-19

### Added
- **Download** (`Ctrl-S` / `Cmd-S`): Finder-styled save dialog to download the current PDF
  - Defaults to `~/Downloads/`; remembers the last subfolder you typed and pre-fills it next time
  - Type `papers/foo.pdf` to save under `~/Downloads/papers/` (missing subfolders are created)
  - `Ctrl-↵` / `Cmd-↵` opens Chrome's native "Save as…" picker for saving anywhere on disk
  - `Esc` cancels; click outside the dialog also cancels
- **Print** (`Ctrl-P` / `Cmd-P`): Native browser print with per-page size matching the PDF
  - Rasterises each page at 150 DPI into a hidden container; `@page` size is set from the PDF's own dimensions so there's no extra bottom margin vs. Chrome's built-in viewer
- **Scrollable & searchable help** (`?`): The keybinding reference is now a first-class Vim buffer
  - `j` / `k` scroll, `Ctrl-d` / `Ctrl-u` half-page, `Ctrl-f` / `Ctrl-b` full-page, `gg` / `G` top/bottom
  - `/` filters bindings live; `Esc` exits filter (or closes help)
- **Line-based fuzzy matching in finder** (`T`): Text hits are collected per-line (Telescope `live_grep` style) so match counts and ranking are much closer to `/` search
  - Per-page / total caps (25 / 400) keep large documents responsive
- **Jump list clarifications**: `Ctrl-O` / `Ctrl-I` / `Tab` traverse jump history after link follows, mark jumps, and outline jumps (documented in README & `?`)
- **Update notification toast**: After an extension update, the first PDF you open shows a bottom-right toast with the new version and a "What's New" button that opens the GitHub releases page. Auto-dismisses after 10s.
- **Finder jump precision + flash highlight (all entry kinds)**: Selecting any finder result (text hit, figure/table caption, section) now scrolls the hit line to the *vertical center* of the viewport and briefly flashes a yellow highlight on it, so the match is the most prominent thing on screen with equal context above and below. Per-line PDF-space geometry is captured during indexing for text/captions; sections use the XYZ/FitH coordinates already encoded in the outline destination.
- **Outline sidebar jumps flash too**: clicking an outline row in the `o` sidebar (or pressing Enter on a focused row) now scrolls-and-flashes the heading the same way the finder does, so sidebar nav and finder nav give identical visual feedback.

### Fixed
- **Marks survive zoom changes**: `ma` used to store the container's raw `scrollTop` / `scrollLeft`, so any zoom between set and `'a` landed you far from the original position (the scroll region rescales but the stored offset doesn't). Marks now anchor to a zoom-stable PDF-space point (page + `xPdf` / `yPdf`) captured via `viewport.convertToPdfPoint`, and `'a` converts back to pixels at the current zoom. Pre-existing marks keep working via a legacy scrollTop fallback; re-set them (`ma` again) to migrate.
- **`i` no longer yanks the viewport to a stale jump destination**: entering caret mode seeded from `lastJumpDest` unconditionally, so if you jumped (link / outline / finder) and then scrolled away, pressing `i` would snap the viewport back to the old target. Caret-mode now only adopts the jump dest when its landing point is still visible in the current viewport, and drops it otherwise.
- **Insert-mode focus passthrough**: `Ctrl-S` while in caret/insert mode no longer swallowed the save-dialog input's keystrokes
  - Root cause: the capture-phase `keydown` dispatcher in `vim-controller.ts` was intercepting `v` (for VISUAL mode) even when the dialog's `<input>` had focus, breaking `Cmd+V` paste
  - Fix: added a top-of-handler bail-out for `<input>`, `<textarea>`, and `contenteditable` targets so browser defaults always win inside form fields
- **Print bottom margin drift**: Print output matched Letter/A4 regardless of PDF size, leaving a tall blank strip on non-standard aspect ratios
  - Fix: `@page { size: <W>pt <H>pt; margin: 0 }` derived from the first page's viewport, and per-page wrapper boxes sized in pt

### Changed
- **README**: Added screenshots for fuzzy finder, link hints, and save dialog; documented download / print / searchable help; removed stale mention of Ctrl-F native find
- **Permissions**: Added `downloads` to `manifest.json` (required for `chrome.downloads.download`)

## [0.1.0] - 2026-04-18

### Added
- **Initial public release of VimDF** — Vim keybindings for PDF viewing in Chrome, built on PDF.js

#### Navigation
- Basic motions: `j` / `k` / `h` / `l`
- Page scrolling: `Ctrl-d` / `Ctrl-u` (half page), `Ctrl-f` / `Ctrl-b` (full page)
- Jumps: `gg` / `G` / `{n}G` for first / last / nth page
- Zoom: `+` / `=` / `-`, `0` to fit width

#### Search
- `/` to query, `n` / `N` to cycle matches (uses PDF.js `find` controller)

#### Marks & jumps
- `m{a-z}` to set a mark, `'{a-z}` to jump to it (persisted per document)
- `Ctrl-O` / `Ctrl-I` / `Tab` traverse jump history

#### Link hints
- `f` shows two-letter hint labels over every link in view; `F` opens in a new tab
- Customisable hint characters and colors

#### Outline sidebar (`o`)
- Table of contents with auto-focus on the section you're reading
- `j` / `k` to move selection, `Enter` to jump, `Esc` / `Ctrl-h` to release focus

#### Fuzzy finder (`T`)
- Telescope-style picker across outline, figure/table captions, marks, highlights, and full text
- Live preview with page thumbnail and highlighted snippet
- `Ctrl-j` / `Ctrl-k` to cycle, `Ctrl-d` / `Ctrl-u` to jump 8 rows, `Enter` to open

#### Caret mode (`i`)
- Modal caret over the text layer with full Vim motions:
  - `h` / `l` / `w` / `b` / `e` for char / word motion
  - `j` / `k` column-aware line motion; `Ctrl-h` / `Ctrl-l` for column jumps
  - `0` / `$` line ends; `zz` / `zt` / `zb` to recenter caret
- Visual modes: `v` (char), `V` (line), `Ctrl-V` (block)
- `y` to yank selection to clipboard; `H` to save selection as persistent highlight
- Right-click to remove a highlight

#### Viewer integration
- Replaces Chrome's built-in PDF viewer for `http(s)`, extension pages, and `file://` (with file access allowed)
- Publisher shims: auto-redirects Science / OpenReview / ACM / arXiv viewer pages to the raw PDF
- Remembers last page per document (toggleable)
- Theming: Auto / Dark / Light; customisable hint & status-bar colors
- Keymap aliases for half / full-page scroll commands
- Settings sync across Chrome profiles via `chrome.storage.sync`
