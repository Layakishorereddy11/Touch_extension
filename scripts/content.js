/* Content script for LinkedIn Touch Highlighter */

(() => {
  const STORAGE_KEY = "le_touched_profiles";
  const ANNOTATED_ATTR = "data-le-annotated";
  const BADGE_CLASS = "le-badge";
  const TOUCHED_CLASS = "le-touched";

  let cachedTouched = null; // { [profileKey: string]: number(timestamp) }
  let lastUrl = location.href;

  function isLinkedInProfilePath(pathname) {
    return typeof pathname === "string" && pathname.startsWith("/in/");
  }

  function normalizeProfileKeyFromPath(pathname) {
    // Normalize: keep "/in/<slug>" (strip trailing parts and slashes)
    try {
      if (!isLinkedInProfilePath(pathname)) return null;
      const parts = pathname.split("?")[0].split("#")[0].split("/").filter(Boolean);
      // parts[0] should be 'in', parts[1] should be slug
      if (parts.length < 2) return null;
      const slug = parts[1].toLowerCase();
      return `/in/${slug}`;
    } catch (e) {
      return null;
    }
  }

  function extractProfileKeyFromHref(href) {
    try {
      if (!href) return null;
      let url;
      if (href.startsWith("http")) {
        url = new URL(href);
      } else if (href.startsWith("/")) {
        url = new URL(href, location.origin);
      } else {
        // relative anchor; make absolute
        url = new URL(href, location.href);
      }
      if (url.hostname !== "www.linkedin.com") return null;
      return normalizeProfileKeyFromPath(url.pathname);
    } catch (e) {
      return null;
    }
  }

  async function loadTouched() {
    if (cachedTouched) return cachedTouched;
    const { [STORAGE_KEY]: data } = await chrome.storage.local.get(STORAGE_KEY);
    cachedTouched = data && typeof data === "object" ? data : {};
    return cachedTouched;
  }

  async function saveTouched(touched) {
    cachedTouched = touched;
    await chrome.storage.local.set({ [STORAGE_KEY]: touched });
  }

  async function markProfileTouched(profileKey) {
    if (!profileKey) return;
    const touched = await loadTouched();
    if (!touched[profileKey]) {
      touched[profileKey] = Date.now();
      await saveTouched(touched);
    }
  }

  function createBadge() {
    const badge = document.createElement("span");
    badge.className = BADGE_CLASS;
    badge.textContent = "Touched";
    return badge;
  }

  function annotateAnchor(anchor, isTouched) {
    if (!anchor) return;

    const existingBadge = anchor.querySelector(`.${BADGE_CLASS}`);
    if (isTouched) {
      anchor.classList.add(TOUCHED_CLASS);
      if (!existingBadge) {
        anchor.appendChild(createBadge());
      }
    } else {
      anchor.classList.remove(TOUCHED_CLASS);
      if (existingBadge && existingBadge.parentElement === anchor) {
        existingBadge.remove();
      }
    }

    anchor.setAttribute(ANNOTATED_ATTR, "true");
  }

  async function scanAndMarkProfiles() {
    const touched = await loadTouched();
    const anchors = document.querySelectorAll('a[href*="/in/"]');

    anchors.forEach(anchor => {
      const href = anchor.getAttribute("href");
      const key = extractProfileKeyFromHref(href);
      if (!key) return;
      const isTouched = Boolean(touched[key]);
      annotateAnchor(anchor, isTouched);
    });
  }

  function onPotentialUrlChange() {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      // On profile pages, mark immediately
      const currentKey = normalizeProfileKeyFromPath(location.pathname);
      if (currentKey) {
        markProfileTouched(currentKey).then(() => {
          // Re-scan so newly touched state reflects immediately
          scanAndMarkProfiles();
        });
      } else {
        // Not a profile page — just rescan the lists
        scanAndMarkProfiles();
      }
    }
  }

  function setupClickTracking() {
    document.addEventListener("click", event => {
      const path = event.composedPath ? event.composedPath() : [];
      const anchor = [...path].find(el => el && el.tagName === "A");
      const candidate = anchor || (event.target && (event.target.closest ? event.target.closest("a") : null));
      if (!candidate) return;
      const href = candidate.getAttribute("href");
      const key = extractProfileKeyFromHref(href);
      if (key) {
        // Optimistically mark now for snappier UI, and persist to storage
        markProfileTouched(key).then(() => {
          scanAndMarkProfiles();
        });
      }
    }, true);
  }

  function setupDomObserver() {
    const observer = new MutationObserver(() => {
      scanAndMarkProfiles();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  function setupStorageListener() {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes[STORAGE_KEY]) return;
      cachedTouched = changes[STORAGE_KEY].newValue || {};
      scanAndMarkProfiles();
    });
  }

  function setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message && message.type === 'invalidateCache') {
        cachedTouched = null;
        scanAndMarkProfiles();
        sendResponse && sendResponse({ ok: true });
        return true;
      }
      return undefined;
    });
  }

  function setupUrlPoller() {
    setInterval(onPotentialUrlChange, 800);
  }

  async function init() {
    if (location.hostname !== "www.linkedin.com") return;

    setupClickTracking();
    setupDomObserver();
    setupStorageListener();
    setupMessageListener();
    setupUrlPoller();

    // If already on a profile, mark it
    const currentKey = normalizeProfileKeyFromPath(location.pathname);
    if (currentKey) await markProfileTouched(currentKey);

    await scanAndMarkProfiles();
  }

  init();
})(); 