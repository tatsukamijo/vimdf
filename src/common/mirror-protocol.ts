/**
 * Messages the viewer posts to the wrapper document's content script to
 * mirror a PDF's text there. See src/viewer/text-mirror.ts for the why.
 */

/** Marker on every message, so the receiver can tell them from anything else. */
export const MIRROR_CHANNEL = "vimdf.mirror";

export type MirrorPayload =
  /** A document is open; anything mirrored before it is stale. */
  | { type: "begin"; title: string; url: string; pages: number; page: number }
  /** Text of some pages, in order. Sent in batches. */
  | { type: "pages"; items: Array<{ n: number; text: string }> }
  /** All pages sent. `empty`: none of them had any text (a scan). */
  | { type: "end"; empty: boolean }
  /** The page the reader is looking at changed. */
  | { type: "page"; page: number }
  /** Withdraw everything. */
  | { type: "clear" };

export type MirrorMessage = MirrorPayload & { channel: typeof MIRROR_CHANNEL };
