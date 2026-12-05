// Service worker for VimDF.
//
// Registers dynamic declarativeNetRequest rules that redirect PDF requests
// to our viewer. We use dynamic rules (not a static rule_resources file)
// because the redirect target must include the extension ID, which is only
// known at install time — and because which rules apply depends on whether
// Chrome's MIME-handler route is available (see `routeMode`).

// A `responseHeaders` rule condition (Chrome 128+). Not in @types/chrome
// 0.0.270 yet, so we model the slice of HeaderInfo we actually use.
interface ResponseHeaderMatch {
  header: string;
  values?: string[];
  /** Matches when the header is present with a value outside these. */
  excludedValues?: string[];
}

// PDF patterns we redirect to the viewer.
//
// Each rule is (regexFilter, fileRef[, responseHeaders]). The filter picks
// what to match; the fileRef is what we pass as the `file=` parameter to our
// viewer, using declarativeNetRequest backrefs (`\0`, `\1`, ...) against the
// filter. A rule that also sets `responseHeaders` only fires when the
// response carries a matching header — used to catch PDFs by Content-Type.
//
// For publishers whose "nice" viewer URL and the raw PDF differ only by a
// path segment (e.g. Science's /doi/epdf/ wrapper vs /doi/pdf/), we match
// both and rewrite on the fly so clicking from the HTML landing page still
// lands on a real PDF.
const REDIRECT_RULES: ReadonlyArray<{
  regexFilter: string;
  fileRef: string;
  priority?: number;
  responseHeaders?: ResponseHeaderMatch[];
  excludedResponseHeaders?: ResponseHeaderMatch[];
}> = [
  // GitHub: a `/blob/` URL ending in .pdf is GitHub's HTML viewer page, not
  // the PDF bytes (it answers `Content-Type: text/html`). Feeding that to the
  // viewer yields "invalid PDF structure". Rewrite to the raw host, which
  // serves the actual file. Same shape as the Science rule: nice URL vs raw
  // PDF differ by a path segment. Needs a higher priority than the generic
  // `.pdf` rule below, which also matches a blob URL's `.pdf` suffix.
  {
    regexFilter:
      "^https?://github\\.com/([^/]+/[^/]+)/blob/(.+?\\.pdf)(\\?.*)?$",
    fileRef: "https://raw.githubusercontent.com/\\1/\\2",
    priority: 2,
  },
  // Any URL whose *path* ends in .pdf (covers nature.com/articles/*.pdf,
  // direct links). Anchored to the path — `[^?#]*` — so a `.pdf` that only
  // appears inside the query string does NOT fire this request-stage
  // redirect. Example: ScienceDirect's
  // `/pii/<id>/pdfft?md5=…&pid=…-main.pdf` answers the first navigation
  // with a Cloudflare "are you a robot?" interstitial; redirecting at the
  // request stage would hand that HTML to the viewer ("Invalid PDF
  // structure") and the user never gets to solve the challenge. Left
  // alone, the challenge renders natively, and once it's passed the server
  // answers with a real PDF — which the Content-Type catch-all below then
  // routes to the viewer. Query-only `.pdf` URLs that do serve PDF bytes
  // directly are likewise caught by that catch-all, one response later.
  { regexFilter: "^https?://[^?#]*\\.pdf([?#].*)?$", fileRef: "\\0" },
  // arXiv serves PDFs without a .pdf extension.
  {
    regexFilter: "^https?://arxiv\\.org/pdf/[^?#]+(\\?.*)?$",
    fileRef: "\\0",
  },
  // OpenReview.
  {
    regexFilter: "^https?://.*openreview\\.net/pdf\\?.*$",
    fileRef: "\\0",
  },
  // Science (science.org): /doi/pdf/... is the raw PDF; /doi/epdf/ and
  // /doi/reader/ are HTML wrappers around their in-house viewer. Normalize
  // any of the three to /doi/pdf/ so we always intercept the click before
  // their JS has a chance to swap in its own reader UI.
  {
    regexFilter:
      "^(https?://(?:www\\.)?science\\.org/doi/)(?:reader|e?pdf)(/.+)$",
    fileRef: "\\1pdf\\2",
  },
  // ACM Digital Library.
  {
    regexFilter: "^https?://dl\\.acm\\.org/doi/pdf/.+$",
    fileRef: "\\0",
  },
  // Catch-all by Content-Type. The rules above only match URLs that *look*
  // like PDFs (a `.pdf` suffix, or a known publisher path); this one matches
  // any top-level navigation the server answers with `Content-Type:
  // application/pdf`, whatever the URL looks like. That covers PDFs served at
  // extensionless routes — local dev servers (VS Code Live Server, `python
  // -m http.server`), object-store keys, API endpoints that stream a PDF.
  //
  // `responseHeaders` conditions match at the onHeadersReceived stage
  // (Chrome 128+), so the request reaches the server once before the
  // redirect fires — one extra fetch versus the URL rules above, which is
  // why those stay first as the fast path for the common `.pdf` case.
  {
    regexFilter: "^https?://.+",
    fileRef: "\\0",
    responseHeaders: [
      {
        header: "content-type",
        values: ["application/pdf*", "application/x-pdf*"],
      },
    ],
    // Skip when the server says "this is a download, not something to
    // render." Many such endpoints are one-shot download CGIs / signed-
    // once URLs that 4xx if refetched — and DNR's responseHeaders match
    // fires *after* the original response, so the viewer's subsequent
    // getDocument() is a fresh request the server rejects. Letting the
    // browser handle it natively downloads the PDF as intended.
    excludedResponseHeaders: [
      { header: "content-disposition", values: ["attachment*"] },
    ],
  },
  // Local files.
  //
  // Only ever consulted when the user has ticked "Allow access to file URLs"
  // on VimDF's chrome://extensions card. Chromium's
  // `RulesetManager::ShouldEvaluateRulesetForRequest` returns early for any
  // `file://` request from an extension without that grant, so the rule is
  // not merely unmatched — the whole ruleset is skipped, silently, with
  // nothing logged. That box is off by default for every Web Store install
  // and on by default for unpacked ones, which is why local PDFs work in a
  // dev build and not in the shipped extension.
  //
  // On Chrome 151+ this rule is not installed: the `mime_types_handler`
  // registration in vite.config.ts catches local PDFs with no grant at all.
  // It stays for older Chromium, where it remains the only path.
  //
  // Mirrors the http rule's shape rather than anchoring `$` straight after
  // `.pdf`, so a cache-busted livereload URL (`paper.pdf?t=…`) and a deep
  // link into a page (`paper.pdf#page=3`) both still match.
  { regexFilter: "^file://[^?#]*\\.pdf([?#].*)?$", fileRef: "\\0" },
];

