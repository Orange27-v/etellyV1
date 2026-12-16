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
    btnSettings: document.getElementById("btn-settings"),
    settingsMenu: document.getElementById("settings-menu"),
    btnCloseSettings: document.getElementById("btn-close-settings"),
    settingApiUrl: document.getElementById("setting-api-url"),
    settingOpenRouterKey: document.getElementById("setting-openrouter-key"),
    settingDeepgramKey: document.getElementById("setting-deepgram-key"),
    settingModelPills: document.getElementById("setting-model-pills"),
    setupModelPills: document.getElementById("setup-model-pills"),
    btnSaveSettings: document.getElementById("btn-save-settings"),
    settingsSavedMsg: document.getElementById("settings-saved-msg"),
    btnResetOnboarding: document.getElementById("btn-reset-onboarding"),
    launchSplash: document.getElementById("launch-splash"),
    onboardingStatusPill: document.getElementById("onboarding-status-pill"),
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
    const label = fileName || "No CV uploaded";
    el.cvStatus.textContent = label;
    el.cvBarStatus.textContent = label;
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
    state.transcriptChunks.forEach((chunk) => {
      const span = document.createElement("span");
      span.className = "phrase-pill";
      span.textContent = chunk;
      el.pills.appendChild(span);
    });
    if (state.partialTranscript) {
      const partial = document.createElement("span");
      partial.className = "phrase-pill";
      partial.style.opacity = "0.65";
      partial.textContent = state.partialTranscript;
      el.pills.appendChild(partial);
    }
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
    const st = classifyTurnStatus(turn);
    setAiResponseStatus(st.mode, st.text);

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
  el.btnMenu.onclick = () => {
    el.settingsMenu.classList.add("hidden");
    el.shortcutsPanel.classList.add("hidden");
    el.remotePanel.classList.add("hidden");
    el.overflowMenu.classList.toggle("hidden");
  };
  el.btnCloseOverflow.onclick = () => el.overflowMenu.classList.add("hidden");
  el.btnSettings.onclick = () => {
    el.overflowMenu.classList.add("hidden");
    el.shortcutsPanel.classList.add("hidden");
    el.remotePanel.classList.add("hidden");
    el.settingsMenu.classList.toggle("hidden");
  };
  el.btnCloseSettings.onclick = () => el.settingsMenu.classList.add("hidden");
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
    if (wallet.planTierId) selectedPlanTier = wallet.planTierId;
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
    el.cvBar?.classList.toggle("hidden", !visible);
    el.tier1?.classList.toggle("hidden", !visible);
    if (!visible) {
      el.tier2?.classList.add("hidden");
      el.tier3?.classList.add("hidden");
      el.overflowMenu?.classList.add("hidden");
      el.settingsMenu?.classList.add("hidden");
      el.shortcutsPanel?.classList.add("hidden");
      el.remotePanel?.classList.add("hidden");
    } else if (!remoteDismissed) {
      el.remotePanel?.classList.remove("hidden");
    }
  }

  let selectedModel = "openai/gpt-4o-mini";
  function setSelectedModel(modelId) {
    if (!modelId) return;
    selectedModel = modelId;
    document.querySelectorAll(".model-pill").forEach((btn) => {
      btn.classList.toggle("selected", btn.dataset.model === selectedModel);
    });
  }

  document.querySelectorAll(".model-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      setSelectedModel(btn.dataset.model);
      if (el.settingModelPills && el.settingModelPills.contains(btn)) {
        postToHost("SAVE_SETTINGS", {
          apiUrl: el.settingApiUrl.value.trim(),
          openRouterKey: el.settingOpenRouterKey.value.trim(),
          deepgramKey: el.settingDeepgramKey.value.trim(),
          aiModel: selectedModel
        });
      }
    });
  });

  function applyOnboardingUi(onboarding, immediate = false) {
    const isOnboarded = !!(onboarding && onboarding.isOnboarded);
    if (onboarding) {
      if (el.setupUserName) el.setupUserName.value = onboarding.userName || "";
      if (el.setupTargetRole) el.setupTargetRole.value = onboarding.targetRole || "";
      if (onboarding.preferredModel) setSelectedModel(onboarding.preferredModel);
    }

    if (isOnboarded) {
      el.onboardingStatusPill?.classList.add("hidden");
      el.onboardingWelcome?.classList.add("hidden");
      el.setupWizard?.classList.add("hidden");
      if (immediate) {
        el.launchSplash?.classList.add("hidden");
        setMainHudVisible(true);
      } else {
        setMainHudVisible(false);
        setTimeout(() => {
          el.launchSplash?.classList.add("fade-out");
          setTimeout(() => {
            el.launchSplash?.classList.add("hidden");
            setMainHudVisible(true);
          }, 360);
        }, 1050);
      }
    } else {
      setMainHudVisible(false);
      el.launchSplash?.classList.remove("hidden", "fade-out");
      el.setupWizard?.classList.add("hidden");
      setTimeout(() => {
        el.onboardingStatusPill?.classList.remove("hidden");
        el.onboardingWelcome?.classList.remove("hidden");
      }, 950);
    }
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
      el.onboardingStatusPill?.classList.remove("hidden");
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

  el.btnSaveSettings.onclick = () => {
    postToHost("SAVE_SETTINGS", {
      apiUrl: el.settingApiUrl.value.trim(),
      openRouterKey: el.settingOpenRouterKey.value.trim(),
      deepgramKey: el.settingDeepgramKey.value.trim(),
      aiModel: selectedModel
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
    el.dotSystemAudio.classList.toggle("off", !active);
    el.btnToggleScreen.classList.toggle("muted", !active);
    el.btnToggleMic.classList.toggle("muted", !active);
    el.btnToggleSystemAudio.classList.toggle("muted", !active);
    if (!active && el.sttStatusBadge) {
      el.sttStatusBadge.classList.add("hidden");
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
          if (data.settings.aiModel) setSelectedModel(data.settings.aiModel);
        }
        if (data.remote) {
          el.remoteUrl.textContent = data.remote.url || "";
          if (data.remote.qrDataUrl) el.remoteQrImg.src = data.remote.qrDataUrl;
        }
        if (Array.isArray(data.tiers) && data.tiers.length > 0) availableTiers = data.tiers;
        applyWalletUi(data.wallet);
        applyOnboardingUi(data.onboarding);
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
      case "TRANSCRIPT_PARTIAL":
        state.partialTranscript = data.text || "";
        renderTranscript();
        break;
      case "TRANSCRIPT_CHUNK":
        state.partialTranscript = "";
        state.transcriptChunks = [...state.transcriptChunks.slice(-4), data.text];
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
        setAiResponseStatus("loading", "Fetching AI...");
        break;
      case "NEW_ANSWER":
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
