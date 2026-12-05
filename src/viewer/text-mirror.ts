/**
 * Publishes the open PDF's text into the tab's own document, so that other
 * extensions — an AI side panel, a reader tool — can read what the user is
 * reading.
 *
 * Why this is needed at all: the viewer is an extension page, and Chrome
 * walls extension pages off from every other extension. Nothing outside
 * VimDF can look inside this frame, however the tab was opened.
 *
 * Why it is possible: on the MIME-handler route (Chrome 151+) a top-level
 * PDF tab is not the viewer itself. Chrome keeps the tab on the document's
 * real URL and shows a wrapper document there, with the viewer in a frame
 * inside it. That wrapper is an ordinary page, our content script runs in
 * it, and whatever the content script writes into its DOM is readable like
 * any web page's text. So: extract the text here, post it to the wrapper,
 * and let the content script (src/content/focus-pdf-iframe.ts) lay it out
 * off-screen.
 *
 * It is text only. Other extensions still cannot reach into the viewer
 * frame itself, so figures and layout stay invisible to them.
 *
 * **Never mirrored into someone else's page.** A PDF embedded in a web page
 * (`<iframe>`, `<embed>`, `<object>`) has that page as its parent, and
 * handing it the text of a possibly cross-origin document would be a leak.
 * `StreamInfo.embedded === false` is what says the parent is Chrome's own
 * wrapper; without a stream at all (the `viewer.html?file=…` route) there is
 * no wrapper and nothing is sent.
 */

import {
  MIRROR_CHANNEL,
  type MirrorMessage,
  type MirrorPayload,
} from "../common/mirror-protocol";
import type { Viewer } from "./viewer";

/** The slice of `StreamInfo` the mirror depends on. */
export interface MirrorTarget {
  /** True when the PDF sits inside another page rather than its own tab. */
  embedded: boolean;
  /** What the user navigated to. */
  url: string;
}

export interface TextMirror {
  /** Withdraw the text — the document on screen is no longer the tab's. */
  clear(): void;
}

// Keep each message comfortably small: text is extracted a page at a time
// anyway, and a thousand-page book in one message would stall both frames.
const BATCH_PAGES = 8;
const BATCH_CHARS = 200_000;
const PAGE_DEBOUNCE_MS = 150;

const NO_MIRROR: TextMirror = { clear: () => {} };

/**
 * Start mirroring `viewer`'s current document. Call once, after a successful
 * load of the document the tab was opened for.
 */
export function startTextMirror(
  viewer: Viewer,
  target: MirrorTarget,
): TextMirror {
  if (target.embedded !== false) return NO_MIRROR;
  if (window.parent === window) return NO_MIRROR;
  const doc = viewer.pdfDocument;
  if (!doc) return NO_MIRROR;

  let stopped = false;
  // The document can be swapped in place (a dropped file); the text of
  // whatever replaced it does not belong at this tab's URL.
  const live = (): boolean => !stopped && viewer.pdfDocument === doc;

  const post = (payload: MirrorPayload): void => {
    // "*" because the wrapper's origin is the PDF's, which may differ from
    // the navigated URL after a redirect. `embedded === false` above is what
    // guarantees the parent is Chrome's wrapper and not a third-party page.
    window.parent.postMessage(
      { channel: MIRROR_CHANNEL, ...payload } as MirrorMessage,
      "*",
    );
  };

  post({
    type: "begin",
    title: viewer.docTitle,
    url: target.url,
    pages: doc.numPages,
    page: viewer.currentPage,
  });

  let pageTimer: number | undefined;
  const onPageChanging = (): void => {
    if (!live()) return;
    if (pageTimer !== undefined) window.clearTimeout(pageTimer);
    pageTimer = window.setTimeout(() => {
      if (live()) post({ type: "page", page: viewer.currentPage });
    }, PAGE_DEBOUNCE_MS);
  };
  viewer.eventBus.on("pagechanging", onPageChanging);

  const stop = (): void => {
    stopped = true;
    if (pageTimer !== undefined) window.clearTimeout(pageTimer);
    viewer.eventBus.off("pagechanging", onPageChanging);
  };

  void (async () => {
    let batch: Array<{ n: number; text: string }> = [];
    let batchChars = 0;
    let anyText = false;
    const flush = (): void => {
      if (batch.length === 0) return;
      post({ type: "pages", items: batch });
      batch = [];
      batchChars = 0;
    };

    for (let n = 1; n <= doc.numPages; n++) {
      if (!live()) return;
      let text = "";
      try {
        const page = await doc.getPage(n);
        const content = await page.getTextContent();
        text = content.items
          .map((item) =>
            "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "",
          )
          .join("")
          .trim();
      } catch {
        // One unreadable page shouldn't cost the rest of the document.
      }
      if (!live()) return;
      if (text) anyText = true;
      batch.push({ n, text });
      batchChars += text.length;
      if (batch.length >= BATCH_PAGES || batchChars >= BATCH_CHARS) {
        flush();
        // Let rendering and input have the thread between batches.
        await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
    }
    if (!live()) return;
    flush();
    post({ type: "end", empty: !anyText });
  })();

  return {
    clear(): void {
      if (stopped) return;
      stop();
      post({ type: "clear" });
    },
  };
}