// How PDFs reach the viewer on this browser.
//
//   - `legacy` — Chrome < 151, no `chrome.mimeHandler`. Every rule above
//     redirects to `viewer.html?file=…`, as it always has.
//   - `mime` — VimDF is the registered `application/pdf` handler and the user
//     has it switched on. Chrome then opens a top-level PDF *at its own URL*,
//     with the viewer in a frame inside a wrapper document, so the redirects
//     for those navigations are not installed. That matters beyond a tidier
//     address bar: a tab sitting on `chrome-extension://…` is off limits to
//     every other extension, so nothing else (an AI side panel, a reader
//     tool) can see the document. On its real URL the tab is an ordinary
//     page, and text-mirror.ts can publish the PDF's text into it.
//   - `off` — the handler exists but the user switched "Open PDFs in VimDF"
//     off. No rules at all: redirecting behind that switch's back is what
//     made it a no-op for web PDFs before.
type RouteMode = "legacy" | "mime" | "off";

interface MimeHandlerOptionsApi {
  getMimeHandlerOptions?: (
    mimeType: string,
  ) => Promise<{ enabled?: boolean } | undefined>;
}

// The Options page's copy of its "Open PDFs in VimDF" switch, for a worker
// that has `chrome.mimeHandler` but can't read the option through it.
const HANDLER_ENABLED_KEY = "vimdf_pdf_handler_enabled";

/** Throws when the handler exists but its state can't be read — the caller
 *  then leaves the installed rules alone rather than guess. */
async function routeMode(): Promise<RouteMode> {
  const api = (chrome as unknown as { mimeHandler?: MimeHandlerOptionsApi })
    .mimeHandler;
  if (!api) return "legacy";
  if (typeof api.getMimeHandlerOptions === "function") {
    const options = await api.getMimeHandlerOptions("application/pdf");
    return (options?.enabled ?? true) ? "mime" : "off";
  }
  const stored = await chrome.storage.local.get(HANDLER_ENABLED_KEY);
  return stored[HANDLER_ENABLED_KEY] === false ? "off" : "mime";
}

