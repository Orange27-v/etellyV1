(() => {
  const postToHost = (action, payload = {}) => {
    window.chrome?.webview?.postMessage({ action, payload });
  };

  const state = {
    sessionActive: false,
    collapsed: true,
    chatOpen: false,
    transcriptChunks: ["How do you", "handle state in", "a distributed system?"],
    history: [
      {
        id: "seed-1",
        question: "How to use EtellyAI (Setup & Shortcuts)",
        leadThesis: "Upload your CV at the top bar, choose a Prompt Profile in \u22EE, and control EtellyAI with these shortcuts:",
        bullets: [
          { label: "Setup", detail: "Click Upload CV (PDF/DOCX/TXT/MD) at the top bar, pick your mode in \u22EE, and drag the HUD with the move icon." },
          { label: "AI & Focus", detail: "Ctrl+Enter (Answer), Ctrl+Shift+Enter (Screenshot to AI), Chat (follow-up), Ctrl+Alt+E (Focus & lock cursor), Ctrl+Alt+T (Click-through)." },
          { label: "History & Clear", detail: "\u2190 / \u2192 or Ctrl+\u2190 / \u2192 (history), \u2191 / \u2193 (scroll), Ctrl+Backspace (clear answer), Ctrl+Shift+Backspace (clear transcript), Esc (release cursor), End (close)." }
        ],
        closingCue: "Click Answer or press Ctrl+Enter anytime to generate a response.",
        timestamp: "Guide"
      }
    ],
    activeIndex: 0,
    profiles: [],
    activeProfileId: "mercor-resume",
    credits: 15000
  };

  const el = {
    root: document.getElementById("hud-root"),
    tier2: document.getElementById("tier-2"),
    tier3: document.getElementById("tier-3"),
    pills: document.getElementById("transcript-pills"),
    btnAnswer: document.getElementById("btn-answer"),
    btnScreenshot: document.getElementById("btn-screenshot"),
    btnChat: document.getElementById("btn-chat"),
    btnToggleScreen: document.getElementById("btn-toggle-screen"),
    dotScreen: document.getElementById("dot-screen"),
    btnToggleMic: document.getElementById("btn-toggle-mic"),
    dotMic: document.getElementById("dot-mic"),
    btnDrag: document.getElementById("btn-drag"),
    btnCollapse: document.getElementById("btn-collapse"),
    btnMenu: document.getElementById("btn-menu"),
    overflowMenu: document.getElementById("overflow-menu"),
    btnSettings: document.getElementById("btn-settings"),
    settingsMenu: document.getElementById("settings-menu"),
    settingApiUrl: document.getElementById("setting-api-url"),
    settingOpenRouterKey: document.getElementById("setting-openrouter-key"),
    settingDeepgramKey: document.getElementById("setting-deepgram-key"),
    btnSaveSettings: document.getElementById("btn-save-settings"),
    settingsSavedMsg: document.getElementById("settings-saved-msg"),
    btnEnd: document.getElementById("btn-end"),
    btnClearTranscript: document.getElementById("btn-clear-transcript"),
    btnExpandTranscript: document.getElementById("btn-expand-transcript"),
    btnPrev: document.getElementById("btn-prev"),
    btnNext: document.getElementById("btn-next"),
    btnClearAnswer: document.getElementById("btn-clear-answer"),
    creditCount: document.getElementById("credit-count"),
    btnExpandPane: document.getElementById("btn-expand-pane"),
    btnCopy: document.getElementById("btn-copy"),
    btnThumbUp: document.getElementById("btn-thumb-up"),
    btnThumbDown: document.getElementById("btn-thumb-down"),
    responseCard: document.querySelector(".response-card"),
    responseBody: document.getElementById("response-body"),
    emptyState: document.getElementById("empty-state"),
    questionText: document.getElementById("question-text"),
    leadThesis: document.getElementById("lead-thesis"),
    bulletList: document.getElementById("bullet-list"),
    closingCue: document.getElementById("closing-cue"),
    answerTimestamp: document.getElementById("answer-timestamp"),
    screenshotBar: document.getElementById("screenshot-bar"),
    screenshotThumb: document.getElementById("screenshot-thumb"),
    screenshotMeta: document.getElementById("screenshot-meta"),
    btnClearScreenshot: document.getElementById("btn-clear-screenshot"),
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input"),
    btnClearChat: document.getElementById("btn-clear-chat"),
    profileList: document.getElementById("profile-list"),
    cvStatus: document.getElementById("cv-status"),
    btnUploadCv: document.getElementById("btn-upload-cv"),
    btnClearCv: document.getElementById("btn-clear-cv"),
    cvBarStatus: document.getElementById("cv-bar-status"),
    btnTopUploadCv: document.getElementById("btn-top-upload-cv"),
    btnTopClearCv: document.getElementById("btn-top-clear-cv"),
    opacitySlider: document.getElementById("opacity-slider"),
    btnClickThrough: document.getElementById("btn-clickthrough"),
    clickThroughBadge: document.getElementById("clickthrough-badge"),
    btnHoverThrough: document.getElementById("btn-hover-through"),
    hoverThroughBadge: document.getElementById("hoverthrough-badge"),
    btnExitApp: document.getElementById("btn-exit-app"),
    btnShortcuts: document.getElementById("btn-shortcuts"),
    shortcutsPanel: document.getElementById("shortcuts-panel"),
    btnCloseShortcuts: document.getElementById("btn-close-shortcuts"),
    btnRemote: document.getElementById("btn-remote"),
    remotePanel: document.getElementById("remote-panel"),
    btnCloseRemote: document.getElementById("btn-close-remote"),
    btnRegenQr: document.getElementById("btn-regen-qr"),
    remoteQrImg: document.getElementById("remote-qr-img"),
    remoteUrl: document.getElementById("remote-url"),
    remoteConnStatus: document.getElementById("remote-conn-status")
  };

  function updateCvDisplay(fileName) {
    const label = fileName || "No CV uploaded";
    el.cvStatus.textContent = label;
    el.cvBarStatus.textContent = label;
    el.btnClearCv.classList.toggle("hidden", !fileName);
    el.btnTopClearCv.classList.toggle("hidden", !fileName);
  }

  function renderTranscript() {
    el.pills.innerHTML = "";
    state.transcriptChunks.forEach((chunk) => {
      const span = document.createElement("span");
      span.className = "phrase-pill";
      span.textContent = chunk;
      el.pills.appendChild(span);
    });
  }

  function renderAnswer() {
    const turn = state.history[state.activeIndex];
    el.btnPrev.disabled = state.activeIndex <= 0;
    el.btnNext.disabled = state.activeIndex >= state.history.length - 1;

    if (!turn) {
      el.responseBody.classList.add("hidden");
      el.emptyState.classList.remove("hidden");
      el.answerTimestamp.textContent = "Answer \u2022 --:--";
      return;
    }

    el.responseBody.classList.remove("hidden");
    el.emptyState.classList.add("hidden");
    el.questionText.textContent = turn.question;
    el.leadThesis.textContent = turn.leadThesis;
    el.closingCue.textContent = turn.closingCue;
    el.answerTimestamp.textContent = `Answer \u2022 ${turn.timestamp}`;

    el.bulletList.innerHTML = "";
    (turn.bullets || []).forEach((b) => {
      const li = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = `${b.label}: `;
      li.appendChild(strong);
      li.appendChild(document.createTextNode(b.detail));
      el.bulletList.appendChild(li);
    });
  }

  function renderProfiles() {
    el.profileList.innerHTML = "";
    state.profiles.forEach((p) => {
      const btn = document.createElement("button");
      btn.className = `profile-item${p.id === state.activeProfileId ? " active" : ""}`;
      btn.textContent = p.name;
      btn.onclick = () => {
        state.activeProfileId = p.id;
        renderProfiles();
        postToHost("SELECT_PROFILE", { profileId: p.id });
      };
      el.profileList.appendChild(btn);
    });
  }

  // Host actions
  el.btnAnswer.onclick = () => {
    if (!state.sessionActive) setSessionActive(true);
    postToHost("TRIGGER_ANSWER", { question: state.transcriptChunks.join(" ") });
  };
  el.btnScreenshot.onclick = () => {
    if (!state.sessionActive) setSessionActive(true);
    postToHost("TRIGGER_SCREENSHOT");
  };
  el.btnChat.onclick = () => {
    if (!state.sessionActive) setSessionActive(true);
    state.chatOpen = !state.chatOpen;
    el.btnChat.classList.toggle("active", state.chatOpen);
    el.chatForm.classList.toggle("hidden", !state.chatOpen);
    if (state.chatOpen) el.chatInput.focus();
  };
  el.btnToggleScreen.onclick = () => {
    const off = el.dotScreen.classList.toggle("off");
    el.btnToggleScreen.classList.toggle("muted", off);
  };
  el.btnToggleMic.onclick = () => {
    const off = el.dotMic.classList.toggle("off");
    el.btnToggleMic.classList.toggle("muted", off);
    postToHost("TOGGLE_MIC", { enabled: !off });
  };

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  el.btnDrag.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.screenX;
    lastY = e.screenY;
    el.btnDrag.setPointerCapture(e.pointerId);
  });
  el.btnDrag.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.screenX - lastX;
    const dy = e.screenY - lastY;
    if (dx !== 0 || dy !== 0) {
      lastX = e.screenX;
      lastY = e.screenY;
      postToHost("MOVE_WINDOW", { dx, dy });
    }
  });
  el.btnDrag.addEventListener("pointerup", (e) => {
    dragging = false;
    el.btnDrag.releasePointerCapture(e.pointerId);
  });

  el.btnCollapse.onclick = () => {
    if (!state.sessionActive) return;
    state.collapsed = !state.collapsed;
    el.tier2.classList.toggle("hidden", state.collapsed);
    el.tier3.classList.toggle("hidden", state.collapsed);
  };
  el.btnMenu.onclick = () => {
    el.settingsMenu.classList.add("hidden");
    el.shortcutsPanel.classList.add("hidden");
    el.remotePanel.classList.add("hidden");
    el.overflowMenu.classList.toggle("hidden");
  };
  el.btnSettings.onclick = () => {
    el.overflowMenu.classList.add("hidden");
    el.shortcutsPanel.classList.add("hidden");
    el.remotePanel.classList.add("hidden");
    el.settingsMenu.classList.toggle("hidden");
  };
  el.btnShortcuts.onclick = () => {
    el.overflowMenu.classList.add("hidden");
    el.settingsMenu.classList.add("hidden");
    el.remotePanel.classList.add("hidden");
    el.shortcutsPanel.classList.toggle("hidden");
  };
  el.btnCloseShortcuts.onclick = () => el.shortcutsPanel.classList.add("hidden");
  el.btnRemote.onclick = () => {
    el.overflowMenu.classList.add("hidden");
    el.settingsMenu.classList.add("hidden");
    el.shortcutsPanel.classList.add("hidden");
    el.remotePanel.classList.toggle("hidden");
  };
  el.btnCloseRemote.onclick = () => el.remotePanel.classList.add("hidden");
  el.btnRegenQr.onclick = () => postToHost("REGENERATE_REMOTE_QR");
  el.btnSaveSettings.onclick = () => {
    postToHost("SAVE_SETTINGS", {
      apiUrl: el.settingApiUrl.value.trim(),
      openRouterKey: el.settingOpenRouterKey.value.trim(),
      deepgramKey: el.settingDeepgramKey.value.trim()
    });
    el.settingsSavedMsg.classList.remove("hidden");
    setTimeout(() => el.settingsSavedMsg.classList.add("hidden"), 1500);
  };
  function setSessionActive(active) {
    state.sessionActive = active;
    state.collapsed = !active;
    el.tier2.classList.toggle("hidden", !active);
    el.tier3.classList.toggle("hidden", !active);
    el.btnEnd.textContent = active ? "End" : "Start";
    el.btnEnd.title = active ? "End Session (Close Panes)" : "Start Session";
    el.btnEnd.classList.toggle("is-start", !active);
    el.dotScreen.classList.toggle("off", !active);
    el.dotMic.classList.toggle("off", !active);
    el.btnToggleScreen.classList.toggle("muted", !active);
    el.btnToggleMic.classList.toggle("muted", !active);
  }

  el.btnEnd.onclick = () => {
    const next = !state.sessionActive;
    setSessionActive(next);
    postToHost(next ? "START_SESSION" : "END_SESSION");
  };

  el.btnClearTranscript.onclick = () => {
    state.transcriptChunks = [];
    renderTranscript();
    postToHost("CLEAR_TRANSCRIPT");
  };
  el.btnExpandTranscript.onclick = () => el.tier2.classList.toggle("expanded");
  el.btnPrev.onclick = () => {
    if (state.activeIndex > 0) { state.activeIndex--; renderAnswer(); }
  };
  el.btnNext.onclick = () => {
    if (state.activeIndex < state.history.length - 1) { state.activeIndex++; renderAnswer(); }
  };
  el.btnClearAnswer.onclick = () => {
    state.history = [];
    state.activeIndex = -1;
    renderAnswer();
  };
  el.btnExpandPane.onclick = () => el.tier3.classList.toggle("expanded");
  el.btnCopy.onclick = () => {
    const turn = state.history[state.activeIndex];
    if (!turn) return;
    const text = [turn.leadThesis, ...(turn.bullets || []).map((b) => `\u2022 ${b.label}: ${b.detail}`), turn.closingCue].join("\n");
    navigator.clipboard?.writeText(text);
    el.btnCopy.classList.add("copied");
    setTimeout(() => el.btnCopy.classList.remove("copied"), 1200);
  };
  el.btnThumbUp.onclick = () => {
    el.btnThumbUp.classList.toggle("active");
    el.btnThumbDown.classList.remove("active");
  };
  el.btnThumbDown.onclick = () => {
    el.btnThumbDown.classList.toggle("active");
    el.btnThumbUp.classList.remove("active");
  };

  el.btnClearScreenshot.onclick = () => {
    el.screenshotBar.classList.add("hidden");
    postToHost("CLEAR_SCREENSHOT");
  };

  el.chatForm.onsubmit = (e) => {
    e.preventDefault();
    const text = el.chatInput.value.trim();
    if (!text) return;
    el.chatInput.value = "";
    postToHost("SUBMIT_CHAT", { text });
  };
  el.btnClearChat.onclick = () => {
    el.chatInput.value = "";
    el.chatInput.focus();
  };

  el.btnUploadCv.onclick = () => postToHost("UPLOAD_CV");
  el.btnClearCv.onclick = () => postToHost("CLEAR_CV");
  el.btnTopUploadCv.onclick = () => postToHost("UPLOAD_CV");
  el.btnTopClearCv.onclick = () => postToHost("CLEAR_CV");
  el.opacitySlider.oninput = (e) => postToHost("SET_OPACITY", { opacity: Number(e.target.value) / 100 });
  el.btnClickThrough.onclick = () => postToHost("TOGGLE_CLICK_THROUGH");
  el.btnHoverThrough.onclick = () => postToHost("TOGGLE_CLICK_THROUGH");
  el.btnExitApp.onclick = () => postToHost("EXIT_APP");

  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === "INPUT" || tag === "TEXTAREA";

    if (e.key === "Escape") {
      if (!el.overflowMenu.classList.contains("hidden") ||
          !el.settingsMenu.classList.contains("hidden") ||
          !el.shortcutsPanel.classList.contains("hidden") ||
          !el.remotePanel.classList.contains("hidden")) {
        el.overflowMenu.classList.add("hidden");
        el.settingsMenu.classList.add("hidden");
        el.shortcutsPanel.classList.add("hidden");
        el.remotePanel.classList.add("hidden");
      } else {
        postToHost("RELEASE_CURSOR_LOCK");
      }
      return;
    }

    if (isTyping) return;

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (state.activeIndex > 0) { state.activeIndex--; renderAnswer(); }
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (state.activeIndex < state.history.length - 1) { state.activeIndex++; renderAnswer(); }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      el.responseCard?.scrollBy({ top: -60, behavior: "smooth" });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      el.responseCard?.scrollBy({ top: 60, behavior: "smooth" });
    }
  });

  document.addEventListener("mousedown", (e) => {
    if (!el.overflowMenu.classList.contains("hidden") &&
        !el.overflowMenu.contains(e.target) &&
        !el.btnMenu.contains(e.target)) {
      el.overflowMenu.classList.add("hidden");
    }
    if (!el.settingsMenu.classList.contains("hidden") &&
        !el.settingsMenu.contains(e.target) &&
        !el.btnSettings.contains(e.target)) {
      el.settingsMenu.classList.add("hidden");
    }
  });

  // WebView2 host listener
  window.chrome?.webview?.addEventListener("message", (event) => {
    const msg = event.data;
    if (!msg) return;
    const { type, data } = msg;

    switch (type) {
      case "INIT_STATE":
        state.profiles = data.profiles || [];
        state.activeProfileId = data.activeProfileId || state.activeProfileId;
        renderProfiles();
        updateCvDisplay(data.cvFileName);
        if (data.settings) {
          el.settingApiUrl.value = data.settings.apiUrl || "";
          el.settingOpenRouterKey.value = data.settings.openRouterKey || "";
          el.settingDeepgramKey.value = data.settings.deepgramKey || "";
        }
        if (data.remote) {
          el.remoteUrl.textContent = data.remote.url || "";
          if (data.remote.qrDataUrl) el.remoteQrImg.src = data.remote.qrDataUrl;
        }
        break;
      case "REMOTE_UPDATED":
        if (data.url) el.remoteUrl.textContent = data.url;
        if (data.qrDataUrl) el.remoteQrImg.src = data.qrDataUrl;
        if (el.remoteConnStatus) {
          el.remoteConnStatus.textContent = "Waiting";
          el.remoteConnStatus.classList.remove("connected");
        }
        break;
      case "REMOTE_CONNECTED":
        if (el.remoteConnStatus) {
          el.remoteConnStatus.textContent = "Phone Connected";
          el.remoteConnStatus.classList.add("connected");
        }
        break;
      case "SESSION_SYNC":
        setSessionActive(!!data.active);
        break;
      case "SCROLL_ANSWER":
        el.responseCard?.scrollBy({ top: data.delta || 0, behavior: "smooth" });
        break;
      case "TRANSCRIPT_CHUNK":
        state.transcriptChunks = [...state.transcriptChunks.slice(-4), data.text];
        renderTranscript();
        break;
      case "CLEAR_TRANSCRIPT":
        state.transcriptChunks = [];
        renderTranscript();
        break;
      case "NEW_ANSWER":
        if (data.turn) {
          if (!state.sessionActive) setSessionActive(true);
          state.history.push(data.turn);
          state.activeIndex = state.history.length - 1;
          renderAnswer();
          state.credits = Math.max(0, state.credits - 10);
          if (el.creditCount) el.creditCount.textContent = `${state.credits.toLocaleString()} tokens`;
        }
        break;
      case "CLEAR_ANSWER":
        state.history = [];
        state.activeIndex = -1;
        renderAnswer();
        break;
      case "HISTORY_NAV":
        if (data.direction < 0 && state.activeIndex > 0) state.activeIndex--;
        if (data.direction > 0 && state.activeIndex < state.history.length - 1) state.activeIndex++;
        renderAnswer();
        break;
      case "SCREENSHOT_CAPTURED":
        if (!state.sessionActive) setSessionActive(true);
        el.screenshotThumb.src = data.previewDataUrl;
        el.screenshotMeta.textContent = `Screenshot (${data.sizeKb} KB) submitted to AI input`;
        el.screenshotBar.classList.remove("hidden");
        break;
      case "CV_UPDATED":
        updateCvDisplay(data.fileName);
        break;
      case "PROFILE_UPDATED":
        state.activeProfileId = data.activeProfileId;
        renderProfiles();
        break;
      case "CLICK_THROUGH_CHANGED":
        el.clickThroughBadge.textContent = data.enabled ? "ON" : "OFF";
        if (el.hoverThroughBadge) el.hoverThroughBadge.textContent = data.enabled ? "ON" : "OFF";
        el.root.classList.add("click-through-flash");
        setTimeout(() => el.root.classList.remove("click-through-flash"), 800);
        break;
      case "CURSOR_LOCK_CHANGED": {
        el.root.classList.toggle("cursor-locked", !!data.locked);
        const toast = document.getElementById("focus-toast");
        if (toast) {
          toast.textContent = data.locked
            ? "Focus mode ON \u2014 cursor locked in Etelly. Press Ctrl+Alt+E or Esc to exit."
            : "Focus mode OFF \u2014 cursor released.";
          toast.classList.remove("hidden");
          clearTimeout(toast._t);
          toast._t = setTimeout(() => toast.classList.add("hidden"), data.locked ? 3500 : 1800);
        }
        break;
      }
    }
  });

  setSessionActive(false);
  renderTranscript();
  renderAnswer();
})();
