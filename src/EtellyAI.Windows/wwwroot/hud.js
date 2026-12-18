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
          { label: "Setup", detail: "Click Upload CV / Notes (PDF/DOCX/TXT/MD) at the top bar, pick your mode in \u22EE, and drag the HUD with the move icon." },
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
    btnAutoAnswer: document.getElementById("btn-auto-answer"),
    btnPauseAuto: document.getElementById("btn-pause-auto"),
    btnMoreDetail: document.getElementById("btn-more-detail"),
    btnScreenshot: document.getElementById("btn-screenshot"),
    btnChat: document.getElementById("btn-chat"),
    btnToggleScreen: document.getElementById("btn-toggle-screen"),
    dotScreen: document.getElementById("dot-screen"),
    btnToggleMic: document.getElementById("btn-toggle-mic"),
    dotMic: document.getElementById("dot-mic"),
    btnToggleSystemAudio: document.getElementById("btn-toggle-system-audio"),
    dotSystemAudio: document.getElementById("dot-system-audio"),
    voiceOrb: document.getElementById("voice-orb"),
    sttStatusBadge: document.getElementById("stt-status-badge"),
    btnDrag: document.getElementById("btn-drag"),
    btnSplashDrag: document.getElementById("btn-splash-drag"),
    btnCollapse: document.getElementById("btn-collapse"),
    btnMenu: document.getElementById("btn-menu"),
    overflowMenu: document.getElementById("overflow-menu"),
    btnCloseOverflow: document.getElementById("btn-close-overflow"),
    btnModels: document.getElementById("btn-models"),
    modelsPanel: document.getElementById("models-panel"),
    btnCloseModels: document.getElementById("btn-close-models"),
    modelsSavedMsg: document.getElementById("models-saved-msg"),
    btnSettings: document.getElementById("btn-settings"),
    settingsMenu: document.getElementById("settings-menu"),
    btnCloseSettings: document.getElementById("btn-close-settings"),
    settingApiUrl: document.getElementById("setting-api-url"),
    licenseGate: document.getElementById("license-gate"),
    gateHwid: document.getElementById("gate-hwid"),
    btnGateCopyHwid: document.getElementById("btn-gate-copy-hwid"),
    gateLicenseInput: document.getElementById("gate-license-input"),
    btnGateActivate: document.getElementById("btn-gate-activate"),
    gateLicenseMsg: document.getElementById("gate-license-msg"),
    btnSplashPowerExit: document.getElementById("btn-splash-power-exit"),
    settingOpenRouterKey: document.getElementById("setting-openrouter-key"),
    settingDeepgramKey: document.getElementById("setting-deepgram-key"),
    settingLicenseKey: document.getElementById("setting-license-key"),
    btnChangeLicense: document.getElementById("btn-change-license"),
    btnActivateLicense: document.getElementById("btn-activate-license"),
    licenseHwidBadge: document.getElementById("license-hwid-badge"),
    btnCopyHwid: document.getElementById("btn-copy-hwid"),
    licenseStatusDesc: document.getElementById("license-status-desc"),
    settingModelPills: document.getElementById("setting-model-pills"),
    setupModelPills: document.getElementById("setup-model-pills"),
    btnSaveSettings: document.getElementById("btn-save-settings"),
    btnToggleModelPicker: document.getElementById("btn-toggle-model-picker"),
    selectedModelIcon: document.getElementById("selected-model-icon"),
    selectedModelName: document.getElementById("selected-model-name"),
    modelPickerList: document.getElementById("model-picker-list"),
    modelSelectNotice: document.getElementById("model-select-notice"),
    settingModelBurnDesc: document.getElementById("setting-model-burn-desc"),
    btnSaveModel: document.getElementById("btn-save-model"),
    settingsSavedMsg: document.getElementById("settings-saved-msg"),
    btnResetOnboarding: document.getElementById("btn-reset-onboarding"),
    launchSplash: document.getElementById("launch-splash"),
    onboardingWelcome: document.getElementById("onboarding-welcome"),
    btnStartSetup: document.getElementById("btn-start-setup"),
    setupWizard: document.getElementById("setup-wizard"),
    setupStepLabel: document.getElementById("setup-step-label"),
    setupProgressBar: document.getElementById("setup-progress-bar"),
    setupStep1: document.getElementById("setup-step-1"),
    setupStep2: document.getElementById("setup-step-2"),
    setupStep3: document.getElementById("setup-step-3"),
    setupTierGrid: document.getElementById("setup-tier-grid"),
    setupUserName: document.getElementById("setup-user-name"),
    setupTargetRole: document.getElementById("setup-target-role"),
    setupOpenRouterKey: document.getElementById("setup-openrouter-key"),
    setupDeepgramKey: document.getElementById("setup-deepgram-key"),
    setupCvStatus: document.getElementById("setup-cv-status"),
    btnSetupUploadCv: document.getElementById("btn-setup-upload-cv"),
    btnSetupBack: document.getElementById("btn-setup-back"),
    btnSetupNext: document.getElementById("btn-setup-next"),
    btnSetupFinish: document.getElementById("btn-setup-finish"),
    btnCancelSetup: document.getElementById("btn-cancel-setup"),
    btnDeepReasoning: document.getElementById("btn-deep-reasoning"),
    deepReasoningBadge: document.getElementById("deep-reasoning-badge"),
    btnEnd: document.getElementById("btn-end"),
    btnClearTranscript: document.getElementById("btn-clear-transcript"),
    btnExpandTranscript: document.getElementById("btn-expand-transcript"),
    btnPrev: document.getElementById("btn-prev"),
    btnNext: document.getElementById("btn-next"),
    btnClearAnswer: document.getElementById("btn-clear-answer"),
    creditCount: document.getElementById("credit-count"),
    btnExpandPane: document.getElementById("btn-expand-pane"),
    btnCopy: document.getElementById("btn-copy"),
    aiResponseStatus: document.getElementById("ai-response-status"),
    aiStatusSpinner: document.getElementById("ai-status-spinner"),
    aiStatusDot: document.getElementById("ai-status-dot"),
    aiStatusText: document.getElementById("ai-status-text"),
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
    cvBar: document.getElementById("cv-bar"),
    tier1: document.getElementById("tier-1"),
    btnRegenQr: document.getElementById("btn-regen-qr"),
    remoteQrImg: document.getElementById("remote-qr-img"),
    remoteUrl: document.getElementById("remote-url"),
    remoteConnStatus: document.getElementById("remote-conn-status")
  };

  function updateCvDisplay(fileName) {
    const label = fileName || "No CV / Notes uploaded";
    el.cvStatus.textContent = label;
    el.cvBarStatus.textContent = label;
    if (el.setupCvStatus) el.setupCvStatus.textContent = fileName || "Optional";
    el.cvStatus.classList.remove("cv-uploading");
    el.cvBarStatus.classList.remove("cv-uploading");
    el.btnTopUploadCv.classList.remove("uploading");
    el.cvStatus.classList.toggle("cv-uploaded", !!fileName);
    el.cvBarStatus.classList.toggle("cv-uploaded", !!fileName);
    el.btnClearCv.classList.toggle("hidden", !fileName);
    el.btnTopClearCv.classList.toggle("hidden", !fileName);
  }

  function setCvUploading(fileName) {
    const label = fileName ? `Uploading ${fileName}...` : "Uploading...";
    el.cvStatus.textContent = label;
    el.cvBarStatus.textContent = label;
    el.cvStatus.classList.remove("cv-uploaded");
    el.cvBarStatus.classList.remove("cv-uploaded");
    el.cvStatus.classList.add("cv-uploading");
    el.cvBarStatus.classList.add("cv-uploading");
    el.btnTopUploadCv.classList.add("uploading");
  }

  function renderTranscript() {
    el.pills.innerHTML = "";
    const finalText = state.transcriptChunks.join(" ").trim();
    const partialText = (state.partialTranscript || "").trim();
    if (!finalText && !partialText) return;

    const bubble = document.createElement("div");
    bubble.className = "phrase-pill";
    if (finalText) {
      bubble.appendChild(document.createTextNode(finalText));
    }
    if (partialText) {
      if (finalText) bubble.appendChild(document.createTextNode(" "));
      const partialSpan = document.createElement("span");
      partialSpan.className = "phrase-partial";
      partialSpan.textContent = partialText;
      bubble.appendChild(partialSpan);
    }
    el.pills.appendChild(bubble);
    el.pills.scrollTop = el.pills.scrollHeight;
  }

  function setAiResponseStatus(mode, text) {
    if (!el.aiResponseStatus) return;
    el.aiResponseStatus.classList.remove("hidden", "ok", "warn", "error");
    el.responseBody?.classList.remove("status-ok", "status-warn", "status-error");
    if (mode === "hidden") {
      el.aiResponseStatus.classList.add("hidden");
      return;
    }

    const isLoading = mode === "loading";
    el.aiStatusSpinner?.classList.toggle("hidden", !isLoading);
    el.aiStatusDot?.classList.toggle("hidden", isLoading);
    el.aiStatusText.textContent = text || "";
    el.aiResponseStatus.title = text || "";
    el.aiResponseStatus.classList.toggle("marquee", (text || "").length > 22);

    if (isLoading || mode === "warn") {
      el.aiResponseStatus.classList.add("warn");
      if (!isLoading) el.responseBody?.classList.add("status-warn");
    } else if (mode === "error") {
      el.aiResponseStatus.classList.add("error");
      el.responseBody?.classList.add("status-error");
    } else {
      el.aiResponseStatus.classList.add("ok");
      el.responseBody?.classList.add("status-ok");
    }
  }

  function classifyTurnStatus(turn) {
    if (!turn) return { mode: "hidden", text: "" };
    const thesis = (turn.leadThesis || "").toLowerCase();
    const bulletsJson = JSON.stringify(turn.bullets || []).toLowerCase();
    if (thesis.startsWith("openrouter error:") || thesis.includes("error:")) {
      return { mode: "error", text: "Error" };
    }
    if (bulletsJson.includes("add your openrouter key")) {
      return { mode: "warn", text: "Warning • Fallback" };
    }
    return { mode: "ok", text: "Success" };
  }

  let renderedHistoryCount = 0;

  function buildReelCard(item, idx) {
    const card = document.createElement("article");
    card.className = "reel-turn";
    card.dataset.idx = String(idx);
    card.onclick = () => {
      if (state.activeIndex !== idx) {
        state.activeIndex = idx;
        renderAnswer();
      }
    };

    const qRow = document.createElement("div");
    qRow.className = "question-row";
    const qEcho = document.createElement("div");
    qEcho.className = "question-echo";
    qEcho.textContent = item.question || "Response";
    const ts = document.createElement("span");
    ts.className = "reel-time";
    ts.textContent = item.timestamp || "";
    qRow.appendChild(qEcho);
    qRow.appendChild(ts);
    card.appendChild(qRow);

    const thesis = document.createElement("p");
    thesis.className = "lead-thesis";
    thesis.textContent = item.leadThesis || "";
    card.appendChild(thesis);

    if (item.bullets && item.bullets.length > 0) {
      const ul = document.createElement("ul");
      ul.className = "bullet-list";
      item.bullets.forEach((b) => {
        const text = (b.detail || b.label || "").trim();
        if (!text) return;
        const li = document.createElement("li");
        li.textContent = text;
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    if (item.closingCue) {
      const cue = document.createElement("p");
      cue.className = "closing-cue";
      cue.textContent = item.closingCue;
      card.appendChild(cue);
    }
    return card;
  }

  function renderAnswer() {
    const turn = state.history[state.activeIndex];
    el.btnPrev.disabled = state.activeIndex <= 0;
    el.btnNext.disabled = state.activeIndex >= state.history.length - 1;

    if (!state.history.length || !turn) {
      el.responseBody.innerHTML = "";
      renderedHistoryCount = 0;
      el.responseBody.classList.add("hidden");
      el.emptyState.classList.remove("hidden");
      el.answerTimestamp.textContent = "Answer \u2022 --:--";
      if (el.btnMoreDetail) el.btnMoreDetail.disabled = true;
      return;
    }

    if (el.btnMoreDetail) el.btnMoreDetail.disabled = false;
    el.responseBody.classList.remove("hidden");
    el.emptyState.classList.add("hidden");
    el.answerTimestamp.textContent = `Answer ${state.activeIndex + 1}/${state.history.length} \u2022 ${turn.timestamp}`;
    const st = classifyTurnStatus(turn);
    setAiResponseStatus(st.mode, st.text);

    if (renderedHistoryCount === 0 || state.history.length < renderedHistoryCount) {
      el.responseBody.innerHTML = "";
      renderedHistoryCount = 0;
    }

    for (let idx = renderedHistoryCount; idx < state.history.length; idx++) {
      el.responseBody.appendChild(buildReelCard(state.history[idx], idx));
    }
    renderedHistoryCount = state.history.length;

    let activeEl = null;
    for (let i = 0; i < el.responseBody.children.length; i++) {
      const child = el.responseBody.children[i];
      const isAct = i === state.activeIndex;
      child.classList.toggle("active", isAct);
      if (isAct) activeEl = child;
    }

    if (activeEl) {
      activeEl.scrollIntoView({ behavior: "smooth", block: "end" });
    }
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
  let autoAnswerOn = true;
  let autoAnswerPaused = false;
  function syncAutoButtons() {
    if (el.btnAutoAnswer) {
      el.btnAutoAnswer.textContent = autoAnswerOn ? "Auto: ON" : "Auto: OFF";
      el.btnAutoAnswer.classList.toggle("subtle", !autoAnswerOn);
    }
    if (el.btnPauseAuto) {
      el.btnPauseAuto.disabled = !autoAnswerOn;
      el.btnPauseAuto.textContent = autoAnswerPaused ? "Resume" : "Pause";
      el.btnPauseAuto.classList.toggle("subtle", !autoAnswerPaused);
    }
  }
  syncAutoButtons();

  if (el.btnAutoAnswer) {
    el.btnAutoAnswer.onclick = () => {
      autoAnswerOn = !autoAnswerOn;
      if (!autoAnswerOn) autoAnswerPaused = false;
      syncAutoButtons();
      postToHost("TOGGLE_AUTO_ANSWER", { enabled: autoAnswerOn });
    };
  }
  if (el.btnPauseAuto) {
    el.btnPauseAuto.onclick = () => {
      if (!autoAnswerOn) return;
      autoAnswerPaused = !autoAnswerPaused;
      syncAutoButtons();
      postToHost("TOGGLE_AUTO_PAUSE", { paused: autoAnswerPaused });
    };
  }
  if (el.btnMoreDetail) {
    el.btnMoreDetail.onclick = () => {
      const turn = state.history[state.activeIndex];
      if (!turn) return;
      postToHost("EXPAND_DETAIL", {
        question: turn.question || "",
        previousThesis: turn.leadThesis || ""
      });
    };
  }
  el.btnAnswer.onclick = () => {
    if (!state.sessionActive) setSessionActive(true);
    const liveQuestion = [...state.transcriptChunks, state.partialTranscript].filter(Boolean).join(" ").trim();
    postToHost("TRIGGER_ANSWER", { question: liveQuestion });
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
  el.btnToggleSystemAudio.onclick = () => {
    const off = el.dotSystemAudio.classList.toggle("off");
    el.btnToggleSystemAudio.classList.toggle("muted", off);
    postToHost("TOGGLE_SYSTEM_AUDIO", { enabled: !off });
  };

  function bindWindowDrag(handle) {
    if (!handle) return;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    handle.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.screenX;
      lastY = e.screenY;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.screenX - lastX;
      const dy = e.screenY - lastY;
      if (dx !== 0 || dy !== 0) {
        lastX = e.screenX;
        lastY = e.screenY;
        postToHost("MOVE_WINDOW", { dx, dy });
      }
    });
    handle.addEventListener("pointerup", (e) => {
      dragging = false;
      handle.releasePointerCapture(e.pointerId);
    });
  }
  bindWindowDrag(el.btnDrag);
  bindWindowDrag(el.btnSplashDrag);

  el.btnCollapse.onclick = () => {
    const isCurrentlyHidden = el.tier3.classList.contains("hidden");
    state.collapsed = !isCurrentlyHidden;
    el.tier2.classList.toggle("hidden", state.collapsed);
    el.tier3.classList.toggle("hidden", state.collapsed);
  };
  if (el.btnMenu) {
    el.btnMenu.onclick = () => {
      el.settingsMenu?.classList.add("hidden");
      el.shortcutsPanel?.classList.add("hidden");
      el.remotePanel?.classList.add("hidden");
      el.overflowMenu?.classList.toggle("hidden");
    };
  }
  if (el.btnCloseOverflow) {
    el.btnCloseOverflow.onclick = () => el.overflowMenu?.classList.add("hidden");
  }
  if (el.btnModels) {
    el.btnModels.onclick = () => {
      el.overflowMenu?.classList.add("hidden");
      el.settingsMenu?.classList.add("hidden");
      el.shortcutsPanel?.classList.add("hidden");
      el.remotePanel?.classList.add("hidden");
      el.modelsPanel?.classList.toggle("hidden");
    };
  }
  if (el.btnCloseModels) {
    el.btnCloseModels.onclick = () => el.modelsPanel?.classList.add("hidden");
  }
  el.btnSettings.onclick = () => {
    el.overflowMenu?.classList.add("hidden");
    el.modelsPanel?.classList.add("hidden");
    el.shortcutsPanel?.classList.add("hidden");
    el.remotePanel?.classList.add("hidden");
    el.settingsMenu?.classList.toggle("hidden");
  };
  el.btnCloseSettings.onclick = () => el.settingsMenu?.classList.add("hidden");
  el.btnShortcuts.onclick = () => {
    el.overflowMenu?.classList.add("hidden");
    el.modelsPanel?.classList.add("hidden");
    el.settingsMenu?.classList.add("hidden");
    el.remotePanel?.classList.add("hidden");
    el.shortcutsPanel?.classList.toggle("hidden");
  };
  el.btnCloseShortcuts.onclick = () => el.shortcutsPanel?.classList.add("hidden");
  el.btnRemote.onclick = () => {
    el.overflowMenu?.classList.add("hidden");
    el.modelsPanel?.classList.add("hidden");
    el.settingsMenu?.classList.add("hidden");
    el.shortcutsPanel?.classList.add("hidden");
    el.remotePanel?.classList.toggle("hidden");
  };
  el.btnCloseRemote.onclick = () => {
    remoteDismissed = true;
    el.remotePanel.classList.add("hidden");
  };
  el.btnRegenQr.onclick = () => postToHost("REGENERATE_REMOTE_QR");
  let setupStep = 1;
  let selectedPlanTier = "free";
  let availableTiers = [
    { id: "free", name: "Free Trial", priceDisplay: "\u20A60", credits: 1500, capacitySummary: "~1\u20132 mock sessions (15m STT)" },
    { id: "starter", name: "Starter", priceDisplay: "\u20A615,000", credits: 15000, capacitySummary: "~15\u201320 full 30m interviews" },
    { id: "standard", name: "Standard", priceDisplay: "\u20A625,000", credits: 25000, capacitySummary: "~30\u201340 interviews + coding" },
    { id: "pro", name: "Pro / Power", priceDisplay: "\u20A645,000", credits: 50000, capacitySummary: "~65\u201380 interviews + priority" }
  ];

  function renderPlanTiers() {
    if (!el.setupTierGrid) return;
    el.setupTierGrid.innerHTML = "";
    availableTiers.forEach((t) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `tier-card${selectedPlanTier === t.id ? " selected" : ""}`;
      card.innerHTML = `
        <div class="tier-top">
          <span class="tier-name">${t.name}</span>
          <span class="tier-price">${t.priceDisplay}</span>
        </div>
        <div class="tier-credits">${Number(t.credits).toLocaleString()} Credits</div>
        <div class="tier-cap">${t.capacitySummary}</div>
      `;
      card.onclick = () => {
        selectedPlanTier = t.id;
        renderPlanTiers();
      };
      el.setupTierGrid.appendChild(card);
    });
  }

  function applyWalletUi(wallet) {
    if (!wallet) return;
    if (wallet.planTierId) {
      selectedPlanTier = wallet.planTierId;
      document.querySelectorAll(".plan-pill").forEach((btn) => {
        btn.classList.toggle("selected", btn.dataset.plan === selectedPlanTier);
      });
    }
    if (el.creditCount) {
      const c = Math.max(0, Math.round(Number(wallet.creditsRemaining) || 0));
      el.creditCount.textContent = `${wallet.planName || "Free Trial"} \u2022 ${c.toLocaleString()} credits`;
    }
    if (el.deepReasoningBadge) {
      const on = !!wallet.deepReasoningEnabled;
      el.deepReasoningBadge.textContent = on ? "ON" : "OFF";
      el.deepReasoningBadge.classList.toggle("on", on);
    }
  }

  function renderSetupStep() {
    el.setupStepLabel.textContent = `Step ${setupStep} of 3`;
    el.setupProgressBar.style.width = `${setupStep * 33.33}%`;
    el.setupStep1.classList.toggle("hidden", setupStep !== 1);
    el.setupStep2.classList.toggle("hidden", setupStep !== 2);
    el.setupStep3.classList.toggle("hidden", setupStep !== 3);
    el.btnSetupBack.classList.toggle("hidden", setupStep === 1);
    el.btnSetupNext.classList.toggle("hidden", setupStep === 3);
    el.btnSetupFinish.classList.toggle("hidden", setupStep !== 3);
    if (setupStep === 2) renderPlanTiers();
  }

  let remoteDismissed = false;
  function setMainHudVisible(visible) {
    el.root?.classList.toggle("splash-active", !visible);
    el.cvBar?.classList.toggle("hidden", !visible);
    el.tier1?.classList.toggle("hidden", !visible);
    if (!visible) {
      el.tier2?.classList.add("hidden");
      el.tier3?.classList.add("hidden");
      el.overflowMenu?.classList.add("hidden");
      el.modelsPanel?.classList.add("hidden");
      el.settingsMenu?.classList.add("hidden");
      el.shortcutsPanel?.classList.add("hidden");
      el.remotePanel?.classList.add("hidden");
    } else if (!remoteDismissed) {
      el.remotePanel?.classList.remove("hidden");
    }
  }

  let availableModels = [
    { id: "openai/gpt-4o-mini", name: "GPT-4o mini", provider: "OpenAI", tier: "Budget", burnRate: 3.21 },
    { id: "claude-haiku-5.5", name: "Claude Haiku 5.5", provider: "Claude", tier: "Budget", burnRate: 2.39 },
    { id: "gpt-6-luna", name: "GPT-6 Luna", provider: "OpenAI", tier: "Budget", burnRate: 2.39 },
    { id: "deepseek-v4.1-flash", name: "DeepSeek V4.1 Flash", provider: "DeepSeek", tier: "Budget", burnRate: 6.63 },
    { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash", provider: "Gemini", tier: "Budget / Fast", burnRate: 17.92 },
    { id: "gpt-6.1-terra", name: "GPT-6.1 Terra", provider: "OpenAI", tier: "Mid-Level", burnRate: 23.89 },
    { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", provider: "Gemini", tier: "Mid-Level", burnRate: 35.89 },
    { id: "claude-sonnet-5.5", name: "Claude Sonnet 5.5", provider: "Claude", tier: "Mid-Flagship", burnRate: 47.77 },
    { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", provider: "OpenAI", tier: "Mid-Flagship", burnRate: 47.77 },
    { id: "openai/gpt-4o", name: "GPT-4o", provider: "OpenAI", tier: "Mid-Flagship", burnRate: 53.55 },
    { id: "gemini-4-neon", name: "Gemini 4 Neon", provider: "Gemini", tier: "High / Flagship", burnRate: 71.77 },
    { id: "claude-opus-5.5", name: "Claude Opus 5.5", provider: "Claude", tier: "High / Coding", burnRate: 95.54 },
    { id: "gemini-4-carbon", name: "Gemini 4 Carbon", provider: "Gemini", tier: "High / Flagship", burnRate: 95.54 },
    { id: "claude-fable-5.2", name: "Claude Fable 5.2", provider: "Claude", tier: "Heavy Reasoning", burnRate: 192.31 },
    { id: "gpt-6.3-astra", name: "GPT-6.3 Astra (Standard)", provider: "OpenAI", tier: "Ultra Flagship", burnRate: 192.31 },
    { id: "gpt-6.3-astra-fast", name: "GPT-6.3 Astra (Fast)", provider: "OpenAI", tier: "Ultra Fast", burnRate: 384.62 }
  ];

  const MODEL_LOGOS = {
    OpenAI: `<img src="logos/openai-dark.png" alt="OpenAI" width="16" height="16" style="object-fit:contain;display:block;" />`,
    Claude: `<img src="logos/claude.png" alt="Claude" width="16" height="16" style="object-fit:contain;display:block;" />`,
    Gemini: `<img src="logos/gemini.png" alt="Gemini" width="16" height="16" style="object-fit:contain;display:block;" />`,
    DeepSeek: `<img src="logos/deepseek.png" alt="DeepSeek" width="16" height="16" style="object-fit:contain;display:block;" />`
  };

  function populateModelSelect() {
    if (!el.modelPickerList) return;
    el.modelPickerList.innerHTML = "";
    const tierGroups = [
      { label: "Low", items: availableModels.filter((m) => Number(m.burnRate || 0) < 20) },
      { label: "Mid", items: availableModels.filter((m) => Number(m.burnRate || 0) >= 20 && Number(m.burnRate || 0) < 70) },
      { label: "High", items: availableModels.filter((m) => Number(m.burnRate || 0) >= 70) }
    ];

    tierGroups.forEach(({ label, items }) => {
      if (items.length === 0) return;

      const groupEl = document.createElement("div");
      groupEl.className = "model-group";

      const title = document.createElement("div");
      title.className = "model-group-title";
      title.textContent = label;
      groupEl.appendChild(title);

      const grid = document.createElement("div");
      grid.className = "model-group-grid";

      items.forEach((m) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `model-option-btn${m.id === selectedModel ? " selected" : ""}`;
        btn.dataset.modelId = m.id;
        btn.innerHTML = `<span class="model-logo-slot">${MODEL_LOGOS[m.provider] || MODEL_LOGOS.OpenAI}</span><span class="model-option-name">${m.name}</span>`;
        btn.onclick = () => {
          setSelectedModel(m.id);
          savedModel = selectedModel;
          postToHost("SAVE_SETTINGS", { aiModel: selectedModel });
          el.modelsSavedMsg?.classList.remove("hidden");
          setTimeout(() => el.modelsSavedMsg?.classList.add("hidden"), 1400);
          el.settingsSavedMsg?.classList.remove("hidden");
          setTimeout(() => el.settingsSavedMsg?.classList.add("hidden"), 1400);
        };
        grid.appendChild(btn);
      });

      groupEl.appendChild(grid);
      el.modelPickerList.appendChild(groupEl);
    });
  }

  function updateModelBurnLabel(modelId) {
    const found = availableModels.find((m) => m.id === modelId) || availableModels[1];
    if (!found) return;
    if (el.settingModelBurnDesc) el.settingModelBurnDesc.textContent = found.tier;
    if (el.selectedModelName) el.selectedModelName.textContent = found.name;
    if (el.selectedModelIcon) el.selectedModelIcon.innerHTML = MODEL_LOGOS[found.provider] || MODEL_LOGOS.OpenAI;

    if (el.modelSelectNotice) {
      el.modelSelectNotice.classList.remove("is-info", "is-warn", "is-high");
      const rate = Number(found.burnRate || 0);
      if (rate >= 70) {
        el.modelSelectNotice.classList.add("is-high");
        el.modelSelectNotice.textContent =
          `${found.name} selected — high credit usage. Flagship reasoning consumes credits much faster than standard models.`;
      } else if (rate >= 20) {
        el.modelSelectNotice.classList.add("is-warn");
        el.modelSelectNotice.textContent =
          `${found.name} selected — moderate credit usage. Balances deeper reasoning with faster credit consumption.`;
      } else {
        el.modelSelectNotice.classList.add("is-info");
        el.modelSelectNotice.textContent =
          `${found.name} selected — low credit usage. Best for everyday live interviews and longest session time.`;
      }
    }
  }

  let selectedModel = "gpt-6-luna";
  let savedModel = "gpt-6-luna";

  function setSelectedModel(modelId) {
    const normalized =
      modelId === "google/gemini-2.5-flash" ? "gemini-3.8-flash" :
      modelId === "google/gemini-4-neon" ? "gemini-4-neon" :
      modelId;
    selectedModel = availableModels.some((m) => m.id === normalized) ? normalized : "openai/gpt-4o-mini";
    updateModelBurnLabel(selectedModel);
    document.querySelectorAll(".model-option-btn").forEach((btn) => {
      btn.classList.toggle("selected", btn.dataset.modelId === selectedModel);
    });
  }

  populateModelSelect();
  setSelectedModel(selectedModel);

  if (el.btnToggleModelPicker) {
    el.btnToggleModelPicker.onclick = () => {
      el.modelPickerList?.classList.toggle("hidden");
    };
  }

  if (el.btnSaveModel) {
    el.btnSaveModel.onclick = () => {
      savedModel = selectedModel;
      postToHost("SAVE_SETTINGS", {
        aiModel: selectedModel
      });
      el.btnSaveModel.classList.add("hidden");
      el.settingsSavedMsg?.classList.remove("hidden");
      setTimeout(() => el.settingsSavedMsg?.classList.add("hidden"), 1500);
    };
  }

  function applyLicenseGate(lic, immediate = false) {
    if (el.gateHwid && lic?.machineId) el.gateHwid.textContent = lic.machineId;
    const isExpired = !!(lic?.expiresAtUtc && new Date(lic.expiresAtUtc) <= new Date());
    const hasValidLicense = !!(lic && lic.activeLicenseId && !lic.isRevoked && !isExpired);

    const SPLASH_DURATION_MS = 10000;
    if (hasValidLicense) {
      el.licenseGate?.classList.add("hidden");
      if (immediate) {
        stopBootLoader();
        el.launchSplash?.classList.add("hidden");
        setMainHudVisible(true);
      } else {
        setMainHudVisible(false);
        setTimeout(() => {
          el.launchSplash?.classList.add("fade-out");
          setTimeout(() => {
            stopBootLoader();
            el.launchSplash?.classList.add("hidden");
            setMainHudVisible(true);
          }, 350);
        }, SPLASH_DURATION_MS);
      }
    } else {
      setMainHudVisible(false);
      el.launchSplash?.classList.remove("hidden", "fade-out");
      const showGate = () => {
        stopBootLoader();
        el.launchSplash?.classList.add("has-gate");
        el.licenseGate?.classList.remove("hidden");
        if (lic?.isRevoked && el.gateLicenseMsg) {
          el.gateLicenseMsg.textContent = "Your previous license was revoked. Enter a new license key.";
          el.gateLicenseMsg.style.color = "#f87171";
          el.gateLicenseMsg.classList.remove("hidden");
        } else if (isExpired && el.gateLicenseMsg) {
          el.gateLicenseMsg.textContent = "Your license expired. Enter a new license key to continue.";
          el.gateLicenseMsg.style.color = "#fbbf24";
          el.gateLicenseMsg.classList.remove("hidden");
        }
        el.gateLicenseInput?.focus();
      };
      if (immediate) showGate();
      else setTimeout(showGate, SPLASH_DURATION_MS);
    }
  }

  function submitGateLicense() {
    const key = el.gateLicenseInput?.value.trim();
    if (!key) return;
    if (el.gateLicenseMsg) {
      el.gateLicenseMsg.textContent = "Verifying signature…";
      el.gateLicenseMsg.style.color = "rgba(255,255,255,0.65)";
      el.gateLicenseMsg.classList.remove("hidden");
    }
    postToHost("ACTIVATE_LICENSE", { licenseKey: key });
  }

  if (el.btnGateActivate) el.btnGateActivate.onclick = submitGateLicense;
  if (el.gateLicenseInput) {
    el.gateLicenseInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitGateLicense();
      }
    });
  }
  if (el.btnGateCopyHwid) {
    el.btnGateCopyHwid.onclick = () => {
      const hwid = el.gateHwid?.textContent?.trim();
      if (!hwid) return;
      navigator.clipboard?.writeText(hwid);
      el.btnGateCopyHwid.textContent = "Copied";
      setTimeout(() => (el.btnGateCopyHwid.textContent = "Copy ID"), 1200);
    };
  }
  if (el.btnSplashPowerExit) {
    el.btnSplashPowerExit.onclick = () => postToHost("EXIT_APP");
  }

  function applyOnboardingUi(_onboarding, _immediate = false) {
    // Onboarding wizard removed; startup is gated exclusively by applyLicenseGate().
  }

  if (el.btnStartSetup) {
    el.btnStartSetup.onclick = () => {
      setupStep = 1;
      renderSetupStep();
      if (el.setupOpenRouterKey && !el.setupOpenRouterKey.value) el.setupOpenRouterKey.value = el.settingOpenRouterKey.value;
      if (el.setupDeepgramKey && !el.setupDeepgramKey.value) el.setupDeepgramKey.value = el.settingDeepgramKey.value;
      setSelectedModel(selectedModel);
      el.launchSplash?.classList.add("hidden");
      el.setupWizard?.classList.remove("hidden");
      el.setupUserName?.focus();
    };
  }
  if (el.btnCancelSetup) {
    el.btnCancelSetup.onclick = () => {
      el.setupWizard?.classList.add("hidden");
      el.launchSplash?.classList.remove("hidden", "fade-out");
      el.onboardingWelcome?.classList.remove("hidden");
    };
  }
  if (el.btnSetupBack) {
    el.btnSetupBack.onclick = () => {
      if (setupStep > 1) { setupStep--; renderSetupStep(); }
    };
  }
  if (el.btnSetupNext) {
    el.btnSetupNext.onclick = () => {
      if (setupStep < 3) { setupStep++; renderSetupStep(); }
    };
  }
  if (el.btnSetupUploadCv) {
    el.btnSetupUploadCv.onclick = () => postToHost("UPLOAD_CV");
  }
  if (el.btnSetupFinish) {
    el.btnSetupFinish.onclick = () => {
      postToHost("COMPLETE_ONBOARDING", {
        userName: el.setupUserName?.value.trim() || "",
        targetRole: el.setupTargetRole?.value.trim() || "",
        planTier: selectedPlanTier,
        preferredModel: selectedModel,
        openRouterKey: el.setupOpenRouterKey?.value.trim() || "",
        deepgramKey: el.setupDeepgramKey?.value.trim() || ""
      });
    };
  }
  if (el.btnDeepReasoning) {
    el.btnDeepReasoning.onclick = () => {
      const next = el.deepReasoningBadge?.textContent !== "ON";
      postToHost("TOGGLE_DEEP_REASONING", { enabled: next });
    };
  }
  if (el.btnResetOnboarding) {
    el.btnResetOnboarding.onclick = () => {
      el.settingsMenu.classList.add("hidden");
      postToHost("RESET_ONBOARDING");
    };
  }

  if (el.btnCopyHwid) {
    el.btnCopyHwid.onclick = () => {
      const hwid = el.licenseHwidBadge?.textContent?.trim();
      if (!hwid) return;
      navigator.clipboard?.writeText(hwid);
      el.btnCopyHwid.textContent = "Copied";
      setTimeout(() => (el.btnCopyHwid.textContent = "Copy ID"), 1200);
    };
  }
  let licenseFieldLocked = false;

  if (el.btnChangeLicense) {
    el.btnChangeLicense.onclick = () => {
      licenseFieldLocked = false;
      if (el.settingLicenseKey) {
        el.settingLicenseKey.readOnly = false;
        el.settingLicenseKey.value = "";
        el.settingLicenseKey.placeholder = "Paste new signed license key…";
        el.settingLicenseKey.focus();
      }
      el.btnChangeLicense.classList.add("hidden");
      el.btnActivateLicense?.classList.remove("hidden");
    };
  }

  if (el.btnActivateLicense) {
    el.btnActivateLicense.onclick = () => {
      if (licenseFieldLocked) return;
      const key = el.settingLicenseKey?.value.trim();
      if (!key) return;
      if (el.licenseStatusDesc) el.licenseStatusDesc.textContent = "Verifying signature…";
      postToHost("ACTIVATE_LICENSE", { licenseKey: key });
    };
  }

  function applyLicenseUi(lic) {
    if (!lic) return;
    if (el.licenseHwidBadge && lic.machineId) el.licenseHwidBadge.textContent = lic.machineId;
    const isActive = !!(lic.activeLicenseId && !lic.isRevoked);
    if (el.licenseStatusDesc && lic.activeLicenseId) {
      el.licenseStatusDesc.textContent = lic.isRevoked
        ? "License revoked — enter a new key"
        : `Active (${lic.planTier || "licensed"}) • Key securely stored`;
    }
    if (el.settingLicenseKey) {
      if (isActive) {
        licenseFieldLocked = true;
        el.settingLicenseKey.type = "password";
        el.settingLicenseKey.value = "********************";
        el.settingLicenseKey.readOnly = true;
        el.btnChangeLicense?.classList.remove("hidden");
        el.btnActivateLicense?.classList.add("hidden");
      } else {
        licenseFieldLocked = false;
        el.settingLicenseKey.type = "password";
        el.settingLicenseKey.readOnly = false;
        el.settingLicenseKey.value = "";
        el.btnChangeLicense?.classList.add("hidden");
        el.btnActivateLicense?.classList.remove("hidden");
      }
    }
  }

  if (el.btnSaveSettings) {
    el.btnSaveSettings.onclick = () => {
      postToHost("SAVE_SETTINGS", {
        aiModel: selectedModel
      });
      el.settingsSavedMsg?.classList.remove("hidden");
      setTimeout(() => el.settingsSavedMsg?.classList.add("hidden"), 1500);
    };
  }
  function setSessionActive(active) {
    state.sessionActive = active;
    state.collapsed = !active;
    el.tier2.classList.toggle("hidden", !active);
    el.tier3.classList.toggle("hidden", !active);
    el.btnEnd.textContent = active ? "End" : "Start";
    el.btnEnd.title = active ? "End Session (Close Panes)" : "Start Session";
    el.btnEnd.classList.toggle("is-start", !active);
    el.dotScreen.classList.toggle("off", !active);
    el.dotSystemAudio.classList.toggle("off", !active);
    el.btnToggleScreen.classList.toggle("muted", !active);
    el.btnToggleSystemAudio.classList.toggle("muted", !active);
    if (!active) {
      el.dotMic.classList.add("off");
      el.btnToggleMic.classList.add("muted");
      state.sttSources = {};
      if (el.sttStatusBadge) el.sttStatusBadge.classList.add("hidden");
    }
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
    const text = [turn.leadThesis, ...(turn.bullets || []).map((b) => `\u2022 ${(b.detail || b.label || "").trim()}`), turn.closingCue].filter(Boolean).join("\n");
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

  const btnPowerExit = document.getElementById("btn-power-exit");
  if (btnPowerExit) {
    btnPowerExit.onclick = () => postToHost("EXIT_APP");
  }

  const collapsedDock = document.getElementById("collapsed-dock");
  const btnMinimizeHud = document.getElementById("btn-minimize-hud");
  const btnSplashMinimize = document.getElementById("btn-splash-minimize");
  const btnRestoreHud = document.getElementById("btn-restore-hud");

  function setEdgeCollapsed(isCollapsed) {
    if (isCollapsed) {
      el.overflowMenu?.classList.add("hidden");
      el.modelsPanel?.classList.add("hidden");
      el.settingsMenu?.classList.add("hidden");
      el.shortcutsPanel?.classList.add("hidden");
      el.remotePanel?.classList.add("hidden");
      el.root?.classList.add("hidden");
      collapsedDock?.classList.remove("hidden");
    } else {
      collapsedDock?.classList.add("hidden");
      el.root?.classList.remove("hidden");
    }
  }

  if (btnMinimizeHud) {
    btnMinimizeHud.onclick = () => {
      setEdgeCollapsed(true);
      postToHost("COLLAPSE_TO_EDGE");
    };
  }
  if (btnSplashMinimize) {
    btnSplashMinimize.onclick = () => {
      setEdgeCollapsed(true);
      postToHost("COLLAPSE_TO_EDGE");
    };
  }
  if (btnRestoreHud) {
    btnRestoreHud.onclick = () => {
      postToHost("RESTORE_FROM_EDGE");
      setEdgeCollapsed(false);
    };
  }

  const splashLoader = document.getElementById("splash-loader");
  const splashLoadingStatus = document.getElementById("splash-loading-status");
  const splashLoaderVer = document.getElementById("splash-loader-ver");
  let bootTimer = null;

  function stopBootLoader() {
    if (bootTimer) {
      clearInterval(bootTimer);
      bootTimer = null;
    }
    splashLoader?.classList.add("hidden");
  }

  if (splashLoadingStatus) {
    const bootStages = [
      "Starting EtellyAI…",
      "Loading stealth workspace…",
      "Syncing 16 AI models…",
      "Preparing audio engine…",
      "Almost ready…"
    ];
    let stageIdx = 0;
    bootTimer = setInterval(() => {
      if (!el.launchSplash || el.launchSplash.classList.contains("hidden") || splashLoader?.classList.contains("hidden")) {
        clearInterval(bootTimer);
        bootTimer = null;
        return;
      }
      stageIdx = Math.min(stageIdx + 1, bootStages.length - 1);
      splashLoadingStatus.textContent = bootStages[stageIdx];
    }, 2000);
  }

  const updateBanner = document.getElementById("update-banner");
  const updateVersionPill = document.getElementById("update-version-pill");
  const updateBannerText = document.getElementById("update-banner-text");
  const btnInstallUpdate = document.getElementById("btn-install-update");
  const btnDismissUpdate = document.getElementById("btn-dismiss-update");
  const updatingOverlay = document.getElementById("updating-overlay");
  const updatingTitle = document.getElementById("updating-title");
  const updatingStage = document.getElementById("updating-stage");
  const updatingPercent = document.getElementById("updating-percent");
  const updatingProgressFill = document.getElementById("updating-progress-fill");

  function showUpdatingProgress(version, stageText, percent) {
    updateBanner?.classList.add("hidden");
    updatingOverlay?.classList.remove("hidden");
    if (updatingTitle && version) updatingTitle.textContent = `Updating to EtellyAI v${version}…`;
    if (updatingStage && stageText) updatingStage.textContent = stageText;
    const pct = Math.max(5, Math.min(100, Math.round(percent || 15)));
    if (updatingPercent) updatingPercent.textContent = `${pct}%`;
    if (updatingProgressFill) updatingProgressFill.style.width = `${pct}%`;
  }

  if (btnInstallUpdate) {
    btnInstallUpdate.onclick = () => {
      btnInstallUpdate.disabled = true;
      showUpdatingProgress(updateVersionPill?.dataset?.version || "", "Connecting to release server…", 12);
      postToHost("INSTALL_UPDATE");
    };
  }
  if (btnDismissUpdate) {
    btnDismissUpdate.onclick = () => updateBanner?.classList.add("hidden");
  }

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
  if (el.btnClickThrough) el.btnClickThrough.onclick = () => postToHost("TOGGLE_CLICK_THROUGH");
  el.btnHoverThrough.onclick = () => postToHost("TOGGLE_CLICK_THROUGH");
  el.btnExitApp.onclick = () => postToHost("EXIT_APP");

  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

    if (e.key === "Escape") {
      if ((el.overflowMenu && !el.overflowMenu.classList.contains("hidden")) ||
          (el.modelsPanel && !el.modelsPanel.classList.contains("hidden")) ||
          (el.settingsMenu && !el.settingsMenu.classList.contains("hidden")) ||
          (el.shortcutsPanel && !el.shortcutsPanel.classList.contains("hidden")) ||
          (el.remotePanel && !el.remotePanel.classList.contains("hidden"))) {
        el.overflowMenu?.classList.add("hidden");
        el.modelsPanel?.classList.add("hidden");
        el.settingsMenu?.classList.add("hidden");
        el.shortcutsPanel?.classList.add("hidden");
        el.remotePanel?.classList.add("hidden");
      } else {
        postToHost("RELEASE_CURSOR_LOCK");
      }
      return;
    }

    if (isTyping) return;

    if (!e.ctrlKey && !e.altKey && !e.metaKey) {
      const k = e.key.toLowerCase();
      if (e.key === "Enter") {
        e.preventDefault();
        el.btnAnswer?.click();
        return;
      }
      if (k === "c") {
        e.preventDefault();
        el.btnClearTranscript?.click();
        el.btnClearAnswer?.click();
        return;
      }
      if (k === "p") {
        e.preventDefault();
        if (el.btnPauseAuto && !el.btnPauseAuto.disabled) el.btnPauseAuto.click();
        return;
      }
      if (k === "a") {
        e.preventDefault();
        el.btnAutoAnswer?.click();
        return;
      }
    }

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (state.activeIndex > 0) { state.activeIndex--; renderAnswer(); }
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (state.activeIndex < state.history.length - 1) { state.activeIndex++; renderAnswer(); }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (el.modelsPanel && !el.modelsPanel.classList.contains("hidden")) {
        el.modelPickerList?.scrollBy({ top: -56, behavior: "smooth" });
      } else if (el.settingsMenu && !el.settingsMenu.classList.contains("hidden")) {
        el.settingsMenu.scrollBy({ top: -64, behavior: "smooth" });
      } else {
        el.responseBody?.scrollBy({ top: -72, behavior: "smooth" });
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (el.modelsPanel && !el.modelsPanel.classList.contains("hidden")) {
        el.modelPickerList?.scrollBy({ top: 56, behavior: "smooth" });
      } else if (el.settingsMenu && !el.settingsMenu.classList.contains("hidden")) {
        el.settingsMenu.scrollBy({ top: 64, behavior: "smooth" });
      } else {
        el.responseBody?.scrollBy({ top: 72, behavior: "smooth" });
      }
    }
  });

  document.addEventListener("mousedown", (e) => {
    if (el.overflowMenu && !el.overflowMenu.classList.contains("hidden") &&
        !el.overflowMenu.contains(e.target) &&
        (!el.btnMenu || !el.btnMenu.contains(e.target))) {
      el.overflowMenu.classList.add("hidden");
    }
    if (el.modelsPanel && !el.modelsPanel.classList.contains("hidden") &&
        !el.modelsPanel.contains(e.target) &&
        (!el.btnModels || !el.btnModels.contains(e.target))) {
      el.modelsPanel.classList.add("hidden");
    }
    if (el.settingsMenu && !el.settingsMenu.classList.contains("hidden") &&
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
        if (data.appVersion && splashLoaderVer) {
          splashLoaderVer.textContent = `v${data.appVersion}`;
        }
        state.profiles = data.profiles || [];
        state.activeProfileId = data.activeProfileId || state.activeProfileId;
        renderProfiles();
        updateCvDisplay(data.cvFileName);
        if (Array.isArray(data.models) && data.models.length > 0) {
          availableModels = data.models;
          populateModelSelect();
        }
        if (data.settings) {
          if (el.settingApiUrl) el.settingApiUrl.value = data.settings.apiUrl || "";
          if (el.settingOpenRouterKey) el.settingOpenRouterKey.value = data.settings.openRouterKey || "";
          if (el.settingDeepgramKey) el.settingDeepgramKey.value = data.settings.deepgramKey || "";
          if (data.settings.aiModel) {
            savedModel = data.settings.aiModel;
            setSelectedModel(data.settings.aiModel);
            el.btnSaveModel?.classList.add("hidden");
          }
        }
        if (data.remote) {
          el.remoteUrl.textContent = data.remote.url || "";
          if (data.remote.qrDataUrl) el.remoteQrImg.src = data.remote.qrDataUrl;
        }
        if (Array.isArray(data.tiers) && data.tiers.length > 0) availableTiers = data.tiers;
        applyWalletUi(data.wallet);
        applyLicenseUi(data.license);
        applyLicenseGate(data.license, false);
        break;
      case "LICENSE_RESULT":
        applyLicenseUi(data.license);
        if (el.licenseStatusDesc) el.licenseStatusDesc.textContent = data.message || "";
        if (el.gateLicenseMsg) {
          el.gateLicenseMsg.textContent = data.message || "";
          el.gateLicenseMsg.style.color = data.ok ? "#4CC2FF" : "#f87171";
          el.gateLicenseMsg.classList.remove("hidden");
        }
        if (data.ok) {
          if (el.gateLicenseInput) el.gateLicenseInput.value = "";
          applyLicenseGate(data.license, true);
        } else if (data.status === "Revoked") {
          applyLicenseGate(data.license, true);
        }
        setAiResponseStatus(data.ok ? "ok" : "error", data.message || (data.ok ? "License activated" : "Invalid license"));
        break;
      case "ONBOARDING_UPDATED":
        if (data.aiModel) setSelectedModel(data.aiModel);
        if (data.wallet) applyWalletUi(data.wallet);
        applyOnboardingUi(data, true);
        break;
      case "DISMISS_REMOTE":
        remoteDismissed = true;
        el.remotePanel?.classList.add("hidden");
        break;
      case "WALLET_UPDATED":
        applyWalletUi(data);
        break;
      case "REMOTE_UPDATED":
        if (data.url) el.remoteUrl.textContent = data.url;
        if (data.qrDataUrl) el.remoteQrImg.src = data.qrDataUrl;
        if (el.remoteConnStatus) {
          el.remoteConnStatus.textContent = "Connection Pending";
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
      case "AUTO_SYNC":
        autoAnswerOn = !!data.enabled;
        autoAnswerPaused = !!data.paused;
        syncAutoButtons();
        break;
      case "SCROLL_ANSWER":
        el.responseBody?.scrollBy({ top: data.delta || 0, behavior: "smooth" });
        break;
      case "TRANSCRIPT_PARTIAL":
        state.partialTranscript = data.text || "";
        renderTranscript();
        break;
      case "TRANSCRIPT_CHUNK":
        state.partialTranscript = "";
        state.transcriptChunks = [...state.transcriptChunks.slice(-11), data.text];
        renderTranscript();
        break;
      case "AUDIO_LEVEL":
        if (el.voiceOrb) {
          const level = Math.max(0, Math.min(1, Number(data.level) || 0));
          el.voiceOrb.style.setProperty("--audio-level", level.toFixed(2));
          el.voiceOrb.classList.toggle("active", level > 0.04);
        }
        break;
      case "STT_STATUS":
        if (el.sttStatusBadge) {
          state.sttSources = state.sttSources || {};
          const src = data.source || "default";
          const st = (data.status || "").toLowerCase();
          state.sttSources[src] = { status: st, message: data.message || data.status || "" };

          const comp = state.sttSources.computer;
          const mic = state.sttSources.mic;
          const compOk = comp && comp.status === "connected";
          const micOk = mic && mic.status === "connected";

          el.sttStatusBadge.classList.remove("hidden", "ok", "err");
          if (compOk && micOk) {
            el.sttStatusBadge.textContent = "Speaker + Mic Live";
            el.sttStatusBadge.classList.add("ok");
            el.sttStatusBadge.title = "Speaker loopback and microphone live on Deepgram Nova-3";
          } else if (compOk) {
            el.sttStatusBadge.textContent = "Speaker Live";
            el.sttStatusBadge.classList.add("ok");
            el.sttStatusBadge.title = "Speaker loopback live on Deepgram Nova-3";
          } else if (micOk) {
            el.sttStatusBadge.textContent = "Mic Live";
            el.sttStatusBadge.classList.add("ok");
            el.sttStatusBadge.title = "Microphone live on Deepgram Nova-3";
          } else if (st === "paused") {
            const fullMsg = data.message || "Auto-stopped after 2 min without audio \u2014 credits saved";
            el.sttStatusBadge.textContent = "Idle 2m";
            el.sttStatusBadge.title = fullMsg;
            setAiResponseStatus("warn", fullMsg);
          } else if (st === "connecting" || st.startsWith("reconnecting")) {
            el.sttStatusBadge.textContent = "Connecting…";
            el.sttStatusBadge.title = data.message || "Connecting to Deepgram";
          } else {
            el.sttStatusBadge.textContent = data.message || "STT Error";
            el.sttStatusBadge.classList.add("err");
            el.sttStatusBadge.title = data.message || data.status || "STT Status";
          }
        }
        break;
      case "CLEAR_TRANSCRIPT":
        state.partialTranscript = "";
        state.transcriptChunks = [];
        renderTranscript();
        break;
      case "STREAM_START":
        if (el.tier3?.classList.contains("hidden")) {
          el.tier2?.classList.remove("hidden");
          el.tier3?.classList.remove("hidden");
          state.collapsed = false;
        }
        setAiResponseStatus("loading", "Streaming AI...");
        break;
      case "STREAM_DELTA":
        if (data.text) {
          el.responseBody.classList.remove("hidden");
          el.emptyState.classList.add("hidden");
          let previewCard = document.getElementById("streaming-preview-card");
          if (!previewCard) {
            previewCard = document.createElement("article");
            previewCard.id = "streaming-preview-card";
            previewCard.className = "reel-turn active";
            const p = document.createElement("p");
            p.className = "lead-thesis";
            previewCard.appendChild(p);
            el.responseBody.appendChild(previewCard);
          }
          previewCard.firstChild.textContent = data.text;
          previewCard.scrollIntoView({ behavior: "auto", block: "end" });
        }
        break;
      case "NEW_ANSWER":
        document.getElementById("streaming-preview-card")?.remove();
        if (data.turn) {
          if (!state.sessionActive) setSessionActive(true);
          state.history.push(data.turn);
          state.activeIndex = state.history.length - 1;
          renderAnswer();
        }
        break;
      case "CLEAR_ANSWER":
        state.history = [];
        state.activeIndex = -1;
        setAiResponseStatus("hidden", "");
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
      case "CV_UPLOADING":
        setCvUploading(data.fileName);
        break;
      case "CV_UPDATED":
        updateCvDisplay(data.fileName);
        break;
      case "PROFILE_UPDATED":
        state.activeProfileId = data.activeProfileId;
        renderProfiles();
        break;
      case "CLICK_THROUGH_CHANGED":
        if (el.clickThroughBadge) el.clickThroughBadge.textContent = data.enabled ? "ON" : "OFF";
        if (el.hoverThroughBadge) el.hoverThroughBadge.textContent = data.enabled ? "ON" : "OFF";
        el.root.classList.add("click-through-flash");
        setTimeout(() => el.root.classList.remove("click-through-flash"), 800);
        break;
      case "COLLAPSE_STATE_CHANGED":
        setEdgeCollapsed(!!data?.collapsed);
        break;
      case "UPDATE_AVAILABLE":
        if (updateBanner && updateBannerText) {
          if (updateVersionPill) {
            updateVersionPill.textContent = `v${data.currentVersion || "1.0.0"} → v${data.version}`;
            updateVersionPill.dataset.version = data.version || "";
          }
          updateBannerText.textContent = data.releaseNotes || "New version ready to install";
          if (btnInstallUpdate) {
            btnInstallUpdate.disabled = false;
            btnInstallUpdate.textContent = "Update Now";
          }
          updateBanner.classList.remove("hidden");
        }
        break;
      case "UPDATE_PROGRESS":
        showUpdatingProgress(data?.version || "", data?.stage || "Updating…", data?.percent ?? 50);
        break;
      case "UPDATE_STATUS":
        if (data?.ok === false) {
          updatingOverlay?.classList.add("hidden");
          if (updateBanner && updateBannerText) {
            updateBannerText.textContent = data.message || "Update failed.";
            if (btnInstallUpdate) {
              btnInstallUpdate.disabled = false;
              btnInstallUpdate.textContent = "Retry";
            }
            updateBanner.classList.remove("hidden");
          }
        } else if (updatingStage && data?.message && updatingOverlay && !updatingOverlay.classList.contains("hidden")) {
          updatingStage.textContent = data.message;
          if (updatingPercent) updatingPercent.textContent = "100%";
          if (updatingProgressFill) updatingProgressFill.style.width = "100%";
        }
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
