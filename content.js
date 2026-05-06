/*
 * Claude RTL Fix — content script (v2: throttled, body-safe).
 *
 * v1 froze the page. Three causes, all fixed here:
 *
 *   1. `characterData: true` on the MutationObserver. Claude streams responses
 *      token-by-token, firing characterData mutations dozens of times per
 *      second. v1 ran querySelectorAll on the parent for every one — main
 *      thread saturated. dir="auto" is dynamic per HTML spec (re-evaluated as
 *      text changes), so we don't need to re-stamp on text updates at all.
 *
 *   2. Per-node querySelectorAll inside the observer callback. React mounts
 *      thousands of elements during boot; v1 ran a complex selector +
 *      `closest()` for each one. Now we just SCHEDULE a single document-wide
 *      scan and let it batch.
 *
 *   3. Observing documentElement when <body> wasn't ready. Every React mount
 *      mutation fired the observer. Now we wait for DOMContentLoaded before
 *      attaching the observer to <body>.
 *
 * The `:not([dir])` selectors below ensure each scan only touches new
 * elements — bounded work per scan.
 */

(() => {
  const ATTR = "data-claude-rtl";
  const STORAGE_KEY = "claudeRtlEnabled";

  // Block-level text containers. `:not([dir])` makes scans incremental:
  // already-stamped elements are filtered out by the selector engine, so we
  // never re-process them.
  const TEXT_SELECTORS = [
    "p:not([dir])",
    "li:not([dir])",
    "h1:not([dir])", "h2:not([dir])", "h3:not([dir])",
    "h4:not([dir])", "h5:not([dir])", "h6:not([dir])",
    "blockquote:not([dir])",
    "td:not([dir])", "th:not([dir])",
    "dd:not([dir])", "dt:not([dir])",
    "figcaption:not([dir])",
  ].join(",");

  // Skip text inside code — CSS forces those LTR and we don't want dir="auto"
  // fighting it. Note: we don't add contenteditable/textarea here — CSS handles
  // their bidi via unicode-bidi: plaintext, and putting dir="auto" on a live
  // editor can interfere with cursor/selection behavior.
  const CODE_ANCESTORS = "pre, code, kbd, samp, [class*='code-block'], [class*='codeBlock'], [class*='hljs'], [class*='shiki']";

  let enabled = true;
  let observer = null;
  let scanScheduled = false;

  function scan() {
    scanScheduled = false;
    if (!enabled || !document.body) return;
    const candidates = document.body.querySelectorAll(TEXT_SELECTORS);
    for (const el of candidates) {
      if (el.closest(CODE_ANCESTORS)) continue;
      el.setAttribute("dir", "auto");
    }
  }

  function scheduleScan() {
    if (scanScheduled || !enabled) return;
    scanScheduled = true;
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(scan, { timeout: 800 });
    } else {
      setTimeout(scan, 250);
    }
  }

  function startObserver() {
    if (observer) return;
    if (!document.body) {
      // Don't observe <html> — every React mount fires it. Wait for body.
      document.addEventListener(
        "DOMContentLoaded",
        () => {
          startObserver();
          scheduleScan();
        },
        { once: true }
      );
      return;
    }
    // childList only. NO characterData — see header comment.
    observer = new MutationObserver(() => {
      // Don't iterate mutations; just request a coalesced scan.
      scheduleScan();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function setEnabled(next) {
    enabled = !!next;
    const html = document.documentElement;
    if (enabled) {
      html.setAttribute(ATTR, "on");
      startObserver();
      scheduleScan();
    } else {
      html.removeAttribute(ATTR);
      stopObserver();
      // Remove only the dir="auto" we added; leave any pre-existing dir alone.
      document.querySelectorAll('[dir="auto"]').forEach((el) => {
        el.removeAttribute("dir");
      });
    }
  }

  // Read saved preference (default: enabled) and start.
  try {
    chrome.storage.sync.get({ [STORAGE_KEY]: true }, (result) => {
      setEnabled(result[STORAGE_KEY] !== false);
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "sync" && STORAGE_KEY in changes) {
        setEnabled(changes[STORAGE_KEY].newValue !== false);
      }
    });
  } catch (e) {
    // Storage unavailable for some reason — default to enabled and continue.
    setEnabled(true);
  }
})();