type RedirectRule = (typeof REDIRECT_RULES)[number];
type ResourceType = chrome.declarativeNetRequest.ResourceType;

/** A rule as installed: what to match, in which frames, and where to send it. */
interface InstalledRule {
  rule: RedirectRule;
  resourceTypes: ResourceType[];
  /** `regexSubstitution`, in full. */
  target: string;
}

const isGitHubRule = (r: RedirectRule): boolean =>
  r.fileRef.startsWith("https://raw.githubusercontent.com/");
const isScienceRule = (r: RedirectRule): boolean =>
  r.regexFilter.includes("science\\.org");

function rulesFor(mode: RouteMode): InstalledRule[] {
  if (mode === "off") return [];

  const { MAIN_FRAME, SUB_FRAME } = chrome.declarativeNetRequest.ResourceType;
  const viewerUrl = chrome.runtime.getURL("src/viewer/viewer.html");
  const toViewer = (r: RedirectRule): string => `${viewerUrl}?file=${r.fileRef}`;

  if (mode === "legacy") {
    // MAIN_FRAME: a PDF opened as its own tab. SUB_FRAME: a PDF embedded
    // in an <iframe> — e.g. a LaTeX live-preview server whose page is a
    // thin HTML shell around `<iframe src="paper.pdf">`. Without
    // SUB_FRAME those never reach VimDF: the rule only ever saw the
    // (HTML) main frame, so the iframe kept Chrome's built-in viewer.
    return REDIRECT_RULES.map((rule) => ({
      rule,
      resourceTypes: [MAIN_FRAME, SUB_FRAME],
      target: toViewer(rule),
    }));
  }

  const out: InstalledRule[] = [];
  for (const rule of REDIRECT_RULES) {
    // Local files go to the MIME handler, which needs no file-access grant.
    if (rule.regexFilter.startsWith("^file:")) continue;

    if (isGitHubRule(rule)) {
      // raw.githubusercontent.com answers `application/octet-stream` with
      // `nosniff`, so Chrome never offers it to a PDF handler. The viewer
      // has to fetch it itself, in every mode.
      out.push({
        rule,
        resourceTypes: [MAIN_FRAME, SUB_FRAME],
        target: toViewer(rule),
      });
      continue;
    }

    if (isScienceRule(rule)) {
      // Top-level: send the HTML wrappers to the raw PDF and let the MIME
      // handler pick that up. `/doi/pdf/` itself is left out of the filter
      // here — it *is* the target, and a rule must not match its own output.
      out.push({
        rule: {
          ...rule,
          regexFilter:
            "^(https?://(?:www\\.)?science\\.org/doi/)(?:reader|epdf)(/.+)$",
        },
        resourceTypes: [MAIN_FRAME],
        target: rule.fileRef,
      });
      out.push({ rule, resourceTypes: [SUB_FRAME], target: toViewer(rule) });
      continue;
    }

    // Everything else is a plain "this is a PDF" rule. Top-level navigations
    // are the MIME handler's now; iframes keep the redirect, which preserves
    // how embedded PDFs behave (focus hand-off, livereload) exactly.
    out.push({ rule, resourceTypes: [SUB_FRAME], target: toViewer(rule) });
  }

  // What the handler never sees. Chrome offers it `application/pdf`
  // responses and nothing else, while the legacy rules caught a `.pdf` URL
  // whatever it was served as — so without these two, such links would turn
  // into downloads. Both still land on `viewer.html?file=…`.
  const notADownload: ResponseHeaderMatch[] = [
    { header: "content-disposition", values: ["attachment*"] },
  ];
  // A `.pdf` path served as anything else: a generic binary type (object
  // stores, dev servers, GitHub's raw host), a "force download" type, no
  // type at all. HTML is left alone — that is a bot check or a login page,
  // and it has to render.
  out.push({
    rule: {
      regexFilter: "^https?://[^?#]*\\.pdf([?#].*)?$",
      fileRef: "\\0",
      excludedResponseHeaders: [
        {
          header: "content-type",
          values: ["application/pdf*", "text/html*", "application/xhtml*"],
        },
        ...notADownload,
      ],
    },
    resourceTypes: [MAIN_FRAME],
    target: `${viewerUrl}?file=\\0`,
  });
  // A PDF served with `Content-Security-Policy: sandbox`. Chromium won't
  // start an extension's MIME handler in a sandboxed document: the
  // navigation dies with ERR_BLOCKED_BY_CLIENT ("This page has been
  // blocked") instead of reaching the viewer. OpenReview sends this header
  // on every /pdf, so without this rule its PDF button lands on an error
  // page. Such PDFs keep the old `viewer.html?file=…` route — the viewer
  // fetches the bytes itself, where the CSP doesn't apply.
  //
  // DNR has no AND across headers, so the two halves are split:
  // `responseHeaders` picks the sandboxed responses, and
  // `excludedResponseHeaders` drops those whose type isn't PDF (an HTML page
  // with a sandbox CSP has to render natively).
  out.push({
    rule: {
      regexFilter: "^https?://.+",
      fileRef: "\\0",
      responseHeaders: [
        // Contains-match: the directive can sit anywhere in the policy, and
        // a site may send it as its own header or joined to another. A
        // false positive only means a PDF opens at the extension URL.
        { header: "content-security-policy", values: ["*sandbox*"] },
      ],
      excludedResponseHeaders: [
        {
          header: "content-type",
          excludedValues: ["application/pdf*", "application/x-pdf*"],
        },
        ...notADownload,
      ],
    },
    resourceTypes: [MAIN_FRAME],
    target: `${viewerUrl}?file=\\0`,
  });
  // The legacy spelling of the PDF type, at any URL.
  out.push({
    rule: {
      regexFilter: "^https?://.+",
      fileRef: "\\0",
      responseHeaders: [
        { header: "content-type", values: ["application/x-pdf*"] },
      ],
      excludedResponseHeaders: notADownload,
    },
    resourceTypes: [MAIN_FRAME],
    target: `${viewerUrl}?file=\\0`,
  });
  return out;
}

