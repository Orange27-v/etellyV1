chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => {});

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "etelly-ask-selection",
      title: "Ask EtellyAI about selection",
      contexts: ["selection"]
    });
  });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => {});
});

async function getBestActiveTab() {
  const normalTabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (normalTabs[0]?.id) return normalTabs[0];
  const anyActive = await chrome.tabs.query({ active: true, windowType: "normal" });
  return anyActive[0] || null;
}

function isRestrictedUrl(url) {
  if (!url) return false;
  return /^(chrome|edge|about|chrome-extension|devtools|view-source):/i.test(url) ||
    /^https:\/\/chromewebstore\.google\.com/i.test(url) ||
    /^https:\/\/chrome\.google\.com\/webstore/i.test(url);
}

async function ensureContentScript(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });
}

async function extractFromTab(tabId) {
  await ensureContentScript(tabId);
  const res = await chrome.tabs.sendMessage(tabId, { type: "EXTRACT_SNAPSHOT" });
  if (!res || !res.ok || !res.payload) {
    throw new Error("Could not read this tab.");
  }
  return res.payload;
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "etelly-ask-selection" || !tab?.id) return;
  const selection = (info.selectionText || "").trim();
  if (!selection) return;

  await chrome.storage.local.set({
    pendingPrompt: {
      question: selection,
      title: tab.title || "Selection",
      url: tab.url || "",
      ts: Date.now()
    }
  });

  try {
    await chrome.sidePanel.open({ tabId: tab.id });
  } catch {
    // Panel may already be open.
  }

  chrome.runtime.sendMessage({ type: "PENDING_PROMPT_READY" }).catch(() => {});
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "ask-active-tab") return;
  const tab = await getBestActiveTab();
  if (!tab?.id) return;

  try {
    await chrome.sidePanel.open({ tabId: tab.id });
  } catch {
    // Ignore if already open.
  }

  chrome.runtime.sendMessage({ type: "TRIGGER_TAB_ANSWER", tabId: tab.id }).catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === "GET_TAB_STREAM_ID") {
    (async () => {
      try {
        const tab = await getBestActiveTab();
        if (!tab?.id) throw new Error("No active browser tab found.");
        if (isRestrictedUrl(tab.url)) {
          throw new Error("Open a normal webpage tab (Meet, Zoom, YouTube, etc.) first.");
        }
        const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
        sendResponse({ ok: true, streamId, tabTitle: tab.title || "Active Tab" });
      } catch (err) {
        sendResponse({
          ok: false,
          needsPicker: true,
          error: err?.message || "Tab capture needs a fresh tab pick."
        });
      }
    })();
    return true;
  }

  if (msg.type === "EXTRACT_ACTIVE_TAB") {
    (async () => {
      try {
        const tab = msg.tabId ? await chrome.tabs.get(msg.tabId) : await getBestActiveTab();
        if (!tab?.id) throw new Error("No active tab found.");
        if (isRestrictedUrl(tab.url)) {
          throw new Error("Chrome system pages cannot be read. Switch to a webpage or coding tab.");
        }
        const payload = await extractFromTab(tab.id);
        sendResponse({ ok: true, payload });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || "Cannot read active tab." });
      }
    })();
    return true;
  }
});
