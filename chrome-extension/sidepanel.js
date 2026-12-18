(() => {
  const DEFAULT_API_BASE = "http://127.0.0.1:5000";
  const INACTIVITY_TIMEOUT_MS = 2 * 60 * 1000;
  const FETCH_TIMEOUT_MS = 30000;

  let apiBase = DEFAULT_API_BASE;
  let accessToken = "";
  let refreshToken = "";
  let clientInstanceId = "";
  let creditsBalance = null;
  let activeCvContext = "";
  let walletSocket = null;

  const el = {
    reel: document.getElementById("reel"),
    emptyState: document.getElementById("empty-state"),
    transcriptBar: document.getElementById("transcript-bar"),
    transcriptText: document.getElementById("transcript-text"),
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input"),
    modelSelect: document.getElementById("model-select"),
    btnListen: document.getElementById("btn-listen"),
    listenLabel: document.getElementById("listen-label"),
    btnAnswer: document.getElementById("btn-answer"),
    btnAuto: document.getElementById("btn-auto"),
    btnDetail: document.getElementById("btn-detail"),
    btnCopy: document.getElementById("btn-copy"),
    btnClear: document.getElementById("btn-clear"),
    btnExtAuth: document.getElementById("btn-ext-auth"),
    authGate: document.getElementById("auth-gate"),
    btnCloseAuth: document.getElementById("btn-close-auth"),
    extKeyInput: document.getElementById("ext-key-input"),
    extApiInput: document.getElementById("ext-api-input"),
    btnExtActivate: document.getElementById("btn-ext-activate"),
    btnExtSignout: document.getElementById("btn-ext-signout"),
    extAuthStatus: document.getElementById("ext-auth-status")
  };

  let model = "openai/gpt-4o-mini";
  let autoAnswerEnabled = true;
  let lastSnapshot = null;
  let lastTurn = null;
  let abortCtrl = null;

  // Live STT state (Browser SpeechRecognition — zero client API keys)
  let isListening = false;
  let needsFreshPickerClick = false;
  let mediaStream = null;
  let audioCtx = null;
  let processor = null;
  let dgSocket = null;
  let speechRec = null;
  let keepAliveTimer = null;
  let inactivityTimer = null;
  let autoAnswerTimer = null;
  let lastActivityMs = 0;
  let finalTranscript = "";
  let partialTranscript = "";
  let lastAutoQuestion = "";

  function setModel(next) {
    model = next || "openai/gpt-4o-mini";
    if (el.modelSelect) el.modelSelect.value = model;
    chrome.storage.local.set({ aiModel: model }).catch(() => {});
  }

  if (el.modelSelect) {
    el.modelSelect.addEventListener("change", () => setModel(el.modelSelect.value));
  }

  function updateCreditsBadge(bal) {
    if (typeof bal === "number" && Number.isFinite(bal)) {
      creditsBalance = bal;
      if (el.btnExtAuth) el.btnExtAuth.textContent = `${Math.round(bal).toLocaleString()} cr`;
    } else if (el.btnExtAuth) {
      el.btnExtAuth.textContent = accessToken ? "Account" : "Key";
    }
  }

  function showAuthStatus(msg, isError = false) {
    if (!el.extAuthStatus) return;
    el.extAuthStatus.textContent = msg;
    el.extAuthStatus.classList.toggle("err", isError);
    el.extAuthStatus.classList.remove("hidden");
  }

  function toggleAuthGate(show) {
    if (!el.authGate) return;
    el.authGate.classList.toggle("hidden", !show);
    if (el.btnCloseAuth) el.btnCloseAuth.classList.toggle("hidden", !accessToken);
    if (el.btnExtSignout) el.btnExtSignout.classList.toggle("hidden", !accessToken);
  }

  function connectWalletSocket() {
    if (walletSocket) {
      try { walletSocket.close(); } catch {}
      walletSocket = null;
    }
    if (!accessToken || !apiBase) return;
    try {
      const wsBase = apiBase.replace(/^http/i, "ws").replace(/\/+$/, "");
      walletSocket = new WebSocket(`${wsBase}/ws/wallet?token=${encodeURIComponent(accessToken)}`);
      walletSocket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (typeof msg.balance === "number") updateCreditsBadge(msg.balance);
        } catch {}
      };
    } catch {}
  }

  async function refreshAccessTokenIfNeeded() {
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${apiBase}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken })
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (!data.accessToken) return false;
      accessToken = data.accessToken;
      if (data.refreshToken) refreshToken = data.refreshToken;
      await chrome.storage.local.set({ accessToken, refreshToken });
      if (typeof data.balance === "number") updateCreditsBadge(data.balance);
      connectWalletSocket();
      return true;
    } catch {
      return false;
    }
  }

  async function apiFetch(path, options = {}, retryOn401 = true) {
    const headers = { ...(options.headers || {}) };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const res = await fetch(`${apiBase}${path}`, { ...options, headers });
    if (res.status === 401 && retryOn401 && await refreshAccessTokenIfNeeded()) {
      return apiFetch(path, options, false);
    }
    return res;
  }

  async function syncCatalogAndCv() {
    try {
      const mRes = await fetch(`${apiBase}/api/models`);
      if (mRes.ok) {
        const { models } = await mRes.json();
        if (Array.isArray(models) && models.length > 0 && el.modelSelect) {
          el.modelSelect.innerHTML = "";
          for (const m of models) {
            const opt = document.createElement("option");
            opt.value = m.id;
            opt.textContent = m.name;
            el.modelSelect.appendChild(opt);
          }
          el.modelSelect.value = models.some((m) => m.id === model) ? model : models[0].id;
          model = el.modelSelect.value;
        }
      }
    } catch {}

    if (!accessToken) return;
    try {
      const cvRes = await apiFetch("/api/cv-foundry/active");
      if (cvRes.ok) {
        const { cv } = await cvRes.json();
        if (cv?.structuredJson) {
          activeCvContext = `Candidate CV (${cv.title}):\n${String(cv.structuredJson).slice(0, 1800)}`;
        }
      }
    } catch {}
  }

  async function activateWithKey() {
    const key = (el.extKeyInput?.value || "").trim();
    const base = (el.extApiInput?.value || DEFAULT_API_BASE).trim().replace(/\/+$/, "");
    if (!key) {
      showAuthStatus("Please paste your signed Etelly License Key.", true);
      return;
    }
    apiBase = base || DEFAULT_API_BASE;
    el.btnExtActivate.disabled = true;
    showAuthStatus("Verifying key & syncing wallet…");

    try {
      if (!clientInstanceId) {
        clientInstanceId = `chrome-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
        await chrome.storage.local.set({ clientInstanceId });
      }
      const res = await fetch(`${apiBase}/api/auth/extension/exchange`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ licenseKey: key, clientInstanceId })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showAuthStatus(data.error || `Activation failed (HTTP ${res.status})`, true);
        return;
      }

      accessToken = data.accessToken;
      refreshToken = data.refreshToken || "";
      await chrome.storage.local.set({ apiBase, accessToken, refreshToken, userEmail: data.user?.email || "" });
      updateCreditsBadge(data.balance);
      el.extKeyInput.value = "";
      showAuthStatus(`Connected as ${data.user?.email || "Etelly User"} (${Math.round(data.balance || 0)} credits).`);
      toggleAuthGate(false);
      connectWalletSocket();
      await syncCatalogAndCv();
    } catch (err) {
      showAuthStatus(`Cannot reach server at ${apiBase}: ${err?.message || "network error"}`, true);
    } finally {
      el.btnExtActivate.disabled = false;
    }
  }

  el.btnExtAuth?.addEventListener("click", () => {
    const isHidden = el.authGate?.classList.contains("hidden");
    toggleAuthGate(isHidden);
  });
  el.btnCloseAuth?.addEventListener("click", () => toggleAuthGate(false));
  el.btnExtActivate?.addEventListener("click", activateWithKey);
  el.btnExtSignout?.addEventListener("click", async () => {
    accessToken = "";
    refreshToken = "";
    creditsBalance = null;
    if (walletSocket) { try { walletSocket.close(); } catch {} walletSocket = null; }
    await chrome.storage.local.remove(["accessToken", "refreshToken", "userEmail"]);
    updateCreditsBadge(null);
    showAuthStatus("Signed out. Paste your Etelly License Key to reconnect.");
    toggleAuthGate(true);
  });

  function showStatusLine(text) {
    if (!text) return;
    el.transcriptBar.classList.remove("hidden");
    el.transcriptText.textContent = text;
  }

  function renderTranscript() {
    const fin = finalTranscript.trim();
    const part = partialTranscript.trim();
    if (!fin && !part) {
      el.transcriptBar.classList.add("hidden");
      el.transcriptText.innerHTML = "";
      return;
    }
    el.transcriptBar.classList.remove("hidden");
    el.transcriptText.innerHTML = "";
    if (fin) el.transcriptText.appendChild(document.createTextNode(fin));
    if (part) {
      if (fin) el.transcriptText.appendChild(document.createTextNode(" "));
      const span = document.createElement("span");
      span.className = "transcript-partial";
      span.textContent = part;
      el.transcriptText.appendChild(span);
    }
    el.transcriptBar.scrollTop = el.transcriptBar.scrollHeight;
  }

  function clearTranscript() {
    finalTranscript = "";
    partialTranscript = "";
    lastAutoQuestion = "";
    renderTranscript();
  }

  function scheduleAutoAnswer() {
    if (!autoAnswerEnabled || !isListening) return;
    if (autoAnswerTimer) clearTimeout(autoAnswerTimer);
    autoAnswerTimer = setTimeout(() => {
      const q = finalTranscript.trim();
      const words = q.split(/\s+/).filter(Boolean).length;
      if (words >= 3 && q.toLowerCase() !== lastAutoQuestion.toLowerCase()) {
        lastAutoQuestion = q;
        generateAnswer(q, lastSnapshot, false);
      }
    }, 750);
  }

  function downsampleToInt16(float32Array, inputRate, targetRate) {
    if (inputRate === targetRate) {
      const out = new Int16Array(float32Array.length);
      for (let i = 0; i < float32Array.length; i++) {
        const s = Math.max(-1, Math.min(1, float32Array[i]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      return out;
    }
    const ratio = inputRate / targetRate;
    const newLen = Math.round(float32Array.length / ratio);
    const out = new Int16Array(newLen);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < out.length) {
      const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
      let sum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer && i < float32Array.length; i++) {
        sum += float32Array[i];
        count++;
      }
      const sample = count > 0 ? sum / count : 0;
      const clamped = Math.max(-1, Math.min(1, sample));
      out[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      offsetResult++;
      offsetBuffer = nextOffsetBuffer;
    }
    return out;
  }

  function stopListening(reasonText) {
    isListening = false;
    needsFreshPickerClick = false;
    if (autoAnswerTimer) { clearTimeout(autoAnswerTimer); autoAnswerTimer = null; }
    if (keepAliveTimer) { clearInterval(keepAliveTimer); keepAliveTimer = null; }
    if (inactivityTimer) { clearInterval(inactivityTimer); inactivityTimer = null; }

    if (speechRec) {
      try {
        speechRec.onend = null;
        speechRec.onerror = null;
        speechRec.stop();
      } catch {
        // Ignore stop errors.
      }
      speechRec = null;
    }

    if (dgSocket) {
      try {
        dgSocket.onclose = null;
        dgSocket.onerror = null;
        if (dgSocket.readyState === WebSocket.OPEN) {
          dgSocket.send(JSON.stringify({ type: "CloseStream" }));
        }
        dgSocket.close();
      } catch {
        // Ignore close errors.
      }
      dgSocket = null;
    }

    if (processor) {
      try { processor.disconnect(); } catch {}
      processor = null;
    }
    if (audioCtx) {
      try { audioCtx.close(); } catch {}
      audioCtx = null;
    }
    if (mediaStream) {
      try { mediaStream.getTracks().forEach((t) => t.stop()); } catch {}
      mediaStream = null;
    }

    el.btnListen.classList.remove("live");
    el.listenLabel.textContent = "Listen";
    if (reasonText) showStatusLine(reasonText);
  }

  function openDeepgramSocketWithTimeout(url, apiKey) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(url, ["token", apiKey]);
      ws.binaryType = "arraybuffer";

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { ws.close(); } catch {}
        reject(new Error("Deepgram connection timed out"));
      }, WS_CONNECT_TIMEOUT_MS);

      ws.onopen = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ws);
      };

      ws.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { ws.close(); } catch {}
        reject(new Error("Deepgram WebSocket unreachable"));
      };

      ws.onclose = (ev) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Deepgram closed (${ev.code || "network"})`));
      };
    });
  }

  async function connectDeepgramWithFallback() {
    throw new Error("Using live Chrome Speech recognition (zero client keys)");
  }

  function startBrowserSpeechFallback(notice) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      stopListening("Deepgram unreachable on this network and browser speech is unavailable.");
      return;
    }

    // Release tab capture resources before starting browser speech recognition.
    if (processor) { try { processor.disconnect(); } catch {} processor = null; }
    if (audioCtx) { try { audioCtx.close(); } catch {} audioCtx = null; }
    if (mediaStream) { try { mediaStream.getTracks().forEach((t) => t.stop()); } catch {} mediaStream = null; }

    speechRec = new SpeechRec();
    speechRec.continuous = true;
    speechRec.interimResults = true;
    speechRec.lang = "en-US";

    isListening = true;
    lastActivityMs = Date.now();
    el.btnListen.classList.add("live");
    el.listenLabel.textContent = "Live";
    showStatusLine(notice || "Listening via Chrome Speech (Deepgram DNS blocked on network)…");

    speechRec.onresult = (event) => {
      let interim = "";
      let gotFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const txt = (event.results[i][0]?.transcript || "").trim();
        if (!txt) continue;
        lastActivityMs = Date.now();
        if (event.results[i].isFinal) {
          finalTranscript = finalTranscript ? `${finalTranscript} ${txt}` : txt;
          if (finalTranscript.length > 800) finalTranscript = finalTranscript.slice(-800).trimStart();
          gotFinal = true;
        } else {
          interim = interim ? `${interim} ${txt}` : txt;
        }
      }
      partialTranscript = interim;
      renderTranscript();
      if (gotFinal) scheduleAutoAnswer();
    };

    speechRec.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        stopListening("Microphone permission blocked for Chrome Speech.");
      }
    };

    speechRec.onend = () => {
      if (isListening && speechRec) {
        try { speechRec.start(); } catch {}
      }
    };

    inactivityTimer = setInterval(() => {
      if (!isListening) return;
      if (Date.now() - lastActivityMs >= INACTIVITY_TIMEOUT_MS) {
        stopListening("Auto-stopped after 2 min without speech");
      }
    }, 10000);

    try {
      speechRec.start();
    } catch (err) {
      stopListening(`Speech start failed: ${err?.message || "blocked"}`);
    }
  }

  async function startListeningWithStream(stream, usedTabCapture) {
    mediaStream = stream;
    mediaStream.getAudioTracks().forEach((track) => {
      track.onended = () => {
        if (isListening) stopListening("Tab audio stopped");
      };
    });

    // Connect Deepgram BEFORE wiring audio graph; fall back cleanly to Chrome Speech if ISP DNS blocks Deepgram.
    try {
      dgSocket = await connectDeepgramWithFallback();
    } catch {
      startBrowserSpeechFallback("Deepgram unreachable on this network — switched to live Chrome Speech");
      return;
    }

    audioCtx = new AudioContext();
    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }
    const source = audioCtx.createMediaStreamSource(mediaStream);
    // Keep tab audio audible when captured via chrome.tabCapture (getDisplayMedia remains audible).
    if (usedTabCapture) {
      source.connect(audioCtx.destination);
    }

    processor = audioCtx.createScriptProcessor(2048, 1, 1);
    // Use near-zero gain (-100dB) instead of 0 so Chrome never optimizes away onaudioprocess.
    const keepActiveGain = audioCtx.createGain();
    keepActiveGain.gain.value = 0.00001;
    source.connect(processor);
    processor.connect(keepActiveGain);
    keepActiveGain.connect(audioCtx.destination);

    isListening = true;
    lastActivityMs = Date.now();
    el.btnListen.classList.add("live");
    el.listenLabel.textContent = "Live";
    showStatusLine("Listening to tab audio…");

    keepAliveTimer = setInterval(() => {
      if (dgSocket && dgSocket.readyState === WebSocket.OPEN) {
        dgSocket.send(JSON.stringify({ type: "KeepAlive" }));
      }
    }, 5000);

    inactivityTimer = setInterval(() => {
      if (!isListening) return;
      if (Date.now() - lastActivityMs >= INACTIVITY_TIMEOUT_MS) {
        stopListening("Auto-stopped after 2 min without audio");
      }
    }, 10000);

    dgSocket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const transcript = (data?.channel?.alternatives?.[0]?.transcript || "").trim();
        if (!transcript) return;
        lastActivityMs = Date.now();

        if (data.is_final) {
          partialTranscript = "";
          finalTranscript = finalTranscript ? `${finalTranscript} ${transcript}` : transcript;
          if (finalTranscript.length > 800) finalTranscript = finalTranscript.slice(-800).trimStart();
          renderTranscript();
          scheduleAutoAnswer();
        } else {
          partialTranscript = transcript;
          renderTranscript();
        }
      } catch {
        // Ignore non-transcript frames.
      }
    };

    dgSocket.onerror = () => {
      if (isListening) stopListening("Deepgram connection interrupted");
    };

    dgSocket.onclose = (ev) => {
      if (isListening) {
        const detail = ev.code && ev.code !== 1000 && ev.code !== 1005
          ? `Deepgram closed (${ev.code}${ev.reason ? `: ${ev.reason}` : ""})`
          : "";
        stopListening(detail);
      }
    };

    processor.onaudioprocess = (e) => {
      if (!dgSocket || dgSocket.readyState !== WebSocket.OPEN) return;
      const input = e.inputBuffer.getChannelData(0);

      let sumSq = 0;
      for (let i = 0; i < input.length; i += 8) sumSq += input[i] * input[i];
      const rms = Math.sqrt(sumSq / (input.length / 8));
      if (rms >= 0.01) lastActivityMs = Date.now();

      const pcm16 = downsampleToInt16(input, audioCtx.sampleRate, 16000);
      dgSocket.send(pcm16.buffer);
    };
  }

  async function startListening() {
    if (isListening) {
      stopListening();
      return;
    }

    // If previous tabCapture needed a fresh user gesture for Chrome's tab picker, call getDisplayMedia synchronously first!
    if (needsFreshPickerClick) {
      needsFreshPickerClick = false;
      el.listenLabel.textContent = "Connecting…";
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true
        });
        displayStream.getVideoTracks().forEach((t) => t.stop());
        if (displayStream.getAudioTracks().length === 0) {
          displayStream.getTracks().forEach((t) => t.stop());
          stopListening("No audio track shared — check 'Share tab audio' in the picker.");
          return;
        }
        await startListeningWithStream(displayStream, false);
      } catch (err) {
        stopListening(
          err?.name === "NotAllowedError"
            ? "Tab audio picker cancelled."
            : `Audio error: ${err?.message || "Blocked"}`
        );
      }
      return;
    }

    el.listenLabel.textContent = "Connecting…";
    try {
      const res = await chrome.runtime.sendMessage({ type: "GET_TAB_STREAM_ID" });
      if (res?.ok && res.streamId) {
        try {
          const tabStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              mandatory: {
                chromeMediaSource: "tab",
                chromeMediaSourceId: res.streamId
              }
            },
            video: false
          });
          await startListeningWithStream(tabStream, true);
          return;
        } catch {
          // Fall through to fresh picker prompt.
        }
      }

      // Chrome requires a synchronous user click for getDisplayMedia after async tabCapture fails.
      needsFreshPickerClick = true;
      el.listenLabel.textContent = "Pick Tab";
      showStatusLine("Click 'Pick Tab' to share this tab's audio (or switch to a webpage tab).");
    } catch (err) {
      stopListening(`Audio error: ${err?.message || "Blocked"}`);
    }
  }

  async function getActiveTabSnapshot(tabId) {
    try {
      const res = await chrome.runtime.sendMessage({ type: "EXTRACT_ACTIVE_TAB", tabId });
      if (res?.ok && res.payload) {
        lastSnapshot = res.payload;
        return res.payload;
      }
      if (res?.error) showStatusLine(res.error);
    } catch {
      // Ignore worker sleep error.
    }
    return null;
  }

  function parseAnswerJson(raw) {
    const cleaned = (raw || "").trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/, "").trim();
    try {
      const obj = JSON.parse(cleaned);
      return {
        leadThesis: (obj.leadThesis || "").trim(),
        bullets: Array.isArray(obj.bullets)
          ? obj.bullets.map((b) => (typeof b === "string" ? b : (b.detail || b.label || "")).trim()).filter(Boolean)
          : [],
        closingCue: (obj.closingCue || "").trim()
      };
    } catch {
      const lines = cleaned
        .replace(/[{}[\]"]/g, "")
        .replace(/\b(leadThesis|bullets|label|detail|closingCue)\s*:/gi, "")
        .split(/\n+/)
        .map((l) => l.replace(/^[-•,\s]+/, "").trim())
        .filter(Boolean);
      return {
        leadThesis: lines[0] || "Unable to generate answer.",
        bullets: lines.slice(1, 5),
        closingCue: ""
      };
    }
  }

  function extractStreamPreview(raw) {
    const match = raw.match(/"leadThesis"\s*:\s*"((?:[^"\\]|\\.)*)/);
    if (match && match[1]) {
      return match[1].replace(/\\n/g, " ").replace(/\\"/g, '"');
    }
    const plain = raw.replace(/^```json\s*/i, "").replace(/[{}"[\]]/g, "").trim();
    return plain.length > 12 ? plain.slice(0, 180) : "";
  }

  function appendAnswer(parsed) {
    el.emptyState.classList.add("hidden");
    document.getElementById("streaming-turn")?.remove();

    const card = document.createElement("article");
    card.className = "turn";

    if (parsed.leadThesis) {
      const p = document.createElement("p");
      p.className = "turn-thesis";
      p.textContent = parsed.leadThesis;
      card.appendChild(p);
    }

    if (parsed.bullets.length > 0) {
      const ul = document.createElement("ul");
      ul.className = "turn-bullets";
      parsed.bullets.forEach((b) => {
        const li = document.createElement("li");
        li.textContent = b;
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    if (parsed.closingCue) {
      const cue = document.createElement("p");
      cue.className = "turn-cue";
      cue.textContent = parsed.closingCue;
      card.appendChild(cue);
    }

    el.reel.appendChild(card);
    card.scrollIntoView({ behavior: "smooth", block: "end" });
  }

  async function generateAnswer(question, snapshot, expandedDetail = false) {
    if (!hiddenOpenRouterKey) {
      appendAnswer({ leadThesis: "OpenRouter API key missing in local.config.js.", bullets: [], closingCue: "" });
      return;
    }

    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();
    const fetchTimeout = setTimeout(() => abortCtrl?.abort(), FETCH_TIMEOUT_MS);

    const activeModel = expandedDetail ? "openai/gpt-4o" : model;
    el.btnAnswer.disabled = true;
    el.btnDetail.disabled = true;
    el.emptyState.classList.add("hidden");

    let streamCard = document.getElementById("streaming-turn");
    if (!streamCard) {
      streamCard = document.createElement("article");
      streamCard.id = "streaming-turn";
      streamCard.className = "turn";
      const p = document.createElement("p");
      p.className = "turn-thesis turn-streaming";
      p.textContent = "Thinking…";
      streamCard.appendChild(p);
      el.reel.appendChild(streamCard);
    }
    streamCard.scrollIntoView({ behavior: "auto", block: "end" });

    const contextParts = [];
    if (activeCvContext) contextParts.push(activeCvContext);
    if (snapshot) {
      if (snapshot.title) contextParts.push(`Page: ${snapshot.title}`);
      if (snapshot.selection) contextParts.push(`Selection:\n${snapshot.selection.slice(0, 1200)}`);
      if (snapshot.pageText) contextParts.push(`Content:\n${snapshot.pageText.slice(0, 1400)}`);
      if (snapshot.code) contextParts.push(`Code:\n${snapshot.code.slice(0, 1200)}`);
    }

    const detailRule = expandedDetail
      ? "Give a deeper, thorough answer: 2 sentences in leadThesis, 5 clear bullets, and 1 concise closingCue."
      : "Give a direct, concise answer: 1 crisp sentence in leadThesis, 3 short bullets, and 1 brief closingCue.";

    const systemPrompt =
      "You are EtellyAI, a warm, expressive, real-time spoken assistant.\n" +
      (contextParts.length ? `\nContext:\n${contextParts.join("\n\n")}\n\n` : "\n") +
      "VOICE & EXPRESSIVENESS RULES:\n" +
      "1. Answer the exact question directly with zero filler.\n" +
      "2. HUMANIZATION & ANTHROPOMORPHISM: Sound genuinely human—expressive, warm, and confident with natural first-person ownership ('I', 'I've', 'my') and relatable energy.\n" +
      "3. CONVERSATIONALIZATION: Use natural spoken rhythm, contractions, and varied sentence lengths like a real conversation, not a stiff essay.\n" +
      "4. DE-ROBOTIZATION: Never use robotic AI clichés ('Certainly', 'Great question', 'Furthermore', 'Moreover', 'Delve', 'Leverage', 'Robust', 'Seamless', 'Crucial', 'In conclusion') or repetitive phrasing.\n" +
      "5. Return ONLY valid JSON: {\"leadThesis\":\"...\",\"bullets\":[\"...\"],\"closingCue\":\"...\"}. " +
      "Write each bullet cleanly with NO sub-headings, NO labels, and NO colon prefixes. If asked a coding question, include clean working code and complexity. " +
      detailRule;

    if (!accessToken) {
      document.getElementById("streaming-turn")?.remove();
      toggleAuthGate(true);
      showAuthStatus("Enter your Etelly License Key to unlock answers.", true);
      el.btnAnswer.disabled = false;
      clearTimeout(fetchTimeout);
      return;
    }

    try {
      const res = await apiFetch("/api/assistant/ask", {
        method: "POST",
        signal: abortCtrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: activeModel,
          maxTokens: expandedDetail ? 800 : 420,
          hasScreenshot: false,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: question }
          ]
        })
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        toggleAuthGate(true);
        showAuthStatus("Session expired. Please re-enter your Etelly License Key.", true);
        throw new Error("Authentication required");
      }
      if (res.status === 402) {
        if (typeof data.balance === "number") updateCreditsBadge(data.balance);
        throw new Error(data.error || "Insufficient credits in your unified Etelly wallet.");
      }
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      if (typeof data.balance === "number") updateCreditsBadge(data.balance);
      const parsed = parseAnswerJson(data.content || "");
      lastTurn = { question, parsed };
      clearTranscript();
      appendAnswer(parsed);
      el.btnDetail.disabled = false;
      el.btnCopy.disabled = false;
    } catch (err) {
      if (err.name === "AbortError") return;
      document.getElementById("streaming-turn")?.remove();
      appendAnswer({ leadThesis: `Error: ${err.message || "Request failed"}`, bullets: [], closingCue: "" });
    } finally {
      clearTimeout(fetchTimeout);
      el.btnAnswer.disabled = false;
      if (lastTurn) el.btnDetail.disabled = false;
    }
  }

  async function triggerAnswer(tabId) {
    const typed = el.chatInput.value.trim();
    if (typed) {
      el.chatInput.value = "";
      await generateAnswer(typed, lastSnapshot, false);
      return;
    }

    const spoken = `${finalTranscript} ${partialTranscript}`.trim();
    if (spoken) {
      await generateAnswer(spoken, lastSnapshot, false);
      return;
    }

    const snap = await getActiveTabSnapshot(tabId);
    if (!snap) {
      appendAnswer({ leadThesis: "Click Listen, open a webpage, or type a question.", bullets: [], closingCue: "" });
      return;
    }
    const q = snap.selection
      ? snap.selection
      : snap.code
        ? `Solve or explain the code on "${snap.title}".`
        : `Answer the main prompt on "${snap.title}".`;
    await generateAnswer(q, snap, false);
  }

  async function consumePendingPrompt() {
    const { pendingPrompt } = await chrome.storage.local.get(["pendingPrompt"]);
    if (!pendingPrompt?.question) return;
    await chrome.storage.local.remove(["pendingPrompt"]);
    await generateAnswer(pendingPrompt.question, { title: pendingPrompt.title, selection: pendingPrompt.question }, false);
  }

  el.btnListen.addEventListener("click", startListening);
  el.btnAnswer.addEventListener("click", () => triggerAnswer());
  el.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    triggerAnswer();
  });

  el.btnAuto.addEventListener("click", () => {
    autoAnswerEnabled = !autoAnswerEnabled;
    el.btnAuto.classList.toggle("active", autoAnswerEnabled);
    if (!autoAnswerEnabled && autoAnswerTimer) {
      clearTimeout(autoAnswerTimer);
      autoAnswerTimer = null;
    }
  });

  el.btnDetail.addEventListener("click", () => {
    if (!lastTurn) return;
    const prompt = `Expand in greater depth and detail: ${lastTurn.question}\n(Previous: ${lastTurn.parsed.leadThesis})`;
    generateAnswer(prompt, lastSnapshot, true);
  });

  el.btnCopy.addEventListener("click", () => {
    if (!lastTurn) return;
    const { leadThesis, bullets, closingCue } = lastTurn.parsed;
    const text = [leadThesis, ...bullets.map((b) => `• ${b}`), closingCue].filter(Boolean).join("\n");
    navigator.clipboard.writeText(text);
    el.btnCopy.textContent = "Copied";
    setTimeout(() => (el.btnCopy.textContent = "Copy"), 1100);
  });

  el.btnClear.addEventListener("click", () => {
    clearTranscript();
    el.reel.querySelectorAll(".turn").forEach((n) => n.remove());
    el.emptyState.classList.remove("hidden");
    lastTurn = null;
    el.btnDetail.disabled = true;
    el.btnCopy.disabled = true;
  });

  window.addEventListener("beforeunload", () => stopListening());

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "PENDING_PROMPT_READY") consumePendingPrompt();
    else if (msg?.type === "TRIGGER_TAB_ANSWER") triggerAnswer(msg.tabId);
  });

  (async () => {
    const stored = await chrome.storage.local.get(["aiModel", "apiBase", "accessToken", "refreshToken", "clientInstanceId"]);
    apiBase = (stored.apiBase || DEFAULT_API_BASE).replace(/\/+$/, "");
    if (el.extApiInput) el.extApiInput.value = apiBase;
    accessToken = stored.accessToken || "";
    refreshToken = stored.refreshToken || "";
    clientInstanceId = stored.clientInstanceId || "";
    if (stored.aiModel) {
      setModel(stored.aiModel === "google/gemini-4-neon" ? "gemini-4-neon" : stored.aiModel);
    }

    await syncCatalogAndCv();
    if (accessToken) {
      try {
        const meRes = await apiFetch("/api/auth/me");
        if (meRes.ok) {
          const me = await meRes.json();
          updateCreditsBadge(me.wallet?.balance);
          connectWalletSocket();
          toggleAuthGate(false);
        } else {
          toggleAuthGate(true);
        }
      } catch {
        toggleAuthGate(false);
      }
    } else {
      toggleAuthGate(true);
    }
    await consumePendingPrompt();
  })();
})();