async function ensureRedirectRules(): Promise<void> {
  const mode = await routeMode();

  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);

  const toDnrRules = (
    rules: ReadonlyArray<InstalledRule>,
  ): chrome.declarativeNetRequest.Rule[] =>
    rules.map(({ rule, resourceTypes, target }, idx) => {
      const condition: chrome.declarativeNetRequest.RuleCondition = {
        regexFilter: rule.regexFilter,
        // Pinned rather than left to the default. Every rule here writes its
        // extension lowercase (`\.pdf`) and means it case-insensitively —
        // `Report.PDF` is a real filename. The default flipped to false in
        // Chrome 118; stating it keeps behaviour identical on older builds.
        isUrlFilterCaseSensitive: false,
        resourceTypes,
      };
      if (rule.responseHeaders || rule.excludedResponseHeaders) {
        // Neither `responseHeaders` nor `excludedResponseHeaders` is in
        // @types/chrome 0.0.270 yet — attach via cast so the runtime
        // still receives the condition.
        const headerCond = condition as {
          responseHeaders?: ResponseHeaderMatch[];
          excludedResponseHeaders?: ResponseHeaderMatch[];
        };
        if (rule.responseHeaders) {
          headerCond.responseHeaders = rule.responseHeaders;
        }
        if (rule.excludedResponseHeaders) {
          headerCond.excludedResponseHeaders = rule.excludedResponseHeaders;
        }
      }
      return {
        id: idx + 1,
        priority: rule.priority ?? 1,
        action: {
          type: chrome.declarativeNetRequest.RuleActionType.REDIRECT,
          redirect: { regexSubstitution: target },
        },
        condition,
      };
    });

  const rules = rulesFor(mode);
  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules: toDnrRules(rules),
    });
  } catch (err) {
    // Only the legacy route can meet a Chrome too old for these conditions;
    // anywhere else a failure is a real one, and falling back would quietly
    // install the wrong rule set.
    if (mode !== "legacy") throw err;
    // A `responseHeaders` condition needs Chrome 128+. On older Chrome the
    // whole batch is rejected (updateDynamicRules is atomic and leaves the
    // rule set untouched on failure), so retry with just the URL-pattern
    // rules — core `.pdf` interception keeps working.
    console.warn(
      "VimDF: rule set with responseHeaders rejected; " +
        "retrying with URL-only rules:",
      err,
    );
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds,
      addRules: toDnrRules(rules.filter((r) => !r.rule.responseHeaders)),
    });
  }
}

