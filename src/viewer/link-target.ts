/**
 * Where a link out of the PDF opens.
 *
 * Normally the viewer *is* the tab, so an external link simply navigates it.
 * On the MIME-handler route (Chrome 151+) the viewer is a frame inside
 * Chrome's wrapper document, and a plain navigation would load the target
 * inside that frame — under the PDF's URL, with the PDF's title, and broken
 * outright for any site that refuses to be framed. There, links have to aim
 * at the top of the tab.
 *
 * Decided once at startup, before any pane exists.
 */

let top = false;
let documentUrl = "";

/** @param url What the tab is showing — the PDF's own address. */
export function sendExternalLinksToTop(url: string): void {
  top = true;
  documentUrl = url;
}

export function externalLinksGoToTop(): boolean {
  return top;
}

/**
 * The URL to open when a link is followed into a new tab.
 *
 * A link to somewhere else in the same PDF is `#dest`, relative to this
 * frame. As a tab of its own that resolves to a bare `viewer.html#dest` with
 * no document behind it, so open the PDF itself instead.
 */
export function newTabUrl(link: HTMLAnchorElement): string {
  const internal = link.getAttribute("href")?.startsWith("#") ?? false;
  return top && internal && documentUrl ? documentUrl : link.href;
}
