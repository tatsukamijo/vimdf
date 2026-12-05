import type { MirrorMessage } from "../common/mirror-protocol";

// Type-only import above, and the channel name spelled out here rather than
// imported: this script runs in every page, and a value import would make
// each of them fetch a second module for one string.
const MIRROR_CHANNEL: MirrorMessage["channel"] = "vimdf.mirror";

// Pulls focus onto the VimDF viewer iframe when it's embedded in a host
// page (e.g. a LaTeX live-preview wrapper around `<iframe src="paper.pdf">`).
//
// The viewer.html loaded inside the iframe attaches its keydown handler to
// its own document, but a cross-origin iframe can't transfer focus to
// itself — the inner window can `.focus()` its own elements all day, but
// the iframe element in the parent still doesn't receive focus, so the
// user's keys go to the parent's body (= browser scroll) until they click
// the PDF. The parent CAN focus its child iframe regardless of origin, so
// this script runs in every page, listens for a `vimdf:loaded` postMessage
// from the viewer, finds which iframe sent it, and focuses that element.
//
// Top-level PDF tabs (no parent frame) don't need this — the tab itself
// has natural focus.

window.addEventListener("message", (event) => {
  if (!event.origin.startsWith("chrome-extension://")) return;
  if (event.data !== "vimdf:loaded") return;
  for (const iframe of document.querySelectorAll("iframe")) {
    if (iframe.contentWindow === event.source) {
      iframe.focus();
      return;
    }
  }
});

// ---------------------------------------------------------------------------
// Text mirror.
//
// When Chrome opens a PDF through VimDF's MIME-handler registration, the tab
// stays on the PDF's real URL and *this* document is the wrapper Chrome puts
// there, with the viewer in a frame inside it. The viewer is an extension
// page, which no other extension may look into — so it posts the document's
// text out here, and we lay it out in this (ordinary, readable) page for
// anything that reads pages as text: an AI side panel, a reader tool.
//
// See src/viewer/text-mirror.ts for the sending side, and for why the text
// is never sent to a page that merely embeds a PDF.

const OWN_ORIGIN = `chrome-extension://${chrome.runtime.id}`;
const MIRROR_ID = "vimdf-text-mirror";

let mirrorRoot: HTMLElement | null = null;
let mirrorHeader: HTMLElement | null = null;
let mirrorInfo = { title: "", url: "", pages: 0 };
let titleBeforeMirror: string | null = null;

function headerText(page: number): string {
  const { title, url, pages } = mirrorInfo;
  return (
    "This tab is a PDF open in the VimDF viewer. " +
    "Below is the text extracted from it, page by page; " +
    "figures and layout are not included.\n" +
    (title ? `Title: ${title}\n` : "") +
    `Source: ${url}\n` +
    `Pages: ${pages}\n` +
    `The reader is currently on page ${page}.`
  );
}

function clearMirror(): void {
  mirrorRoot?.remove();
  mirrorRoot = null;
  mirrorHeader = null;
  if (titleBeforeMirror !== null) {
    document.title = titleBeforeMirror;
    titleBeforeMirror = null;
  }
}

function setTabTitle(title: string): void {
  // The wrapper has no <title>, so the tab would otherwise show the bare URL
  // — the viewer's own title is a frame deep and never reaches the tab strip.
  // `document.title = …` is a no-op in a document without a <head>.
  if (!document.head) {
    document.documentElement.prepend(document.createElement("head"));
  }
  if (titleBeforeMirror === null) titleBeforeMirror = document.title;
  document.title = title ? `${title} — VimDF` : "VimDF";
}

function handleMirror(msg: MirrorMessage): void {
  switch (msg.type) {
    case "begin": {
      clearMirror();
      mirrorInfo = { title: msg.title, url: msg.url, pages: msg.pages };
      const root = document.createElement("div");
      root.id = MIRROR_ID;
      // Off-screen rather than `display: none` or `aria-hidden`: it has to
      // stay part of the page's readable text. Kept out of translation —
      // nobody sees this copy, and a translate bar offering to translate an
      // invisible page is just noise.
      root.translate = false;
      root.className = "notranslate";
      root.style.cssText =
        "position:absolute;left:-99999px;top:0;width:1px;height:1px;" +
        "overflow:hidden;white-space:pre-wrap";
      const header = document.createElement("p");
      header.textContent = headerText(msg.page);
      root.appendChild(header);
      (document.body ?? document.documentElement).appendChild(root);
      mirrorRoot = root;
      mirrorHeader = header;
      setTabTitle(msg.title);
      return;
    }
    case "pages": {
      if (!mirrorRoot) return;
      for (const { n, text } of msg.items) {
        const section = document.createElement("section");
        const heading = document.createElement("h2");
        heading.textContent = `Page ${n}`;
        const body = document.createElement("p");
        // textContent only: this is text out of an arbitrary PDF, landing in
        // a web page's DOM.
        body.textContent = text;
        section.append(heading, body);
        mirrorRoot.appendChild(section);
      }
      return;
    }
    case "end": {
      if (!mirrorRoot || !msg.empty) return;
      const note = document.createElement("p");
      note.textContent =
        "This PDF has no extractable text — it is probably scanned images.";
      mirrorRoot.appendChild(note);
      return;
    }
    case "page": {
      if (mirrorHeader) mirrorHeader.textContent = headerText(msg.page);
      return;
    }
    case "clear":
      clearMirror();
      return;
  }
}

window.addEventListener("message", (event) => {
  // Exactly our own extension — not `startsWith("chrome-extension://")` as
  // above, where the worst a stranger can do is move focus.
  if (event.origin !== OWN_ORIGIN) return;
  const data = event.data as Partial<MirrorMessage> | null;
  if (!data || data.channel !== MIRROR_CHANNEL) return;
  // And from a frame sitting directly in this document.
  const source = event.source as Window | null;
  if (!source || source.parent !== window) return;
  handleMirror(data as MirrorMessage);
});