// Each run removes every rule and adds the set back, so two overlapping runs
// could interleave into a half-installed set. Queue them.
let rulesQueue: Promise<unknown> = Promise.resolve();
/** Resolves to whether the rule set now matches the current route. */
function reconcileRules(): Promise<boolean> {
  const run = (): Promise<boolean> =>
    ensureRedirectRules().then(
      () => true,
      (err) => {
        console.warn("VimDF: failed to install redirect rules:", err);
        return false;
      },
    );
  const result = rulesQueue.then(run, run);
  rulesQueue = result;
  return result;
}

chrome.runtime.onInstalled.addListener((details) => {
  void reconcileRules();
  if (details.reason === "install") {
    void chrome.storage.local.set({ vimdf_show_conflict_warning: true });
  } else if (details.reason === "update") {
    void chrome.storage.local.set({
      vimdf_show_update_notification: true,
      vimdf_version: chrome.runtime.getManifest().version,
      vimdf_previous_version: details.previousVersion ?? "",
    });
  }
});
chrome.runtime.onStartup.addListener(() => {
  void reconcileRules();
});
// Dynamic rules outlive the worker, and which set is right depends on state
// that can change without either event above firing (the Options switch, a
// Chrome update that adds the handler API). Re-derive on every worker start.
void reconcileRules();

// ---------------------------------------------------------------------------
// One-shot interception bypass.
//
// When the viewer fetches its `file=` URL and gets something that isn't a
// PDF — a Cloudflare "are you a robot?" interstitial, a login wall, plain
// HTML at a `.pdf` path — showing "Invalid PDF structure" is a dead end:
// whatever the server wanted to show needs to render *natively* so the user
// can act on it. The viewer sends `vimdf.bypass` with the URL; we install a
// session-scoped `allow` rule for exactly that URL (outranking every
// redirect rule), reply, and the viewer re-navigates. Once the bypassed
// navigation finishes loading — or after a fallback timeout — the rule is
// dropped, so the next hit on that URL (e.g. the post-captcha reload, now
// carrying the clearance cookie) is intercepted normally again.

const BYPASS_RULE_ID = 4242;
// Ceiling on how long a bypass stays armed when we never see the bypassed
// navigation complete. Best-effort: a service-worker restart drops the
// timer. A rule that outlives both disarm paths is contained — it is
// scoped to one tab and one exact URL — and gets swept on the next
// service-worker start (below).
const BYPASS_FALLBACK_MS = 60_000;

const escapeRegex = (s: string): string =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function removeBypassRule(): Promise<void> {
  try {
    await chrome.declarativeNetRequest.updateSessionRules({
      removeRuleIds: [BYPASS_RULE_ID],
    });
  } catch {
    // Nothing to remove.
  }
}

let bypassTimer: ReturnType<typeof setTimeout> | undefined;
let bypassTabId: number | undefined;

async function addBypassRule(url: string, tabId?: number): Promise<void> {
  const condition: chrome.declarativeNetRequest.RuleCondition = {
    regexFilter: `^${escapeRegex(url)}$`,
    // MAIN_FRAME only: the viewer never requests a bypass from inside an
    // iframe (see main() in viewer.ts), and a narrower rule can't leak
    // interception away from embedded PDFs.
    resourceTypes: [chrome.declarativeNetRequest.ResourceType.MAIN_FRAME],
  };
  // Scope the stand-down to the requesting tab (tabIds conditions are a
  // session-rule-only feature — exactly why the bypass uses session rules).
  // Other tabs opening the same URL keep normal interception, and a rule
  // that somehow outlives its disarm paths dies with the tab.
  if (tabId !== undefined) condition.tabIds = [tabId];
  await chrome.declarativeNetRequest.updateSessionRules({
    // Drop any stale bypass first — one armed bypass at a time.
    removeRuleIds: [BYPASS_RULE_ID],
    addRules: [
      {
        id: BYPASS_RULE_ID,
        // Outranks every redirect rule above (their max priority is 2).
        priority: 100,
        action: { type: chrome.declarativeNetRequest.RuleActionType.ALLOW },
        condition,
      },
    ],
  });
  bypassTabId = tabId;
  if (bypassTimer !== undefined) clearTimeout(bypassTimer);
  bypassTimer = setTimeout(() => void removeBypassRule(), BYPASS_FALLBACK_MS);
}

