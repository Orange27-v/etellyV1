(() => {
  if (window.__etellyContentLoaded) return;
  window.__etellyContentLoaded = true;

  let autoSyncEnabled = false;
  let observer = null;
  let debounceTimer = null;
  let lastHash = "";

  function cleanText(raw, maxLen) {
    if (!raw) return "";
    const normalized = raw
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
    return normalized.length > maxLen ? normalized.slice(0, maxLen) + "..." : normalized;
  }

  function extractSelection() {
    try {
      const sel = window.getSelection();
      return cleanText(sel ? sel.toString() : "", 1200);
    } catch {
      return "";
    }
  }

  function extractCodeFromEditors() {
    const snippets = [];

    // 1. Monaco Editor (LeetCode, CodeSignal, VS Code Web, etc.)
    const monacoLines = document.querySelectorAll(".monaco-editor .view-lines .view-line");
    if (monacoLines.length > 0) {
      const text = Array.from(monacoLines)
        .map((line) => line.innerText || line.textContent || "")
        .join("\n")
        .trim();
      if (text) snippets.push(text);
    }

    // 2. CodeMirror 6 (.cm-content) and CodeMirror 5 (.CodeMirror-code)
    if (snippets.length === 0) {
      const cm6 = document.querySelector(".cm-editor .cm-content");
      if (cm6 && cm6.innerText.trim()) {
        snippets.push(cm6.innerText.trim());
      } else {
        const cm5Lines = document.querySelectorAll(".CodeMirror-code .CodeMirror-line");
        if (cm5Lines.length > 0) {
          const text = Array.from(cm5Lines)
            .map((l) => l.innerText || "")
            .join("\n")
            .trim();
          if (text) snippets.push(text);
        }
      }
    }

    // 3. Ace Editor
    if (snippets.length === 0) {
      const aceLines = document.querySelectorAll(".ace_editor .ace_line");
      if (aceLines.length > 0) {
        const text = Array.from(aceLines)
          .map((l) => l.innerText || "")
          .join("\n")
          .trim();
        if (text) snippets.push(text);
      }
    }

    // 4. Generic code blocks (<pre><code>) if no active editor was found
    if (snippets.length === 0) {
      const preBlocks = Array.from(document.querySelectorAll("pre code, pre"))
        .map((el) => (el.innerText || "").trim())
        .filter((t) => t.length >= 20 && t.length <= 2000)
        .slice(0, 3);
      if (preBlocks.length > 0) {
        snippets.push(preBlocks.join("\n\n"));
      }
    }

    return cleanText(snippets.join("\n\n"), 1200);
  }

  function extractMainPageText() {
    // Prefer focused problem/prompt containers on common assessment & doc sites.
    const preferredSelectors = [
      "[data-track-load='description_content']",
      ".question-content",
      ".problem-statement",
      ".challenge-body-html",
      "main",
      "article",
      "[role='main']"
    ];

    for (const selector of preferredSelectors) {
      const el = document.querySelector(selector);
      if (el && el.innerText && el.innerText.trim().length >= 40) {
        return cleanText(el.innerText, 1600);
      }
    }

    // Fallback: clone visible body text minus chrome/nav/footer/scripts.
    const clone = document.body ? document.body.cloneNode(true) : null;
    if (!clone) return "";
    clone
      .querySelectorAll("script, style, noscript, svg, nav, footer, header, aside, [aria-hidden='true']")
      .forEach((n) => n.remove());
    return cleanText(clone.innerText || "", 1600);
  }

  function extractSnapshot(autoSync = false) {
    const selection = extractSelection();
    const code = extractCodeFromEditors();
    const pageText = extractMainPageText();

    return {
      title: (document.title || location.hostname || "Chrome Tab").trim(),
      url: location.href,
      selection,
      pageText,
      code,
      autoSync
    };
  }

  function scheduleAutoSyncPush() {
    if (!autoSyncEnabled) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (!autoSyncEnabled) return;
      const snap = extractSnapshot(true);
      const hash = `${snap.title}|${snap.selection.slice(0, 120)}|${snap.pageText.slice(0, 200)}|${snap.code.slice(0, 200)}`;
      if (hash === lastHash) return;
      lastHash = hash;
      chrome.runtime.sendMessage({ type: "AUTO_SYNC_SNAPSHOT", payload: snap }).catch(() => {});
    }, 1500);
  }

  function setAutoSync(enabled) {
    autoSyncEnabled = !!enabled;
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (autoSyncEnabled && document.body) {
      lastHash = "";
      observer = new MutationObserver(() => scheduleAutoSyncPush());
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      scheduleAutoSyncPush();
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return;
    if (msg.type === "EXTRACT_SNAPSHOT") {
      sendResponse({ ok: true, payload: extractSnapshot(false) });
      return true;
    }
    if (msg.type === "SET_AUTO_SYNC") {
      setAutoSync(!!msg.enabled);
      sendResponse({ ok: true, enabled: autoSyncEnabled });
      return true;
    }
    if (msg.type === "GET_AUTO_SYNC") {
      sendResponse({ ok: true, enabled: autoSyncEnabled });
      return true;
    }
  });
})();
