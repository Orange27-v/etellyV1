"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneOff,
  Play,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Video,
  VideoOff,
  Volume2,
  Wallet,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SUPPORTED_CV_ACCEPT, parseCvFile } from "@/lib/cv-file-parser";
import {
  downloadReportDocx,
  downloadReportPdf,
  downloadReportTxt,
  type ExportableReport,
} from "@/lib/report-exporter";

type UploadedDoc = {
  id: string;
  name: string;
  format: string;
  text: string;
};

export type MeraSimTurn = { role: "assistant" | "user"; content: string };

export type MeraFeedbackItem = {
  question?: string;
  whatYouSaid?: string;
  strongerAnswer?: string;
};

export type MeraSimReport = {
  overallScore: number;
  communication: number;
  technicalDepth: number;
  confidence: number;
  summary: string;
  feedback?: MeraFeedbackItem[];
};

export type MeraCvOption = {
  id: string;
  title: string;
  atsScore?: number | null;
};

type OrbState = "idle" | "speaking" | "listening" | "thinking";

interface MeraInterviewStudioProps {
  balance: number;
  cvs: MeraCvOption[];
  selectedCvId: string;
  onSelectCvId: (id: string) => void;
  targetJd: string;
  onChangeTargetJd: (jd: string) => void;
  apiCall: (path: string, init?: RequestInit) => Promise<Response>;
  onBalanceUpdate: (newBalance: number) => void;
  onSessionComplete: () => Promise<void>;
}

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function MeraInterviewStudio({
  balance,
  cvs,
  selectedCvId,
  onSelectCvId,
  targetJd,
  onChangeTargetJd,
  apiCall,
  onBalanceUpdate,
  onSessionComplete,
}: MeraInterviewStudioProps) {
  const [purpose, setPurpose] = useState<"job" | "education">("job");
  const [topicOrRole, setTopicOrRole] = useState("");
  const [mode, setMode] = useState<string>("mixed");
  const [difficulty, setDifficulty] = useState<"junior" | "mid" | "senior">("mid");

  // Uploaded documents (Job: CV + JD; Education: Notes + Past Questions)
  const [uploadedCvDoc, setUploadedCvDoc] = useState<UploadedDoc | null>(null);
  const [uploadedJdDoc, setUploadedJdDoc] = useState<UploadedDoc | null>(null);
  const [studyDocs, setStudyDocs] = useState<UploadedDoc[]>([]);
  const [studyNotesText, setStudyNotesText] = useState("");
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [showValidation, setShowValidation] = useState(false);

  const cvUploadRef = useRef<HTMLInputElement | null>(null);
  const jdUploadRef = useRef<HTMLInputElement | null>(null);
  const studyUploadRef = useRef<HTMLInputElement | null>(null);

  // Active full-screen session state
  const [simId, setSimId] = useState<string | null>(null);
  const [isPoppedOut, setIsPoppedOut] = useState(false);
  const [orbState, setOrbState] = useState<OrbState>("idle");
  const [turns, setTurns] = useState<MeraSimTurn[]>([]);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [micMuted, setMicMuted] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [showTranscriptDrawer, setShowTranscriptDrawer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<MeraSimReport | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [sessionSpent, setSessionSpent] = useState(0);
  const [deductionFlash, setDeductionFlash] = useState<string | null>(null);
  const prevBalanceRef = useRef<number>(balance);

  useEffect(() => {
    prevBalanceRef.current = balance;
  }, [balance]);

  const triggerDeductionFlash = useCallback((amount: number) => {
    if (amount <= 0) return;
    setSessionSpent((prev) => prev + amount);
    setDeductionFlash(`-${Math.round(amount)} cr`);
    setTimeout(() => {
      if (isMountedRef.current) setDeductionFlash(null);
    }, 2600);
  }, []);

  // Refs for clean async lifecycle & zero leaks
  const simIdRef = useRef<string | null>(null);
  const turnsRef = useRef<MeraSimTurn[]>([]);
  const startMsRef = useRef<number>(0);
  const tickRef = useRef<number>(0);
  const micMutedRef = useRef<boolean>(false);
  const orbStateRef = useRef<OrbState>("idle");
  const finalBufferRef = useRef<string>("");
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recognitionRef = useRef<any>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    simIdRef.current = simId;
  }, [simId]);

  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    orbStateRef.current = orbState;
  }, [orbState]);

  const stopTtsPlayback = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.src = "";
      } catch {}
      audioElRef.current = null;
    }
  }, []);

  const stopStt = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
  }, []);

  const stopMediaAndAnalyser = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {}
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setAudioLevel(0);
    setCamActive(false);
  }, []);

  // Cleanup everything on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopTtsPlayback();
      stopStt();
      stopMediaAndAnalyser();
    };
  }, [stopTtsPlayback, stopStt, stopMediaAndAnalyser]);

  // Attach webcam stream when toggled on
  useEffect(() => {
    if (camActive && videoRef.current && camStreamRef.current) {
      videoRef.current.srcObject = camStreamRef.current;
    }
  }, [camActive, isPoppedOut]);

  // Initialize Web Audio Analyser for real-time orb reactivity
  const startMicAnalyser = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const loop = () => {
        if (!isMountedRef.current) return;
        if (orbStateRef.current === "listening" && !micMutedRef.current && analyserRef.current) {
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
          const avg = sum / dataArray.length / 255;
          setAudioLevel(Math.min(1, avg * 2.4));
        } else if (orbStateRef.current === "speaking") {
          // Smooth organic vocal pulse while Mera speaks
          const t = performance.now() / 160;
          setAudioLevel(0.32 + Math.abs(Math.sin(t)) * 0.36 + Math.abs(Math.cos(t * 1.7)) * 0.14);
        } else if (orbStateRef.current === "thinking") {
          const t = performance.now() / 650;
          setAudioLevel(0.14 + Math.abs(Math.sin(t)) * 0.12);
        } else {
          setAudioLevel(0);
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      // Mic permission declined — user can still use text input in transcript drawer
    }
  }, []);

  // Forward declarations via refs to avoid circular useCallback deps
  const sendAnswerRef = useRef<(text: string) => Promise<void>>(async () => {});
  const endInterviewRef = useRef<(overrideTurns?: MeraSimTurn[]) => Promise<void>>(async () => {});

  // Continuous Web Speech API STT with 1.6s silence auto-endpointing
  const beginListening = useCallback(() => {
    if (!simIdRef.current || micMutedRef.current) {
      setOrbState("listening");
      return;
    }
    stopStt();
    setOrbState("listening");
    finalBufferRef.current = "";
    setLiveTranscript("");

    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    const rec = new SR();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event: any) => {
      let interim = "";
      let finalChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalChunk += res[0].transcript + " ";
        } else {
          interim += res[0].transcript;
        }
      }
      if (finalChunk) {
        finalBufferRef.current = (finalBufferRef.current + " " + finalChunk).trim();
      }
      const combined = `${finalBufferRef.current} ${interim}`.trim();
      setLiveTranscript(combined);

      // Reset 1.6s silence endpointing timer whenever user speaks
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (combined.length >= 2) {
        silenceTimerRef.current = setTimeout(() => {
          const toSend = (finalBufferRef.current || combined).trim();
          if (toSend && simIdRef.current && orbStateRef.current === "listening") {
            stopStt();
            finalBufferRef.current = "";
            setLiveTranscript("");
            sendAnswerRef.current(toSend);
          }
        }, 1600);
      }
    };

    rec.onerror = (e: any) => {
      if (e?.error === "not-allowed") {
        setError("Microphone access was blocked. Allow mic permission or use the transcript box to type.");
      }
    };

    rec.onend = () => {
      // Auto-restart recognition if still actively listening and unmuted
      if (
        isMountedRef.current &&
        simIdRef.current &&
        orbStateRef.current === "listening" &&
        !micMutedRef.current
      ) {
        try {
          rec.start();
        } catch {}
      }
    };

    try {
      rec.start();
      recognitionRef.current = rec;
    } catch {}
  }, [stopStt]);

  // Speak Mera's reply via Deepgram Aura MP3 (preferred) or female browser SpeechSynthesis fallback
  const speakAsMera = useCallback(
    (text: string, audioBase64?: string | null) => {
      stopStt();
      stopTtsPlayback();
      setOrbState("speaking");

      const onFinishedSpeaking = () => {
        if (!isMountedRef.current || !simIdRef.current) return;
        beginListening();
      };

      if (audioBase64) {
        const audio = new Audio(`data:audio/mp3;base64,${audioBase64}`);
        audioElRef.current = audio;
        audio.onended = onFinishedSpeaking;
        audio.onerror = onFinishedSpeaking;
        audio.play().catch(() => {
          // Fallback to browser TTS if autoplay blocked
          if ("speechSynthesis" in window) {
            const utt = new SpeechSynthesisUtterance(text);
            const voices = window.speechSynthesis.getVoices();
            const female = voices.find((v) =>
              /female|samantha|zira|victoria|karen|aria|jenny|google us english/i.test(v.name)
            );
            if (female) utt.voice = female;
            utt.rate = 1.02;
            utt.onend = onFinishedSpeaking;
            utt.onerror = onFinishedSpeaking;
            window.speechSynthesis.speak(utt);
          } else {
            onFinishedSpeaking();
          }
        });
        return;
      }

      if ("speechSynthesis" in window) {
        const utt = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const female = voices.find((v) =>
          /female|samantha|zira|victoria|karen|aria|jenny|google us english/i.test(v.name)
        );
        if (female) utt.voice = female;
        utt.rate = 1.02;
        utt.onend = onFinishedSpeaking;
        utt.onerror = onFinishedSpeaking;
        window.speechSynthesis.speak(utt);
      } else {
        setTimeout(onFinishedSpeaking, 1200);
      }
    },
    [beginListening, stopStt, stopTtsPlayback]
  );

  // Send candidate's spoken/typed answer to Mera
  const sendAnswer = useCallback(
    async (answerText: string) => {
      const currentSimId = simIdRef.current;
      const trimmed = answerText.trim();
      if (!currentSimId || !trimmed) return;

      stopStt();
      stopTtsPlayback();
      const nextTurns: MeraSimTurn[] = [...turnsRef.current, { role: "user", content: trimmed }];
      setTurns(nextTurns);
      turnsRef.current = nextTurns;
      setManualInput("");
      setLiveTranscript("");
      setOrbState("thinking");
      setError("");

      const currentTick = Math.max(1, Math.floor((Date.now() - startMsRef.current) / 30000) + 1);
      const payload = JSON.stringify({
        userAnswer: trimmed,
        history: nextTurns,
        billTickNumber: currentTick,
        includeAudio: true,
      });

      const executeTurn = () =>
        apiCall(`/api/simulation/${currentSimId}/turn`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        });

      try {
        let res = await executeTurn();
        // Automatic single retry on transient 5xx before falling back
        if (res.status >= 500) {
          await new Promise((r) => setTimeout(r, 750));
          res = await executeTurn();
        }
        const data = await res.json().catch(() => ({}));
        if (res.status === 402) {
          setError("Credits exhausted — generating your scorecard now.");
          await endInterviewRef.current(nextTurns);
          return;
        }
        if (!res.ok) throw new Error(data.error || "Temporary connection hiccup.");
        if (typeof data.balance === "number") {
          const delta = Math.round(prevBalanceRef.current - data.balance);
          if (delta > 0) {
            triggerDeductionFlash(delta);
            tickRef.current = Math.max(tickRef.current, currentTick);
          }
          onBalanceUpdate(data.balance);
        }

        const updated: MeraSimTurn[] = [...nextTurns, { role: "assistant", content: data.reply }];
        setTurns(updated);
        turnsRef.current = updated;
        speakAsMera(data.reply, data.audioBase64);
      } catch {
        // Graceful voice recovery so the interview never stalls
        const recovery = "I caught a brief connection hiccup—could you share a bit more detail on your last point?";
        const updated: MeraSimTurn[] = [...nextTurns, { role: "assistant", content: recovery }];
        setTurns(updated);
        turnsRef.current = updated;
        speakAsMera(recovery, null);
      }
    },
    [apiCall, beginListening, onBalanceUpdate, speakAsMera, stopStt, stopTtsPlayback, triggerDeductionFlash]
  );

  useEffect(() => {
    sendAnswerRef.current = sendAnswer;
  }, [sendAnswer]);

  // End interview, shrink back to dashboard, generate scorecard
  const endInterview = useCallback(
    async (overrideTurns?: MeraSimTurn[]) => {
      const currentSimId = simIdRef.current;
      stopTtsPlayback();
      stopStt();
      stopMediaAndAnalyser();
      setIsPoppedOut(false);
      setOrbState("idle");

      if (!currentSimId) return;
      setEnding(true);
      try {
        const durationSec = Math.max(1, Math.round((Date.now() - startMsRef.current) / 1000));
        const res = await apiCall(`/api/simulation/${currentSimId}/end`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: overrideTurns || turnsRef.current,
            durationSec,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.report) {
          setReport(data.report);
        }
        setSimId(null);
        simIdRef.current = null;
        await onSessionComplete();
      } finally {
        setEnding(false);
      }
    },
    [apiCall, onSessionComplete, stopMediaAndAnalyser, stopStt, stopTtsPlayback]
  );

  useEffect(() => {
    endInterviewRef.current = endInterview;
  }, [endInterview]);

  // Live 1s timer + 30s heartbeat credit deduction (75 cr per 30s block = 150 cr/min)
  useEffect(() => {
    if (!simId || !isPoppedOut) return;
    const interval = setInterval(async () => {
      const secs = Math.max(0, Math.floor((Date.now() - startMsRef.current) / 1000));
      setElapsedSec(secs);

      // Tick 1 covers 0–29s, Tick 2 covers 30–59s, Tick 3 covers 60–89s, etc.
      const expectedTick = Math.floor(secs / 30) + 1;
      if (expectedTick > tickRef.current && simIdRef.current) {
        const prevTick = tickRef.current;
        tickRef.current = expectedTick;
        try {
          const res = await apiCall(`/api/simulation/${simIdRef.current}/heartbeat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tickNumber: expectedTick }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.status === 402) {
            setError("Credits exhausted — wrapping up and generating your report.");
            await endInterviewRef.current();
            return;
          }
          if (!res.ok) {
            tickRef.current = prevTick;
            return;
          }
          if (typeof data.balance === "number") {
            const deducted =
              typeof data.creditsDeducted === "number"
                ? data.creditsDeducted
                : Math.max(0, Math.round(prevBalanceRef.current - data.balance));
            if (deducted > 0) triggerDeductionFlash(deducted);
            onBalanceUpdate(data.balance);
          }
        } catch {
          tickRef.current = prevTick;
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [simId, isPoppedOut, apiCall, onBalanceUpdate, triggerDeductionFlash]);

  // Handle uploading CV, Job Description, or Study Notes / Past Questions
  async function handleDocUpload(
    files: FileList | null,
    slot: "cv" | "jd" | "study"
  ) {
    if (!files || files.length === 0) return;
    setUploadingSlot(slot);
    setError("");
    try {
      const list = Array.from(files);
      for (const file of list) {
        const parsed = await parseCvFile(file);
        const doc: UploadedDoc = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: parsed.fileName,
          format: parsed.format,
          text: parsed.text,
        };
        if (slot === "cv") {
          setUploadedCvDoc(doc);
          break;
        } else if (slot === "jd") {
          setUploadedJdDoc(doc);
          break;
        } else {
          setStudyDocs((prev) => [...prev, doc]);
        }
      }
    } catch (err: any) {
      setError(err.message || "Could not read that file. Try PDF, DOCX, TXT, MD, or RTF.");
    } finally {
      setUploadingSlot(null);
    }
  }

  function handleSwitchPurpose(next: "job" | "education") {
    setPurpose(next);
    setMode(next === "education" ? "oral_exam" : "mixed");
    setShowValidation(false);
    setError("");
  }

  function handleResetSetup() {
    setTopicOrRole("");
    setUploadedCvDoc(null);
    setUploadedJdDoc(null);
    setStudyDocs([]);
    setStudyNotesText("");
    onChangeTargetJd("");
    setShowValidation(false);
    setError("");
  }

  // Validate all required fields (excluding optional ones) before starting
  const hasTopicOrRole = topicOrRole.trim().length > 0;
  const hasCv = Boolean(uploadedCvDoc || selectedCvId);
  const hasJd = Boolean(uploadedJdDoc || targetJd.trim().length > 0);
  const hasStudyMaterial = Boolean(studyDocs.length > 0 || studyNotesText.trim().length > 0);
  const hasEnoughCredits = balance >= 150;

  const missingRequirements: string[] = [];
  if (!hasTopicOrRole) {
    missingRequirements.push(purpose === "job" ? "Target Role" : "Course or Subject");
  }
  if (purpose === "job") {
    if (!hasCv) missingRequirements.push("Your CV (upload a file or select a saved CV)");
    if (!hasJd) missingRequirements.push("Job Description (upload a file or paste text)");
  } else {
    if (!hasStudyMaterial) missingRequirements.push("Notes or Past Questions (upload a file or paste text)");
  }
  if (!hasEnoughCredits) {
    missingRequirements.push("At least 150 credits in your wallet");
  }

  // Launch full-screen pop-out studio with Mera
  async function handleStartWithMera() {
    setShowValidation(true);
    if (missingRequirements.length > 0) {
      setError(`Please complete all required fields before starting: ${missingRequirements.join(" · ")}.`);
      return;
    }
    setError("");
    setReport(null);
    setBusy(true);
    try {
      const materialChunks: string[] = [];
      if (purpose === "job") {
        if (uploadedCvDoc) {
          materialChunks.push(`Uploaded CV (${uploadedCvDoc.name}):\n${uploadedCvDoc.text}`);
        }
        if (uploadedJdDoc) {
          materialChunks.push(`Uploaded Job Description (${uploadedJdDoc.name}):\n${uploadedJdDoc.text}`);
        }
      } else {
        for (const doc of studyDocs) {
          materialChunks.push(`Study File (${doc.name}):\n${doc.text}`);
        }
        if (studyNotesText.trim()) {
          materialChunks.push(`Pasted Notes / Past Questions:\n${studyNotesText.trim()}`);
        }
      }

      const combinedJd =
        purpose === "job"
          ? [targetJd.trim(), uploadedJdDoc?.text || ""].filter(Boolean).join("\n\n")
          : studyNotesText.trim();

      const res = await apiCall("/api/simulation/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose,
          topicOrRole: topicOrRole.trim() || null,
          cvId: purpose === "job" && selectedCvId ? selectedCvId : null,
          targetJdText: combinedJd || null,
          materialContextText: materialChunks.length > 0 ? materialChunks.join("\n\n---\n\n") : null,
          mode,
          difficulty,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not start interview with Mera.");

      setSessionSpent(0);
      setDeductionFlash(null);
      if (typeof data.balance === "number") {
        const deducted =
          typeof data.creditsDeducted === "number"
            ? data.creditsDeducted
            : Math.max(0, Math.round(prevBalanceRef.current - data.balance));
        if (deducted > 0) triggerDeductionFlash(deducted);
        onBalanceUpdate(data.balance);
      }

      setSimId(data.simulationId);
      simIdRef.current = data.simulationId;
      startMsRef.current = Date.now();
      tickRef.current = typeof data.billedTick === "number" ? data.billedTick : 0;
      setElapsedSec(0);
      setMicMuted(false);
      micMutedRef.current = false;
      setShowTranscriptDrawer(false);

      const initialTurns: MeraSimTurn[] = [{ role: "assistant", content: data.openingQuestion }];
      setTurns(initialTurns);
      turnsRef.current = initialTurns;

      setIsPoppedOut(true);
      await startMicAnalyser();
      speakAsMera(data.openingQuestion, data.openingAudioBase64);
    } catch (err: any) {
      setError(err.message || "Failed to start interview.");
    } finally {
      setBusy(false);
    }
  }

  // Toggle mic mute/unmute (also supports barge-in when Mera is speaking!)
  function handleToggleMic() {
    if (orbState === "speaking") {
      // Barge-in: interrupt Mera immediately and start listening
      stopTtsPlayback();
      setMicMuted(false);
      micMutedRef.current = false;
      beginListening();
      return;
    }
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    micMutedRef.current = nextMuted;
    if (nextMuted) {
      stopStt();
    } else {
      beginListening();
    }
  }

  async function handleToggleCamera() {
    if (camActive) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      setCamActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      camStreamRef.current = stream;
      setCamActive(true);
    } catch {
      setError("Camera permission denied.");
    }
  }

  const latestMeraPrompt = [...turns].reverse().find((t) => t.role === "assistant")?.content || "";

  // Gentle, understated voice-reactive motion
  const orbScale = 1 + audioLevel * 0.12;
  const ringScale = 1.12 + audioLevel * 0.22;

  return (
    <>
      {/* 1. IDLE / SETUP VIEW INSIDE DASHBOARD (EDUVA 2-COLUMN CLEAN ARCHITECTURE) */}
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Hidden file inputs */}
        <input
          ref={cvUploadRef}
          type="file"
          accept={SUPPORTED_CV_ACCEPT}
          className="hidden"
          onChange={(e) => {
            handleDocUpload(e.target.files, "cv");
            e.target.value = "";
          }}
        />
        <input
          ref={jdUploadRef}
          type="file"
          accept={SUPPORTED_CV_ACCEPT}
          className="hidden"
          onChange={(e) => {
            handleDocUpload(e.target.files, "jd");
            e.target.value = "";
          }}
        />
        <input
          ref={studyUploadRef}
          type="file"
          accept={SUPPORTED_CV_ACCEPT}
          multiple
          className="hidden"
          onChange={(e) => {
            handleDocUpload(e.target.files, "study");
            e.target.value = "";
          }}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: PURPOSE + SESSION SETUP (7 COLS) */}
          <div className="lg:col-span-7 space-y-5">
            {/* PURPOSE SELECTOR CARD */}
            <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
              <CardHeader className="pb-3">
                <CardTitle className="text-[15px] font-bold text-[#2A1650]">
                  What are you practicing for?
                </CardTitle>
                <CardDescription className="text-xs text-[#7B718F]">
                  Choose Job Interview or Education so Mera adapts her questions to your files.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleSwitchPurpose("job")}
                  className={`text-left rounded-[12px] border p-4 transition-all cursor-pointer ${
                    purpose === "job"
                      ? "border-[#2A1650] bg-[#F6F3FC] ring-1 ring-[#2A1650]/15"
                      : "border-[#2A1650]/10 bg-white hover:bg-[#FAFAFE]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`h-9 w-9 rounded-[9px] flex items-center justify-center ${
                        purpose === "job"
                          ? "bg-[#2A1650] text-white"
                          : "bg-[#F6F3FC] text-[#54486B]"
                      }`}
                    >
                      <Briefcase className="h-4 w-4" />
                    </div>
                    {purpose === "job" && (
                      <Badge className="bg-[#2A1650] text-white text-[10px]">Selected</Badge>
                    )}
                  </div>
                  <div className="text-sm font-bold text-[#2A1650]">Job Interview</div>
                  <p className="text-[11px] text-[#7B718F] mt-0.5 leading-relaxed">
                    Upload your CV and job description for realistic role-specific practice.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchPurpose("education")}
                  className={`text-left rounded-[12px] border p-4 transition-all cursor-pointer ${
                    purpose === "education"
                      ? "border-[#2A1650] bg-[#F6F3FC] ring-1 ring-[#2A1650]/15"
                      : "border-[#2A1650]/10 bg-white hover:bg-[#FAFAFE]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`h-9 w-9 rounded-[9px] flex items-center justify-center ${
                        purpose === "education"
                          ? "bg-[#2A1650] text-white"
                          : "bg-[#F6F3FC] text-[#54486B]"
                      }`}
                    >
                      <GraduationCap className="h-4 w-4" />
                    </div>
                    {purpose === "education" && (
                      <Badge className="bg-[#2A1650] text-white text-[10px]">Selected</Badge>
                    )}
                  </div>
                  <div className="text-sm font-bold text-[#2A1650]">Education &amp; Exam Prep</div>
                  <p className="text-[11px] text-[#7B718F] mt-0.5 leading-relaxed">
                    Upload lecture notes or past questions for oral quizzes and viva prep.
                  </p>
                </button>
              </CardContent>
            </Card>

            {/* SESSION INFORMATION CARD (EDUVA COURSE INFO STYLE) */}
            <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
              <CardHeader className="pb-3">
                <CardTitle className="text-[15px] font-bold text-[#2A1650]">
                  {purpose === "job" ? "Interview Information" : "Study Session Information"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#54486B]">
                      {purpose === "job" ? "Target Role" : "Course or Subject"}{" "}
                      <span className="text-rose-600">*</span>
                    </label>
                    <Input
                      value={topicOrRole}
                      onChange={(e) => setTopicOrRole(e.target.value)}
                      placeholder={
                        purpose === "job"
                          ? "e.g. Senior Frontend Engineer"
                          : "e.g. Organic Chemistry Midterm"
                      }
                      className={`bg-white text-[#2A1650] placeholder:text-[#7B718F] text-xs h-10 rounded-[10px] ${
                        showValidation && !hasTopicOrRole
                          ? "border-rose-400 ring-1 ring-rose-200"
                          : "border-[#2A1650]/15"
                      }`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#54486B]">
                      {purpose === "job" ? "Interview Style" : "Practice Style"}
                    </label>
                    <select
                      value={mode}
                      onChange={(e) => setMode(e.target.value)}
                      className="w-full h-10 rounded-[10px] border border-[#2A1650]/15 bg-white px-3 text-xs font-medium text-[#2A1650]"
                    >
                      {purpose === "job" ? (
                        <>
                          <option value="mixed">All-Round Mix</option>
                          <option value="behavioral">Career Stories</option>
                          <option value="technical">Skills Deep-Dive</option>
                        </>
                      ) : (
                        <>
                          <option value="oral_exam">Oral Quiz</option>
                          <option value="past_questions">Past Questions</option>
                          <option value="concept_review">Topic Review</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                {/* LEVEL RADIO ROW (EDUVA SKILL LEVEL STYLE) */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[#54486B]">Difficulty Level</label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { id: "junior", label: purpose === "education" ? "Beginner" : "Junior" },
                      { id: "mid", label: purpose === "education" ? "Intermediate" : "Mid-Level" },
                      { id: "senior", label: purpose === "education" ? "Advanced" : "Senior / Lead" },
                    ].map((lvl) => (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setDifficulty(lvl.id as any)}
                        className={`flex items-center gap-2 rounded-[10px] border px-3 py-2.5 text-xs font-medium transition-all cursor-pointer ${
                          difficulty === lvl.id
                            ? "border-[#2A1650] bg-[#F6F3FC] text-[#2A1650] font-semibold"
                            : "border-[#2A1650]/12 bg-white text-[#54486B] hover:bg-[#FAFAFE]"
                        }`}
                      >
                        <span
                          className={`h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            difficulty === lvl.id ? "border-[#2A1650]" : "border-[#2A1650]/25"
                          }`}
                        >
                          {difficulty === lvl.id && (
                            <span className="h-2 w-2 rounded-full bg-[#2A1650]" />
                          )}
                        </span>
                        <span className="truncate">{lvl.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* INTERVIEWER PILL (EDUVA INSTRUCTOR STYLE) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#54486B]">AI Interviewer</label>
                  <div className="flex items-center justify-between gap-3 rounded-[10px] border border-[#2A1650]/12 bg-[#FAFAFE] px-3.5 py-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-9 w-9 rounded-full bg-gradient-to-br from-[#C9B5FF] via-[#7B57E0] to-[#2A1650] text-white flex items-center justify-center shrink-0 shadow-sm">
                        <Volume2 className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#2A1650]">Mera</div>
                        <div className="text-[11px] text-[#7B718F] truncate">
                          Full-screen live voice · Automatic STT + Female TTS
                        </div>
                      </div>
                    </div>
                    <Badge className="bg-[#F6F3FC] text-[#7B57E0] border border-[#2A1650]/10 text-[10px] font-semibold shrink-0">
                      150 cr/min
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* PASTE TEXT CARD (OPTIONAL SUPPLEMENT TO UPLOADED FILES) */}
            <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
              <CardHeader className="pb-2.5">
                <CardTitle className="text-[15px] font-bold text-[#2A1650]">
                  {purpose === "job" ? "Job Description (Optional Text)" : "Notes or Focus Areas (Optional Text)"}
                </CardTitle>
                <CardDescription className="text-xs text-[#7B718F]">
                  {purpose === "job"
                    ? "Paste the job posting here, or upload it as a PDF/DOCX on the right."
                    : "Paste any extra key topics or past questions you want Mera to quiz you on."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {purpose === "job" ? (
                  <Textarea
                    rows={4}
                    value={targetJd}
                    onChange={(e) => onChangeTargetJd(e.target.value)}
                    placeholder="Paste the job description or key requirements here…"
                    className="bg-white border-[#2A1650]/15 text-[#2A1650] placeholder:text-[#7B718F] text-xs rounded-[10px]"
                  />
                ) : (
                  <Textarea
                    rows={4}
                    value={studyNotesText}
                    onChange={(e) => setStudyNotesText(e.target.value)}
                    placeholder="Paste lecture notes, key definitions, or past exam questions here…"
                    className="bg-white border-[#2A1650]/15 text-[#2A1650] placeholder:text-[#7B718F] text-xs rounded-[10px]"
                  />
                )}
              </CardContent>
            </Card>
          </div>

          {/* RIGHT COLUMN: UPLOAD MATERIALS / RESOURCES (5 COLS — EDUVA RESOURCES STYLE) */}
          <div className="lg:col-span-5 space-y-5">
            {purpose === "job" ? (
              <>
                {/* 1. UPLOAD CV CARD */}
                <Card
                  className={`rounded-[16px] bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)] ${
                    showValidation && !hasCv ? "border-rose-400 ring-1 ring-rose-200" : "border-[#2A1650]/10"
                  }`}
                >
                  <CardHeader className="pb-3">
                    <CardTitle className="text-[15px] font-bold text-[#2A1650]">
                      Your CV / Resume <span className="text-rose-600">*</span>
                    </CardTitle>
                    <CardDescription className="text-xs text-[#7B718F]">
                      Upload your CV (PDF, DOCX, TXT, RTF) or choose one saved in CV Builder.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div
                      onClick={() => cvUploadRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDocUpload(e.dataTransfer.files, "cv");
                      }}
                      className="rounded-[12px] border-2 border-dashed border-[#2A1650]/15 bg-[#F8F7FC] hover:border-[#7B57E0] hover:bg-[#F6F3FC] p-5 text-center cursor-pointer transition-colors"
                    >
                      <Upload className="h-5 w-5 text-[#7B57E0] mx-auto mb-1.5" />
                      <div className="text-xs font-bold text-[#2A1650]">
                        {uploadingSlot === "cv" ? "Reading CV…" : "Click or drag to upload CV"}
                      </div>
                      <div className="text-[11px] text-[#7B718F] mt-0.5">
                        PDF, DOCX, DOC, RTF, TXT
                      </div>
                    </div>

                    {uploadedCvDoc && (
                      <div className="flex items-center justify-between gap-2.5 rounded-[10px] border border-[#2A1650]/10 bg-white px-3 py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-8 w-8 rounded-[8px] bg-[#F6F3FC] text-[#7B57E0] flex items-center justify-center shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#2A1650] truncate">
                              {uploadedCvDoc.name}
                            </div>
                            <div className="text-[10px] text-[#7B718F]">
                              {uploadedCvDoc.format} · {uploadedCvDoc.text.length.toLocaleString()} chars
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setUploadedCvDoc(null)}
                          className="p-1.5 rounded-lg text-[#7B718F] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Remove CV"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {cvs.length > 0 && (
                      <div className="space-y-1 pt-1">
                        <label className="text-[11px] font-semibold text-[#7B718F]">
                          Or pick a saved CV
                        </label>
                        <select
                          value={selectedCvId}
                          onChange={(e) => onSelectCvId(e.target.value)}
                          className="w-full h-9 rounded-[10px] border border-[#2A1650]/12 bg-[#FAFAFE] px-3 text-xs text-[#2A1650]"
                        >
                          <option value="">None selected</option>
                          {cvs.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title} {c.atsScore ? `(ATS ${c.atsScore}%)` : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* 2. UPLOAD JOB DESCRIPTION FILE CARD */}
                <Card
                  className={`rounded-[16px] bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)] ${
                    showValidation && !hasJd ? "border-rose-400 ring-1 ring-rose-200" : "border-[#2A1650]/10"
                  }`}
                >
                  <CardHeader className="pb-3">
                    <CardTitle className="text-[15px] font-bold text-[#2A1650]">
                      Job Description File <span className="text-rose-600">*</span>
                    </CardTitle>
                    <CardDescription className="text-xs text-[#7B718F]">
                      Upload the role spec as PDF, DOCX, or TXT so Mera grills you on real requirements.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div
                      onClick={() => jdUploadRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDocUpload(e.dataTransfer.files, "jd");
                      }}
                      className="rounded-[12px] border-2 border-dashed border-[#2A1650]/15 bg-[#F8F7FC] hover:border-[#7B57E0] hover:bg-[#F6F3FC] p-5 text-center cursor-pointer transition-colors"
                    >
                      <Upload className="h-5 w-5 text-[#7B57E0] mx-auto mb-1.5" />
                      <div className="text-xs font-bold text-[#2A1650]">
                        {uploadingSlot === "jd" ? "Reading file…" : "Click or drag to upload Job Description"}
                      </div>
                      <div className="text-[11px] text-[#7B718F] mt-0.5">
                        PDF, DOCX, DOC, RTF, TXT
                      </div>
                    </div>

                    {uploadedJdDoc && (
                      <div className="flex items-center justify-between gap-2.5 rounded-[10px] border border-[#2A1650]/10 bg-white px-3 py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-8 w-8 rounded-[8px] bg-[#F6F3FC] text-[#2A1650] flex items-center justify-center shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#2A1650] truncate">
                              {uploadedJdDoc.name}
                            </div>
                            <div className="text-[10px] text-[#7B718F]">
                              {uploadedJdDoc.format} · {uploadedJdDoc.text.length.toLocaleString()} chars
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setUploadedJdDoc(null)}
                          className="p-1.5 rounded-lg text-[#7B718F] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Remove Job Description"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            ) : (
              /* EDUCATION MODE: UPLOAD LECTURE NOTES & PAST QUESTIONS (EDUVA RESOURCES CARD) */
              <Card
                className={`rounded-[16px] bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)] ${
                  showValidation && !hasStudyMaterial ? "border-rose-400 ring-1 ring-rose-200" : "border-[#2A1650]/10"
                }`}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-[15px] font-bold text-[#2A1650]">
                    Notes &amp; Past Questions <span className="text-rose-600">*</span>
                  </CardTitle>
                  <CardDescription className="text-xs text-[#7B718F]">
                    Upload one or more study files (PDF, DOCX, TXT, MD, RTF). Mera will quiz you directly from them.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div
                    onClick={() => studyUploadRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDocUpload(e.dataTransfer.files, "study");
                    }}
                    className="rounded-[12px] border-2 border-dashed border-[#2A1650]/15 bg-[#F8F7FC] hover:border-[#7B57E0] hover:bg-[#F6F3FC] p-6 text-center cursor-pointer transition-colors"
                  >
                    <Upload className="h-5 w-5 text-[#7B57E0] mx-auto mb-1.5" />
                    <div className="text-xs font-bold text-[#2A1650]">
                      {uploadingSlot === "study"
                        ? "Reading study files…"
                        : "Click or drag to upload notes / past questions"}
                    </div>
                    <div className="text-[11px] text-[#7B718F] mt-0.5">
                      Supports multiple PDF, DOCX, TXT, MD, or RTF files
                    </div>
                  </div>

                  {studyDocs.length > 0 && (
                    <div className="space-y-2">
                      {studyDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2.5 rounded-[10px] border border-[#2A1650]/10 bg-white px-3 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-8 w-8 rounded-[8px] bg-[#F6F3FC] text-[#7B57E0] flex items-center justify-center shrink-0">
                              <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#2A1650] truncate">
                                {doc.name}
                              </div>
                              <div className="text-[10px] text-[#7B718F]">
                                {doc.format} · {doc.text.length.toLocaleString()} chars
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setStudyDocs((prev) => prev.filter((d) => d.id !== doc.id))
                            }
                            className="p-1.5 rounded-lg text-[#7B718F] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Remove file"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => studyUploadRef.current?.click()}
                    className="w-full border-[#2A1650]/15 bg-[#FAFAFE] text-[#2A1650] hover:bg-[#F6F3FC] text-xs font-semibold cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 mr-1.5" />
                    Add Another File
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-[12px] bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* BOTTOM STICKY-STYLE ACTION BAR (EDUVA FOOTER ACTION BAR) */}
        <div className="rounded-[16px] border border-[#2A1650]/10 bg-white px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#54486B]">
            <span>
              Available Balance:{" "}
              <strong className="text-[#2A1650]">{Math.round(balance).toLocaleString()} cr</strong>
            </span>
            {missingRequirements.length === 0 ? (
              <>
                <span className="hidden sm:inline text-[#2A1650]/20">•</span>
                <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" /> All requirements ready
                </span>
              </>
            ) : showValidation ? (
              <>
                <span className="hidden sm:inline text-[#2A1650]/20">•</span>
                <span className="text-rose-600 font-medium">
                  Missing: {missingRequirements.length} required {missingRequirements.length === 1 ? "item" : "items"}
                </span>
              </>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetSetup}
              className="border-[#2A1650]/15 bg-[#F6F3FC] text-[#54486B] hover:text-[#2A1650] text-xs font-semibold cursor-pointer"
            >
              Reset
            </Button>
            <Button
              onClick={handleStartWithMera}
              disabled={busy || ending}
              className="bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold text-xs px-6 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 mr-1.5" />
              {busy
                ? "Connecting to Mera…"
                : purpose === "education"
                ? "Start Study Session with Mera"
                : "Start Interview with Mera"}
            </Button>
          </div>
        </div>

        {/* LOADING SCORECARD STATE */}
        {ending && (
          <Card className="rounded-[16px] border-[#2A1650]/10 bg-white p-8 text-center">
            <div className="mx-auto h-10 w-10 rounded-full border-4 border-[#F1ECFA] border-t-[#7B57E0] animate-spin mb-3" />
            <p className="text-sm font-bold text-[#2A1650]">Mera is grading your interview…</p>
            <p className="text-xs text-[#7B718F] mt-1">
              Analyzing communication, technical depth, confidence, and stronger answer examples.
            </p>
          </Card>
        )}

        {/* POST-INTERVIEW FEEDBACK REPORT */}
        {report && !ending && (
          <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_4px_rgba(42,22,80,0.05)]">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#2A1650]/8">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2 text-[#2A1650]">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  Mera&apos;s Interview Scorecard
                </CardTitle>
                <CardDescription className="text-xs text-[#7B718F] mt-0.5">
                  {topicOrRole.trim() ? `${topicOrRole.trim()} · ` : ""}
                  {purpose === "education" ? "Education & Exam Prep" : "Job Interview"} ({difficulty})
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {(() => {
                  const buildPayload = (): ExportableReport => ({
                    title: topicOrRole.trim() || (purpose === "education" ? "Study Session" : "Mock Interview"),
                    purpose,
                    mode,
                    difficulty,
                    dateLabel: new Date().toLocaleString(),
                    overallScore: report.overallScore,
                    communication: report.communication,
                    technicalDepth: report.technicalDepth,
                    confidence: report.confidence,
                    summary: report.summary,
                    feedback: report.feedback || [],
                    transcript: turns,
                  });
                  return (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadReportPdf(buildPayload())}
                        className="h-8 px-2.5 text-[11px] font-semibold border-[#2A1650]/15 bg-[#F6F3FC] text-[#2A1650] hover:bg-[#EDE6FA] cursor-pointer"
                      >
                        <Download className="h-3 w-3 mr-1" /> PDF
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadReportDocx(buildPayload())}
                        className="h-8 px-2.5 text-[11px] font-semibold border-[#2A1650]/15 bg-[#F6F3FC] text-[#2A1650] hover:bg-[#EDE6FA] cursor-pointer"
                      >
                        <Download className="h-3 w-3 mr-1" /> DOCX
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadReportTxt(buildPayload())}
                        className="h-8 px-2.5 text-[11px] font-semibold border-[#2A1650]/15 bg-[#F6F3FC] text-[#2A1650] hover:bg-[#EDE6FA] cursor-pointer"
                      >
                        <Download className="h-3 w-3 mr-1" /> TXT
                      </Button>
                    </div>
                  );
                })()}
                <div className="text-right pl-2 border-l border-[#2A1650]/10">
                  <div className="text-3xl font-extrabold text-[#2A1650] leading-none">
                    {report.overallScore}
                    <span className="text-sm font-medium text-[#7B718F]">/100</span>
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7B57E0] mt-1">
                    Overall Score
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-5 space-y-5">
              {/* 3 Breakdown Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: "Communication", score: report.communication },
                  { label: "Technical Depth", score: report.technicalDepth },
                  { label: "Confidence", score: report.confidence },
                ].map((m) => (
                  <div key={m.label} className="rounded-[12px] bg-[#F8F7FC] border border-[#2A1650]/8 p-3.5">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-semibold text-[#54486B]">{m.label}</span>
                      <span className="font-bold text-[#2A1650]">{m.score}/100</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EAE4F8] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#7B57E0]"
                        style={{ width: `${Math.min(100, Math.max(0, m.score))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-[12px] bg-[#F6F3FC] border border-[#2A1650]/8 p-4 text-xs text-[#2A1650] leading-relaxed">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7B57E0] mb-1">
                  Executive Summary
                </div>
                {report.summary}
              </div>

              {Array.isArray(report.feedback) && report.feedback.length > 0 && (
                <div className="space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#7B718F]">
                    Question-by-Question Coaching
                  </div>
                  {report.feedback.map((fb, idx) => (
                    <div
                      key={idx}
                      className="rounded-[12px] border border-[#2A1650]/10 bg-white p-4 space-y-2 text-xs"
                    >
                      {fb.question && (
                        <div className="font-bold text-[#2A1650]">Q{idx + 1}: {fb.question}</div>
                      )}
                      {fb.whatYouSaid && (
                        <p className="text-[#54486B]">
                          <strong className="text-[#2A1650]">What you said:</strong> {fb.whatYouSaid}
                        </p>
                      )}
                      {fb.strongerAnswer && (
                        <p className="text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                          <strong>Stronger answer:</strong> {fb.strongerAnswer}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* 2. MINIMALISTIC FULL-SCREEN VOICE STUDIO (MERA) */}
      {isPoppedOut && (
        <div className="fixed inset-0 z-50 w-screen h-screen bg-[#0B0D12] text-white flex flex-col justify-between transition-opacity duration-300">
          {/* QUIET TOP BAR */}
          <div className="flex items-center justify-between px-6 sm:px-10 py-6">
            <div className="flex items-center gap-2.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  orbState === "speaking"
                    ? "bg-[#C9B5FF]"
                    : orbState === "listening"
                    ? "bg-white/80"
                    : "bg-white/35"
                }`}
              />
              <span className="text-sm font-medium tracking-tight text-white/90">Mera</span>
              <span className="text-xs text-white/40">·</span>
              <span className="text-xs text-white/45">
                {orbState === "speaking"
                  ? "Speaking"
                  : orbState === "listening"
                  ? micMuted
                    ? "Muted"
                    : "Listening"
                  : "Thinking"}
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-white/50">
              <span className="font-mono">{formatTimer(elapsedSec)}</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-white/75 font-medium">
                  {Math.round(balance).toLocaleString()} cr
                </span>
                {deductionFlash ? (
                  <span className="text-[11px] font-medium text-rose-300/90 transition-opacity">
                    {deductionFlash}
                  </span>
                ) : sessionSpent > 0 ? (
                  <span className="hidden sm:inline text-[11px] text-white/35">
                    (-{sessionSpent} cr)
                  </span>
                ) : null}
              </span>
              <button
                onClick={() => setShowTranscriptDrawer((v) => !v)}
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  showTranscriptDrawer
                    ? "bg-white/12 text-white"
                    : "text-white/50 hover:text-white hover:bg-white/[0.06]"
                }`}
                title="Transcript"
              >
                <MessageSquareText className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* CENTER STAGE — SINGLE UNDERSTATED VOICE ORB */}
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
            <div className="relative flex items-center justify-center h-52 w-52">
              {/* Quiet hairline voice ring */}
              <div
                className="absolute rounded-full border transition-transform duration-150 ease-out"
                style={{
                  width: 152,
                  height: 152,
                  transform: `scale(${ringScale})`,
                  borderColor:
                    orbState === "listening"
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(201,181,255,0.22)",
                }}
              />
              {/* Matte minimalist sphere */}
              <div
                className="relative rounded-full transition-transform duration-150 ease-out flex items-center justify-center border border-white/10"
                style={{
                  width: 128,
                  height: 128,
                  transform: `scale(${orbScale})`,
                  background:
                    orbState === "listening"
                      ? "radial-gradient(circle at 35% 30%, #2B3445 0%, #161B26 75%)"
                      : orbState === "thinking"
                      ? "radial-gradient(circle at 35% 30%, #262038 0%, #151220 75%)"
                      : "radial-gradient(circle at 35% 30%, #4E3C7A 0%, #221938 78%)",
                }}
              >
                <span className="text-sm font-medium tracking-wide text-white/90">Mera</span>
              </div>
            </div>

            {/* Clean Single Subtitle Line */}
            <div className="mt-6 max-w-xl min-h-[64px] space-y-3">
              {orbState === "listening" && liveTranscript ? (
                <div className="space-y-2.5">
                  <p className="text-sm text-white/85 leading-relaxed font-normal">
                    {liveTranscript}
                  </p>
                  <button
                    onClick={() => sendAnswer(liveTranscript)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] hover:bg-white/12 px-3 py-1 text-[11px] font-medium text-white/85 cursor-pointer transition-colors"
                  >
                    <Send className="h-3 w-3" /> Send
                  </button>
                </div>
              ) : (
                <p className="text-sm text-white/65 leading-relaxed font-normal">
                  {latestMeraPrompt}
                </p>
              )}
              {error && <p className="text-xs text-rose-300/90">{error}</p>}
            </div>
          </div>

          {/* OPTIONAL SELF-VIEW CAMERA PIP */}
          {camActive && (
            <div className="fixed bottom-24 right-6 z-20 w-40 sm:w-48 aspect-video rounded-[12px] overflow-hidden border border-white/10 bg-black">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover scale-x-[-1]"
              />
            </div>
          )}

          {/* OPTIONAL MINIMAL TRANSCRIPT DRAWER */}
          {showTranscriptDrawer && (
            <div className="fixed top-20 right-6 bottom-24 z-20 w-80 sm:w-96 rounded-[14px] border border-white/10 bg-[#11141C] flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
                <span className="text-xs font-medium text-white/80">Transcript</span>
                <button
                  onClick={() => setShowTranscriptDrawer(false)}
                  className="text-white/45 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {turns.map((t, i) => (
                  <div key={i} className="space-y-0.5 text-xs leading-relaxed">
                    <div className="text-[10px] font-medium text-white/40">
                      {t.role === "assistant" ? "Mera" : "You"}
                    </div>
                    <p className={t.role === "assistant" ? "text-white/85" : "text-white/65"}>
                      {t.content}
                    </p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendAnswer(manualInput);
                }}
                className="p-3 border-t border-white/8 flex gap-2"
              >
                <Input
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Type a reply…"
                  className="bg-white/[0.05] border-white/10 text-white placeholder:text-white/35 text-xs h-9"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!manualInput.trim() || orbState === "thinking"}
                  className="bg-white/12 text-white hover:bg-white/20 h-9 px-3 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </form>
            </div>
          )}

          {/* FLAT MINIMAL BOTTOM CONTROLS */}
          <div className="pb-8 flex items-center justify-center px-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.05] border border-white/10 p-1.5">
              <button
                onClick={handleToggleMic}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  micMuted
                    ? "bg-white/[0.06] text-white/60 hover:text-white"
                    : "bg-white/12 text-white hover:bg-white/18"
                }`}
                title={orbState === "speaking" ? "Interrupt and speak" : micMuted ? "Unmute" : "Mute"}
              >
                {micMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                <span>
                  {orbState === "speaking" ? "Speak" : micMuted ? "Unmute" : "Mute"}
                </span>
              </button>

              <button
                onClick={handleToggleCamera}
                className={`h-9 w-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  camActive
                    ? "bg-white text-[#0B0D12]"
                    : "text-white/55 hover:text-white hover:bg-white/[0.08]"
                }`}
                title={camActive ? "Turn off camera" : "Turn on camera"}
              >
                {camActive ? <VideoOff className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
              </button>

              <button
                onClick={() => endInterview()}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/20 text-rose-200 px-4 py-2 text-xs font-medium transition-colors cursor-pointer"
              >
                <PhoneOff className="h-3.5 w-3.5" />
                <span>End</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
