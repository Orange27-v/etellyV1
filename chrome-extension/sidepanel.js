(() => {
  const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
  const DEEPGRAM_QUERY =
    "model=nova-3&language=en-US&smart_format=true&interim_results=true&endpointing=300&no_delay=true&vad_events=true&encoding=linear16&sample_rate=16000&channels=1";
  const DEEPGRAM_ENDPOINTS = [
    `wss://api.eu.deepgram.com/v1/listen?${DEEPGRAM_QUERY}`,
    `wss://api.deepgram.com/v1/listen?${DEEPGRAM_QUERY}`
  ];
  const INACTIVITY_TIMEOUT_MS = 2 * 60 * 1000;
  const WS_CONNECT_TIMEOUT_MS = 6000;
  const FETCH_TIMEOUT_MS = 25000;

  // Load hidden keys into private closure scope and wipe global immediately.
  let hiddenOpenRouterKey = "";
  let hiddenDeepgramKey = "";
  try {
    if (window.__ETELLY_CFG__) {
      if (window.__ETELLY_CFG__.k) hiddenOpenRouterKey = atob(window.__ETELLY_CFG__.k).trim();
      if (window.__ETELLY_CFG__.d) hiddenDeepgramKey = atob(window.__ETELLY_CFG__.d).trim();
    }
  } catch {
    hiddenOpenRouterKey = "";
    hiddenDeepgramKey = "";
  }
  try {
    delete window.__ETELLY_CFG__;
  } catch {
    window.__ETELLY_CFG__ = undefined;
  }

  const el = {
    reel: document.getElementById("reel"),
    emptyState: document.getElementById("empty-state"),
    transcriptBar: document.getElementById("transcript-bar"),
    transcriptText: document.getElementById("transcript-text"),
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input"),
    btnListen: document.getElementById("btn-listen"),
    listenLabel: document.getElementById("listen-label"),
    btnAnswer: document.getElementById("btn-answer"),
    btnAuto: document.getElementById("btn-auto"),
    btnDetail: document.getElementById("btn-detail"),
    btnCopy: document.getElementById("btn-copy"),
    btnClear: document.getElementById("btn-clear")
  };

  let model = "openai/gpt-4o-mini";
  let autoAnswerEnabled = true;
  let lastSnapshot = null;
  let lastTurn = null;
  let abortCtrl = null;

  // Live STT state (Deepgram primary + Browser SpeechRecognition fallback)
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
    document.querySelectorAll("#model-pills .pill").forEach((btn) => {
      btn.classList.toggle("selected", btn.dataset.model === model);
    });
    chrome.storage.local.set({ aiModel: model }).catch(() => {});
  }

  document.querySelectorAll("#model-pills .pill").forEach((btn) => {
    btn.addEventListener("click", () => setModel(btn.dataset.model));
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
    if (!hiddenDeepgramKey) throw new Error("Deepgram key missing");
    let lastErr = null;
    for (const url of DEEPGRAM_ENDPOINTS) {
      try {
        return await openDeepgramSocketWithTimeout(url, hiddenDeepgramKey);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("Deepgram unreachable");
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

    try {
      const reqBody = {
        model: activeModel,
        stream: true,
        temperature: 0.25,
        max_tokens: expandedDetail ? 700 : 360,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: question }
        ]
      };
      if (activeModel.startsWith("openai/")) {
        reqBody.response_format = { type: "json_object" };
      }

      const res = await fetch(OPENROUTER_URL, {
        method: "POST",
        signal: abortCtrl.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${hiddenOpenRouterKey}`,
          "HTTP-Referer": "https://etelly.ai",
          "X-Title": "EtellyAI"
        },
        body: JSON.stringify(reqBody)
      });

      if (!res.ok) {
        let errDetail = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.error?.message) errDetail = `${errDetail}: ${errJson.error.message}`;
        } catch {
          // Keep status code.
        }
        throw new Error(errDetail);
      }

      const reader = res.body?.getReader();
      if (!reader) {
        const json = await res.json();
        const raw = json?.choices?.[0]?.message?.content || "";
        const parsed = parseAnswerJson(raw);
        lastTurn = { question, parsed };
        clearTranscript();
        appendAnswer(parsed);
        el.btnDetail.disabled = false;
        el.btnCopy.disabled = false;
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const data = trimmed.slice(5).trim();
          if (data === "[DONE]") continue;
          try {
            const chunk = JSON.parse(data);
            const delta = chunk.choices?.[0]?.delta?.content;
            if (delta) {
              fullContent += delta;
              const preview = extractStreamPreview(fullContent);
              if (preview && streamCard.firstChild) {
                streamCard.firstChild.classList.remove("turn-streaming");
                streamCard.firstChild.textContent = preview;
                streamCard.scrollIntoView({ behavior: "auto", block: "end" });
              }
            }
          } catch {
            // Ignore partial SSE chunk.
          }
        }
      }

      const parsed = parseAnswerJson(fullContent);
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
    const stored = await chrome.storage.local.get(["aiModel"]);
    if (stored.aiModel) {
      const migrated = stored.aiModel === "google/gemini-4-neon" ? "google/gemini-2.5-flash" : stored.aiModel;
      setModel(migrated);
    }
    await consumePendingPrompt();
  })();
})();