// Sweep any bypass that outlived its disarm paths (e.g. the fallback timer
// died with a service-worker shutdown). Top-level code runs on every
// service-worker start; an in-flight bypass can't be swept by accident,
// because the worker that armed it stays alive well past the sub-second
// window in which the viewer re-navigates.
void removeBypassRule();

// Disarm as soon as the bypassed tab finishes loading whatever the server
// actually serves — so a post-challenge reload of the same URL is
// intercepted again (and the viewer's fetch then succeeds, because the
// clearance cookie now exists). The timer above covers what this misses.
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (tabId === bypassTabId && changeInfo.status === "complete") {
    bypassTabId = undefined;
    void removeBypassRule();
  }
});

// Vimium-compatible tab commands. Vimium itself can't bind keys on Chrome's
// PDF viewer, and our content script runs there but can't call chrome.tabs.*
// directly — so the viewer sends an action here and we drive the tab API.
type TabAction =
  | "next"
  | "prev"
  | "first"
  | "last"
  | "new"
  | "close"
  | "back"
  | "forward";

async function runTabAction(action: TabAction): Promise<void> {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  if (tabs.length === 0) return;
  const sorted = tabs.slice().sort((a, b) => a.index - b.index);
  const activeIdx = sorted.findIndex((t) => t.active);

  const activate = async (idx: number): Promise<void> => {
    const t = sorted[idx];
    if (t?.id != null) await chrome.tabs.update(t.id, { active: true });
  };

  switch (action) {
    case "next":
      await activate((activeIdx + 1) % sorted.length);
      return;
    case "prev":
      await activate((activeIdx - 1 + sorted.length) % sorted.length);
      return;
    case "first":
      await activate(0);
      return;
    case "last":
      await activate(sorted.length - 1);
      return;
    case "new":
      await chrome.tabs.create({});
      return;
    case "close":
      if (activeIdx >= 0 && sorted[activeIdx].id != null) {
        await chrome.tabs.remove(sorted[activeIdx].id!);
      }
      return;
    case "back":
    case "forward": {
      // chrome.tabs.goBack/goForward throws on an empty history stack; swallow
      // so VimDF stays silent at the edges instead of surfacing a runtime error.
      const id = sorted[activeIdx]?.id;
      if (id == null) return;
      try {
        if (action === "back") await chrome.tabs.goBack(id);
        else await chrome.tabs.goForward(id);
      } catch {
        // no-op: nothing to go back/forward to
      }
      return;
    }
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && typeof msg === "object" && msg.type === "vimdf.tab") {
    void runTabAction(msg.action as TabAction);
    return false;
  }
  // The viewer can't navigate to a chrome:// URL itself, so it asks us to
  // point the tab at VimDF's own extensions card — where the "Allow access
  // to file URLs" checkbox lives. Same tab on purpose: toggling that box
  // reloads the extension, which closes every extension page it owns, so a
  // second tab would just vanish under the user.
  if (msg && typeof msg === "object" && msg.type === "vimdf.openExtensionsPage") {
    const tabId = sender.tab?.id;
    const url = `chrome://extensions/?id=${chrome.runtime.id}`;
    if (tabId != null) void chrome.tabs.update(tabId, { url });
    else void chrome.tabs.create({ url });
    return false;
  }
  if (
    msg &&
    typeof msg === "object" &&
    msg.type === "vimdf.bypass" &&
    typeof msg.url === "string"
  ) {
    // Never for local files. The bypass exists to let a *server* render
    // something that isn't a PDF (a bot check, a login wall); there is no
    // server behind a file:// URL, so a failure there means the file is
    // missing or unreadable and handing the tab back to Chrome only hides
    // the real reason. The viewer refuses this on its side too.
    if (msg.url.startsWith("file:")) {
      sendResponse(false);
      return false;
    }
    addBypassRule(msg.url, sender.tab?.id).then(
      () => sendResponse(true),
      (err) => {
        console.warn("VimDF: failed to install bypass rule:", err);
        sendResponse(false);
      },
    );
    return true; // keep the channel open for the async sendResponse
  }
  // The Options page flipped "Open PDFs in VimDF". Chrome has no event for
  // that, and the rule set depends on it, so the page tells us. The switch
  // state is re-read here rather than trusted from the message.
  if (msg && typeof msg === "object" && msg.type === "vimdf.handlerChanged") {
    void reconcileRules().then(sendResponse);
    return true;
  }
  return false;
});

export {};
