"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FileText,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Send,
  Sparkles,
  Square,
  Video,
  VideoOff,
  Wallet,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { SiteHeader } from "@/components/site-header";
import {
  GoogleMeetIcon,
  SlackIcon,
  TeamsIcon,
  WebexIcon,
  ZoomIcon,
} from "@/components/platform-icons";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  UsageBarGraph,
  UsagePieChart,
  formatFeatureLabel,
  pickSliceColor,
} from "@/components/ui/usage-charts";
import { API_BASE } from "@/lib/utils";

type UserProfile = { id: string; email: string; fullName: string; avatarUrl?: string | null };
type UserNavTab = "overview" | "keys" | "billing" | "cv" | "simulation" | "ledger";
type AuthMode = "login" | "register" | "key";

type UserLicense = {
  licenseId: string;
  planTier: string;
  creditsAllocated: number;
  machineId?: string | null;
  signedKey: string;
  status: string;
  createdAtUtc: string;
};

type CvItem = {
  id: string;
  title: string;
  targetJdText?: string | null;
  structuredJson: string;
  atsScore?: number | null;
  missingSkillsJson?: string | null;
  templateId: string;
  updatedAtUtc: string;
};

type TxItem = {
  id: string;
  amount: number;
  balanceAfter: number;
  feature: string;
  createdAtUtc: string;
};

type SimTurn = { role: "assistant" | "user"; content: string };
type SimReport = {
  overallScore: number;
  communication: number;
  technicalDepth: number;
  confidence: number;
  summary: string;
};

const CREDIT_PLANS = [
  {
    id: "starter",
    name: "Starter Plan",
    priceNgn: 15000,
    credits: 15000,
    desc: "~15–20 live interviews, CV tailoring & AI simulations",
  },
  {
    id: "standard",
    name: "Standard Plan",
    priceNgn: 25000,
    credits: 25000,
    desc: "Popular for multi-round tech & coding interviews",
    popular: true,
  },
  {
    id: "pro",
    name: "Pro / Power Plan",
    priceNgn: 45000,
    credits: 50000,
    desc: "Maximum credit pool for flagship reasoning models",
  },
];

export default function UserDashboardPage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [balance, setBalance] = useState<number>(0);
  const [lifetimeSpent, setLifetimeSpent] = useState<number>(0);
  const [accessToken, setAccessToken] = useState<string>("");

  // Auth screen state
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [emailInput, setEmailInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [licenseKeyInput, setLicenseKeyInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [googleClientId, setGoogleClientId] = useState("");
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  // Sidebar & navigation
  const [activeTab, setActiveTab] = useState<UserNavTab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Analytics + Licenses + Ledger
  const [licenses, setLicenses] = useState<UserLicense[]>([]);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [hwidInput, setHwidInput] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [transactions, setTransactions] = useState<TxItem[]>([]);
  const [featureUsage, setFeatureUsage] = useState<{ feature: string; spent: number; runs: number }[]>([]);
  const [dailyUsage, setDailyUsage] = useState<{ day: string; spent: number; added: number }[]>([]);
  const [counts, setCounts] = useState({ cvCount: 0, simCount: 0, licenseCount: 0 });

  // Paystack checkout state
  const [payBusy, setPayBusy] = useState(false);
  const [payMsg, setPayMsg] = useState("");
  const [pendingSandbox, setPendingSandbox] = useState<{
    reference: string;
    planName: string;
    amountNgn: number;
    credits: number;
  } | null>(null);

  // CV Foundry state
  const [cvs, setCvs] = useState<CvItem[]>([]);
  const [cvTitle, setCvTitle] = useState("My Master CV");
  const [rawCvText, setRawCvText] = useState("");
  const [selectedCvId, setSelectedCvId] = useState("");
  const [targetJd, setTargetJd] = useState("");
  const [cvBusy, setCvBusy] = useState(false);
  const [cvMessage, setCvMessage] = useState("");
  const [activeCvPreview, setActiveCvPreview] = useState<CvItem | null>(null);

  // AI Simulation state
  const [simMode, setSimMode] = useState<"behavioral" | "technical" | "mixed">("mixed");
  const [simDifficulty, setSimDifficulty] = useState<"junior" | "mid" | "senior">("mid");
  const [simId, setSimId] = useState<string | null>(null);
  const [simTurns, setSimTurns] = useState<SimTurn[]>([]);
  const [simInput, setSimInput] = useState("");
  const [simBusy, setSimBusy] = useState(false);
  const [simReport, setSimReport] = useState<SimReport | null>(null);
  const [simError, setSimError] = useState("");
  const [simStartMs, setSimStartMs] = useState(0);
  const [micActive, setMicActive] = useState(false);
  const [camActive, setCamActive] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const tickRef = useRef<number>(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const speechRef = useRef<any>(null);

  async function apiCall(path: string, init?: RequestInit) {
    const headers: Record<string, string> = { ...(init?.headers as Record<string, string>) };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  }

  function connectWalletWs(token: string) {
    if (wsRef.current) {
      try { wsRef.current.close(); } catch {}
    }
    try {
      const origin = API_BASE || window.location.origin;
      const wsBase = origin.replace(/^http/i, "ws").replace(/\/+$/, "");
      const ws = new WebSocket(`${wsBase}/ws/wallet?token=${encodeURIComponent(token)}`);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (typeof msg.balance === "number") setBalance(msg.balance);
        } catch {}
      };
      wsRef.current = ws;
    } catch {}
  }

  async function loadAllData() {
    const [licRes, cvRes, txRes, anRes] = await Promise.all([
      apiCall("/api/user/licenses"),
      apiCall("/api/cv-foundry/list"),
      apiCall("/api/wallet/transactions?limit=50"),
      apiCall("/api/user/analytics"),
    ]);

    if (licRes.ok) {
      const d = await licRes.json();
      setLicenses(d.licenses || []);
    }
    if (cvRes.ok) {
      const d = await cvRes.json();
      setCvs(d.cvs || []);
      if (d.cvs?.length && !selectedCvId) {
        setSelectedCvId(d.cvs[0].id);
        setActiveCvPreview(d.cvs[0]);
      }
    }
    if (txRes.ok) {
      const d = await txRes.json();
      setTransactions(d.transactions || []);
    }
    if (anRes.ok) {
      const d = await anRes.json();
      setFeatureUsage(d.byFeature || []);
      setDailyUsage(d.dailySpend || []);
      setCounts({ cvCount: d.cvCount || 0, simCount: d.simCount || 0, licenseCount: d.licenseCount || 0 });
    }
  }

  async function verifyPaystackRef(reference: string) {
    setPayBusy(true);
    setPayMsg("Verifying Paystack payment & issuing your License Key…");
    try {
      const res = await apiCall("/api/payments/paystack/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Payment verification failed.");
      if (typeof data.balance === "number") setBalance(data.balance);
      setPendingSandbox(null);
      setPayMsg(`Payment verified! +${Math.round(data.creditsAdded || 0).toLocaleString()} credits added and your signed License Key is ready to copy.`);
      setActiveTab("keys");
      await loadAllData();
    } catch (err: any) {
      setPayMsg(err.message || "Payment verification failed.");
    } finally {
      setPayBusy(false);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        fetch(`${API_BASE}/api/auth/config`, { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((cfg) => {
            if (cfg?.googleClientId) setGoogleClientId(cfg.googleClientId);
          })
          .catch(() => {});

        const res = await apiCall("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
          setBalance(data.wallet?.balance ?? 0);
          setLifetimeSpent(data.wallet?.lifetimeSpent ?? 0);
          await loadAllData();

          const params = new URLSearchParams(window.location.search);
          const psRef = params.get("reference") || params.get("trxref");
          if (psRef) {
            await verifyPaystackRef(psRef);
            window.history.replaceState({}, "", "/dashboard");
          }
        }
      } finally {
        setCheckingAuth(false);
      }
    })();
    return () => {
      wsRef.current?.close();
    };
  }, []);

  // Load Google Identity Services ("Continue with Google") when unauthenticated
  useEffect(() => {
    if (checkingAuth || user || !googleClientId || !googleBtnRef.current) return;

    const handleCredential = async (response: { credential?: string }) => {
      if (!response?.credential) return;
      setAuthError("");
      setAuthLoading(true);
      try {
        const res = await fetch(`${API_BASE}/api/auth/google`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ idToken: response.credential, clientType: "web" }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setAuthError(data.error || "Google Sign-In failed.");
          return;
        }
        setUser(data.user);
        setBalance(data.balance ?? 0);
        setAccessToken(data.accessToken || "");
        if (data.accessToken) connectWalletWs(data.accessToken);
        await loadAllData();
      } catch {
        setAuthError("Could not reach EtellyAI backend server.");
      } finally {
        setAuthLoading(false);
      }
    };

    const initGsi = () => {
      const g = (window as any).google?.accounts?.id;
      if (!g || !googleBtnRef.current) return;
      g.initialize({ client_id: googleClientId, callback: handleCredential });
      googleBtnRef.current.innerHTML = "";
      g.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        shape: "rectangular",
        width: 360,
        text: "continue_with",
      });
    };

    if ((window as any).google?.accounts?.id) {
      initGsi();
      return;
    }

    const existing = document.getElementById("google-gsi-script");
    if (existing) {
      existing.addEventListener("load", initGsi);
      return () => existing.removeEventListener("load", initGsi);
    }

    const script = document.createElement("script");
    script.id = "google-gsi-script";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    document.head.appendChild(script);
  }, [checkingAuth, user, googleClientId]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      let endpoint = "/api/auth/login";
      let payload: any = { email: emailInput.trim(), password: passwordInput };
      if (authMode === "register") {
        endpoint = "/api/auth/register";
        payload = { email: emailInput.trim(), fullName: nameInput.trim(), password: passwordInput };
      } else if (authMode === "key") {
        endpoint = "/api/auth/key-login";
        payload = { licenseKey: licenseKeyInput.trim(), clientType: "web" };
      }

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(data.error || "Authentication failed.");
        return;
      }

      setUser(data.user);
      setBalance(data.balance ?? 0);
      setAccessToken(data.accessToken || "");
      if (data.accessToken) connectWalletWs(data.accessToken);
      setPasswordInput("");
      setLicenseKeyInput("");
      await loadAllData();
    } catch {
      setAuthError("Could not reach EtellyAI server.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await apiCall("/api/auth/logout", { method: "POST" });
    wsRef.current?.close();
    setUser(null);
    setAccessToken("");
    setBalance(0);
  }

  function copyKey(key: string, id: string) {
    navigator.clipboard.writeText(key);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(null), 1800);
  }

  async function handleGenerateKey() {
    setKeyBusy(true);
    try {
      const res = await apiCall("/api/user/licenses/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ machineId: hwidInput.trim() || null }),
      });
      if (res.ok) {
        setHwidInput("");
        await loadAllData();
      }
    } finally {
      setKeyBusy(false);
    }
  }

  async function handleStartPaystack(planTier: string) {
    setPayBusy(true);
    setPayMsg("");
    setPendingSandbox(null);
    try {
      const res = await apiCall("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planTier,
          callbackUrl: `${window.location.origin}/dashboard`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not initialize Paystack checkout.");

      if (data.mode === "live" && data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
        return;
      }

      setPendingSandbox({
        reference: data.reference,
        planName: data.planName,
        amountNgn: data.amountNgn,
        credits: data.credits,
      });
    } catch (err: any) {
      setPayMsg(err.message || "Paystack checkout failed.");
    } finally {
      setPayBusy(false);
    }
  }

  async function handleUploadBaseCv(e: React.FormEvent) {
    e.preventDefault();
    if (!rawCvText.trim()) return;
    setCvBusy(true);
    setCvMessage("");
    try {
      const res = await apiCall("/api/cv-foundry/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: cvTitle.trim() || "Master CV", rawText: rawCvText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setCvMessage("Base CV saved for free and synced across Windows & Chrome Extension.");
      setRawCvText("");
      setSelectedCvId(data.cv.id);
      setActiveCvPreview(data.cv);
      await loadAllData();
    } catch (err: any) {
      setCvMessage(err.message || "Upload failed.");
    } finally {
      setCvBusy(false);
    }
  }

  async function handleTailorCv() {
    if (!targetJd.trim()) {
      setCvMessage("Paste a target Job Description first.");
      return;
    }
    setCvBusy(true);
    setCvMessage("");
    try {
      const res = await apiCall("/api/cv-foundry/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseCvId: selectedCvId || null,
          baseCvText: rawCvText || null,
          targetJdText: targetJd,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tailoring failed");
      if (typeof data.balance === "number") setBalance(data.balance);
      setActiveCvPreview(data.cv);
      setSelectedCvId(data.cv.id);
      setCvMessage(`Tailored CV created! ATS Fit Score: ${data.cv.atsScore ?? 85}%`);
      await loadAllData();
    } catch (err: any) {
      setCvMessage(err.message || "Tailoring failed.");
    } finally {
      setCvBusy(false);
    }
  }

  function exportCvPrint() {
    if (!activeCvPreview) return;
    let parsed: any = {};
    try { parsed = JSON.parse(activeCvPreview.structuredJson); } catch {}
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`
      <html><head><title>${activeCvPreview.title}</title>
      <style>body{font-family:Inter,Arial,sans-serif;max-width:760px;margin:32px auto;color:#111;line-height:1.5}h1{font-size:22px;margin-bottom:6px}h2{font-size:14px;text-transform:uppercase;letter-spacing:.06em;border-bottom:1px solid #ddd;padding-bottom:4px;margin-top:20px}ul{padding-left:18px}</style>
      </head><body>
      <h1>${parsed.title || activeCvPreview.title}</h1>
      ${parsed.summary ? `<h2>Summary</h2><p>${parsed.summary}</p>` : ""}
      ${Array.isArray(parsed.skills) && parsed.skills.length ? `<h2>Skills</h2><p>${parsed.skills.join(" • ")}</p>` : ""}
      ${parsed.rawText ? `<pre style="white-space:pre-wrap;font-family:inherit">${parsed.rawText}</pre>` : ""}
      </body></html>
    `);
    win.document.close();
    win.print();
  }

  async function startSimulation() {
    setSimError("");
    setSimReport(null);
    setSimBusy(true);
    try {
      const res = await apiCall("/api/simulation/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cvId: selectedCvId || null, targetJdText: targetJd || null, mode: simMode, difficulty: simDifficulty }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start simulation.");
      setSimId(data.simulationId);
      setSimStartMs(Date.now());
      tickRef.current = 0;
      setSimTurns([{ role: "assistant", content: data.openingQuestion }]);
      speakText(data.openingQuestion);
    } catch (err: any) {
      setSimError(err.message || "Failed to start simulation.");
    } finally {
      setSimBusy(false);
    }
  }

  function speakText(text: string, audioBase64?: string | null) {
    try {
      window.speechSynthesis?.cancel();
      if (audioBase64) {
        new Audio(`data:audio/mp3;base64,${audioBase64}`).play().catch(() => {});
        return;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
      }
    } catch {}
  }

  async function sendSimulationAnswer(answerText: string) {
    if (!simId || !answerText.trim()) return;
    window.speechSynthesis?.cancel();
    const nextTurns: SimTurn[] = [...simTurns, { role: "user", content: answerText.trim() }];
    setSimTurns(nextTurns);
    setSimInput("");
    setSimBusy(true);
    setSimError("");

    const elapsedTicks = Math.max(1, Math.floor((Date.now() - simStartMs) / 30000));
    const billTick = elapsedTicks > tickRef.current ? elapsedTicks : undefined;
    if (billTick) tickRef.current = billTick;

    try {
      const res = await apiCall(`/api/simulation/${simId}/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userAnswer: answerText.trim(), history: nextTurns, billTickNumber: billTick, includeAudio: true }),
      });
      const data = await res.json();
      if (res.status === 402) {
        setSimError("Credits exhausted — generating scorecard.");
        await endSimulation(nextTurns);
        return;
      }
      if (!res.ok) throw new Error(data.error || "Turn failed");
      if (typeof data.balance === "number") setBalance(data.balance);
      setSimTurns((prev) => [...prev, { role: "assistant", content: data.reply }]);
      speakText(data.reply, data.audioBase64);
    } catch (err: any) {
      setSimError(err.message || "Error during interview turn.");
    } finally {
      setSimBusy(false);
    }
  }

  async function endSimulation(overrideTurns?: SimTurn[]) {
    if (!simId) return;
    window.speechSynthesis?.cancel();
    try { speechRef.current?.stop(); } catch {}
    setMicActive(false);
    setSimBusy(true);
    try {
      const durationSec = Math.max(1, Math.round((Date.now() - simStartMs) / 1000));
      const res = await apiCall(`/api/simulation/${simId}/end`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: overrideTurns || simTurns, durationSec }),
      });
      const data = await res.json();
      if (res.ok && data.report) setSimReport(data.report);
      setSimId(null);
      await loadAllData();
    } finally {
      setSimBusy(false);
    }
  }

  function toggleMic() {
    if (micActive) {
      try { speechRef.current?.stop(); } catch {}
      setMicActive(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setSimError("Speech recognition unavailable in this browser; type your answer below.");
      return;
    }
    window.speechSynthesis?.cancel();
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (ev: any) => {
      let txt = "";
      for (let i = 0; i < ev.results.length; i++) txt += ev.results[i][0].transcript + " ";
      setSimInput(txt.trim());
    };
    rec.onend = () => setMicActive(false);
    rec.start();
    speechRef.current = rec;
    setMicActive(true);
  }

  async function toggleCamera() {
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
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 60);
    } catch {
      setSimError("Camera permission denied.");
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#120A24] text-white flex items-center justify-center">
        <div className="text-sm text-[#C9B5FF]">Loading EtellyAI Dashboard…</div>
      </div>
    );
  }

  // ---------------- GOOGLE-ONLY SPLIT-SCREEN LOGIN ----------------
  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-surface text-ink">
        <SiteHeader />

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2">
          {/* LEFT COLUMN: Clean Full-Bleed Visual Image Panel */}
          <div className="hidden lg:block relative overflow-hidden bg-surface-3">
            <img
              src="/images/hero-voice-person.jpg"
              alt="Confident candidate preparing with EtellyAI"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E0E38]/90 via-[#1E0E38]/25 to-transparent" />

            <div className="absolute top-8 left-8 flex items-center gap-2 rounded-full border border-white/20 bg-[#1E0E38]/75 backdrop-blur px-3.5 py-1.5 text-xs font-medium text-white">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>Windows, Chrome &amp; Web synced</span>
            </div>

            <div className="absolute top-8 right-8 flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-white/95 shadow-2" title="Zoom">
                <ZoomIcon className="h-5 w-5" />
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-white/95 shadow-2" title="Google Meet">
                <GoogleMeetIcon className="h-5 w-5" />
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-white/95 shadow-2" title="Microsoft Teams">
                <TeamsIcon className="h-5 w-5" />
              </span>
            </div>

            <div className="absolute bottom-10 left-10 right-10 text-white space-y-2">
              <p className="text-eyebrow uppercase text-hl">EtellyAI Workspace</p>
              <h2 className="text-2xl font-semibold leading-snug max-w-md">
                Practice smarter, tailor your CV in seconds, and walk into every call calm and prepared.
              </h2>
            </div>
          </div>

          {/* RIGHT COLUMN: Clean, Warm, Welcoming Sign-In */}
          <div className="flex flex-col justify-between px-6 sm:px-12 py-8 bg-surface">
            {/* Center Auth Box — Warm & Friendly, Google Only */}
            <div className="mx-auto my-auto w-full max-w-[420px] py-8 space-y-6">
              <div className="space-y-2.5">
                <span className="inline-block text-eyebrow uppercase text-brand-ink">
                  Good to see you
                </span>
                <h1 className="text-4xl sm:text-[42px] font-semibold tracking-tight text-ink leading-[1.08]">
                  Let&apos;s get you <span className="font-serif italic font-normal text-brand-ink">interview-ready</span>
                </h1>
                <p className="text-sm text-ink-2 leading-relaxed">
                  Jump right in with Google — new accounts start with 1,500 free credits, your ready-to-copy key, CV Foundry, and AI Simulation.
                </p>
              </div>

              <div className="rounded-[8px] border border-line bg-surface-2/70 p-5 space-y-4">
                {googleClientId ? (
                  <div className="flex justify-center min-h-[44px]">
                    <div ref={googleBtnRef} />
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full flex items-center justify-center gap-3 rounded-[8px] border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink shadow-1"
                  >
                    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
                      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
                      <path fill="#FBBC05" d="M5.28 14.29A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z" />
                      <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z" />
                    </svg>
                    <span>Continue with Google</span>
                  </button>
                )}

                {authLoading && (
                  <p className="text-center text-xs font-medium text-brand-ink">
                    Signing you in &amp; preparing your workspace…
                  </p>
                )}

                {authError && (
                  <div className="flex items-center gap-2 rounded-[8px] border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="pt-1 border-t border-line space-y-2 text-[11.5px] text-ink-2">
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-brand shrink-0" />
                    <span>Start free with <strong>1,500 credits</strong> automatically added</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-brand shrink-0" />
                    <span>Copy your key anytime for Windows &amp; Chrome Extension</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-brand shrink-0" />
                    <span>CV Foundry &amp; AI Simulation ready inside your dashboard</span>
                  </div>
                </div>
              </div>

              {/* Video Conferencing Compatibility Icons */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                  Works silently across every video call
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink shadow-1">
                    <ZoomIcon className="h-4 w-4" /> Zoom
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink shadow-1">
                    <GoogleMeetIcon className="h-4 w-4" /> Google Meet
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink shadow-1">
                    <TeamsIcon className="h-4 w-4" /> Teams
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink shadow-1">
                    <WebexIcon className="h-4 w-4" /> Webex
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink shadow-1">
                    <SlackIcon className="h-4 w-4" /> Slack
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Legal / Nav Footer */}
            <div className="flex items-center justify-between text-xs text-ink-3 border-t border-line pt-5">
              <span>&copy; 2026 EtellyAI</span>
              <nav className="flex items-center gap-5">
                <Link href="/simulation" className="hover:text-ink transition-colors">Simulation</Link>
                <Link href="/cv-foundry" className="hover:text-ink transition-colors">CV Foundry</Link>
                <Link href="/#pricing" className="hover:text-ink transition-colors">Pricing</Link>
              </nav>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: UserNavTab; label: string; icon: any }[] = [
    { id: "overview", label: "Overview & Analytics", icon: LayoutDashboard },
    { id: "keys", label: "My License Keys", icon: KeyRound },
    { id: "billing", label: "Buy Credits (Paystack)", icon: CreditCard },
    { id: "cv", label: "CV Foundry", icon: FileText },
    { id: "simulation", label: "AI Simulation", icon: Mic },
    { id: "ledger", label: "Usage Ledger", icon: History },
  ];

  const pieData = featureUsage.map((f, idx) => ({
    label: formatFeatureLabel(f.feature),
    value: f.spent,
    color: pickSliceColor(idx),
  }));

  const barData = dailyUsage.map((d) => ({
    label: d.day,
    primary: d.spent,
    secondary: d.added,
  }));

  const initials = (user.fullName || user.email || "U").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-[#120A24] text-white flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SHADCN SIDEBAR */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col border-r border-white/10 bg-[#1B1035] transition-all duration-200 ${
          sidebarCollapsed ? "w-16" : "w-64"
        } ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <BrandMark className="h-7 w-7 shrink-0" />
            {!sidebarCollapsed && <span className="font-bold tracking-tight truncate">EtellyAI</span>}
          </Link>
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-md text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
            title="Toggle Sidebar"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-white/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold cursor-pointer transition ${
                  active
                    ? "bg-[#C9B5FF] text-[#1B1035]"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`}
                title={item.label}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <Separator className="bg-white/10" />
        <div className="p-3 space-y-2">
          {!sidebarCollapsed && (
            <div className="rounded-lg bg-[#2A1650] border border-[#C9B5FF]/30 p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#C9B5FF]">Unified Balance</div>
              <div className="text-lg font-extrabold text-white">{Math.round(balance).toLocaleString()} cr</div>
              <button
                onClick={() => setActiveTab("billing")}
                className="mt-2 w-full rounded bg-white text-[#1B1035] py-1.5 text-[11px] font-bold hover:bg-white/90 cursor-pointer"
              >
                Top Up via Paystack
              </button>
            </div>
          )}
          <Button
            variant="ghost"
            onClick={handleLogout}
            className="w-full justify-start gap-2.5 text-xs text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </Button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-white/10 bg-[#1B1035]/80 backdrop-blur px-5 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-white/15 text-white/80"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-sm font-bold">{navItems.find((n) => n.id === activeTab)?.label}</h1>
              <p className="text-[11px] text-white/55">Web · Desktop Assistant · Chrome Extension</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge className="bg-[#2A1650] border border-[#C9B5FF]/40 text-white px-3 py-1 text-xs font-bold">
              <Wallet className="h-3.5 w-3.5 mr-1.5 text-[#C9B5FF]" />
              {Math.round(balance).toLocaleString()} cr
            </Badge>
            <div className="flex items-center gap-2">
              <Avatar className="h-8 w-8 border border-[#C9B5FF]/40">
                <AvatarFallback className="bg-[#2A1650] text-[#C9B5FF] text-xs font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden sm:inline text-xs font-medium text-white/85">{user.fullName}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-7 max-w-6xl w-full mx-auto space-y-6">
          {/* OVERVIEW & ANALYTICS TAB */}
          {activeTab === "overview" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="border-white/12 bg-[#1B1035] text-white">
                  <CardHeader className="pb-2">
                    <CardDescription className="text-white/60 text-xs">Available Credits</CardDescription>
                    <CardTitle className="text-2xl font-extrabold text-[#C9B5FF]">
                      {Math.round(balance).toLocaleString()}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card className="border-white/12 bg-[#1B1035] text-white">
                  <CardHeader className="pb-2">
                    <CardDescription className="text-white/60 text-xs">Lifetime Spent</CardDescription>
                    <CardTitle className="text-2xl font-extrabold">{Math.round(lifetimeSpent).toLocaleString()}</CardTitle>
                  </CardHeader>
                </Card>
                <Card className="border-white/12 bg-[#1B1035] text-white">
                  <CardHeader className="pb-2">
                    <CardDescription className="text-white/60 text-xs">Active License Keys</CardDescription>
                    <CardTitle className="text-2xl font-extrabold">{counts.licenseCount}</CardTitle>
                  </CardHeader>
                </Card>
                <Card className="border-white/12 bg-[#1B1035] text-white">
                  <CardHeader className="pb-2">
                    <CardDescription className="text-white/60 text-xs">CVs &amp; Simulations</CardDescription>
                    <CardTitle className="text-2xl font-extrabold">{counts.cvCount + counts.simCount}</CardTitle>
                  </CardHeader>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card className="border-white/12 bg-[#1B1035] text-white">
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-[#C9B5FF]" />
                      Credit Usage Breakdown (Pie Chart)
                    </CardTitle>
                    <CardDescription className="text-xs text-white/55">
                      Share of credits spent across Desktop Assistant, Chrome Extension, CV Foundry &amp; Simulations
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <UsagePieChart data={pieData} emptyLabel="Run any tool to populate your usage pie chart" />
                  </CardContent>
                </Card>

                <Card className="border-white/12 bg-[#1B1035] text-white">
                  <CardHeader>
                    <CardTitle className="text-sm">7-Day Usage &amp; Top-Up Trend</CardTitle>
                    <CardDescription className="text-xs text-white/55">
                      Daily credits consumed vs. credits added to your unified wallet
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <UsageBarGraph data={barData} />
                  </CardContent>
                </Card>
              </div>

              {licenses[0] && (
                <Card className="border-[#C9B5FF]/30 bg-[#1B1035] text-white">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between gap-4">
                    <div>
                      <CardTitle className="text-sm">Your Active License Key (Visible &amp; Copyable Anytime)</CardTitle>
                      <CardDescription className="text-xs text-white/60">
                        Paste this key into the Desktop Assistant and Chrome Extension to sync your wallet.
                      </CardDescription>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => copyKey(licenses[0].signedKey, licenses[0].licenseId)}
                      className="bg-[#C9B5FF] text-[#1B1035] hover:bg-white font-bold cursor-pointer"
                    >
                      {copiedKeyId === licenses[0].licenseId ? <Check className="h-3.5 w-3.5 mr-1.5" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
                      {copiedKeyId === licenses[0].licenseId ? "Copied" : "Copy Key"}
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <div className="rounded-lg bg-black/40 border border-white/12 p-3 font-mono text-[11px] text-[#C9B5FF] break-all select-all">
                      {licenses[0].signedKey}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {/* MY LICENSE KEYS TAB (NOT HIDDEN, COPY ANYTIME) */}
          {activeTab === "keys" && (
            <div className="space-y-5">
              <Card className="border-white/12 bg-[#1B1035] text-white">
                <CardHeader>
                  <CardTitle className="text-sm">Generate / Bind New License Key</CardTitle>
                  <CardDescription className="text-xs text-white/60">
                    Leave Machine ID blank for Chrome Extension / universal use, or paste your Windows HWID to bind to your PC.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col sm:flex-row gap-3">
                  <Input
                    value={hwidInput}
                    onChange={(e) => setHwidInput(e.target.value)}
                    placeholder="Optional Windows HWID (e.g. HWID-XXXX-XXXX)"
                    className="bg-black/30 border-white/15 text-white font-mono text-xs"
                  />
                  <Button
                    onClick={handleGenerateKey}
                    disabled={keyBusy}
                    className="bg-[#C9B5FF] text-[#1B1035] hover:bg-white font-bold cursor-pointer shrink-0"
                  >
                    {keyBusy ? "Generating…" : "Generate Key"}
                  </Button>
                </CardContent>
              </Card>

              <div className="space-y-3">
                {licenses.length === 0 ? (
                  <Card className="border-white/12 bg-[#1B1035] text-white p-8 text-center text-xs text-white/60">
                    No keys yet. Click <strong>Generate Key</strong> above or buy a credit plan with Paystack.
                  </Card>
                ) : (
                  licenses.map((lic) => (
                    <Card key={lic.licenseId} className="border-white/12 bg-[#1B1035] text-white">
                      <CardHeader className="pb-2 flex flex-row items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge className="bg-[#2A1650] text-[#C9B5FF] uppercase text-[10px]">{lic.planTier}</Badge>
                          <Badge className={lic.status === "active" ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"}>
                            {lic.status}
                          </Badge>
                          <span className="text-xs text-white/65">
                            {Math.round(lic.creditsAllocated).toLocaleString()} credits · {lic.machineId || "Universal / Extension"}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => copyKey(lic.signedKey, lic.licenseId)}
                          className="bg-white text-[#120A24] hover:bg-white/90 font-bold cursor-pointer"
                        >
                          {copiedKeyId === lic.licenseId ? <Check className="h-3.5 w-3.5 mr-1.5" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
                          {copiedKeyId === lic.licenseId ? "Copied!" : "Copy Key"}
                        </Button>
                      </CardHeader>
                      <CardContent>
                        <div className="rounded-lg bg-black/40 border border-white/10 p-3 font-mono text-[11px] text-white/90 break-all select-all">
                          {lic.signedKey}
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}

          {/* PAYSTACK CREDIT PLANS TAB */}
          {activeTab === "billing" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {CREDIT_PLANS.map((plan) => (
                  <Card
                    key={plan.id}
                    className={`border bg-[#1B1035] text-white flex flex-col justify-between ${
                      plan.popular ? "border-[#C9B5FF]" : "border-white/12"
                    }`}
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{plan.name}</CardTitle>
                        {plan.popular && <Badge className="bg-[#C9B5FF] text-[#1B1035] font-bold">Popular</Badge>}
                      </div>
                      <div className="pt-2">
                        <span className="text-3xl font-extrabold">₦{plan.priceNgn.toLocaleString()}</span>
                        <span className="text-xs text-white/60 ml-2">one-time</span>
                      </div>
                      <CardDescription className="text-xs text-[#C9B5FF] font-semibold pt-1">
                        {plan.credits.toLocaleString()} Unified Credits + Copyable License Key
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-xs text-white/70">{plan.desc}</p>
                      <Button
                        onClick={() => handleStartPaystack(plan.id)}
                        disabled={payBusy}
                        className="w-full bg-[#C9B5FF] text-[#1B1035] hover:bg-white font-bold cursor-pointer"
                      >
                        <CreditCard className="h-4 w-4 mr-2" />
                        Pay with Paystack
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {pendingSandbox && (
                <Card className="border-emerald-400/40 bg-emerald-500/10 text-white">
                  <CardHeader>
                    <CardTitle className="text-sm text-emerald-200">Paystack Sandbox Checkout Ready</CardTitle>
                    <CardDescription className="text-xs text-white/75">
                      Reference: <span className="font-mono">{pendingSandbox.reference}</span> · {pendingSandbox.planName} (₦{pendingSandbox.amountNgn.toLocaleString()} → {pendingSandbox.credits.toLocaleString()} credits)
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex gap-3">
                    <Button
                      onClick={() => verifyPaystackRef(pendingSandbox.reference)}
                      disabled={payBusy}
                      className="bg-emerald-400 text-[#09090b] hover:bg-emerald-300 font-bold cursor-pointer"
                    >
                      Complete Paystack Payment &amp; Issue Key
                    </Button>
                    <Button variant="ghost" onClick={() => setPendingSandbox(null)} className="text-white/70">
                      Cancel
                    </Button>
                  </CardContent>
                </Card>
              )}

              {payMsg && (
                <div className="rounded-lg border border-[#C9B5FF]/35 bg-[#2A1650] px-4 py-3 text-xs text-white">
                  {payMsg}
                </div>
              )}
            </div>
          )}

          {/* CV FOUNDRY TAB */}
          {activeTab === "cv" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-5">
                <Card className="border-white/12 bg-[#1B1035] text-white">
                  <CardHeader>
                    <CardTitle className="text-sm">1. Base Master CV (Free)</CardTitle>
                    <CardDescription className="text-xs text-white/60">Auto-syncs to Desktop Assistant &amp; Chrome Extension</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleUploadBaseCv} className="space-y-3">
                      <Input
                        value={cvTitle}
                        onChange={(e) => setCvTitle(e.target.value)}
                        placeholder="CV Title"
                        className="bg-black/30 border-white/15 text-white text-xs"
                      />
                      <Textarea
                        rows={5}
                        value={rawCvText}
                        onChange={(e) => setRawCvText(e.target.value)}
                        placeholder="Paste your current CV / resume text…"
                        className="bg-black/30 border-white/15 text-white text-xs"
                      />
                      <Button type="submit" disabled={cvBusy} className="bg-white text-[#120A24] hover:bg-white/90 font-bold text-xs cursor-pointer">
                        Save Base CV (Free)
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card className="border-white/12 bg-[#1B1035] text-white">
                  <CardHeader>
                    <CardTitle className="text-sm">2. Tailor to Job Description (500 cr)</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {cvs.length > 0 && (
                      <select
                        value={selectedCvId}
                        onChange={(e) => {
                          setSelectedCvId(e.target.value);
                          const f = cvs.find((c) => c.id === e.target.value);
                          if (f) setActiveCvPreview(f);
                        }}
                        className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
                      >
                        {cvs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} {c.atsScore ? `(ATS ${c.atsScore}%)` : "(Master)"}
                          </option>
                        ))}
                      </select>
                    )}
                    <Textarea
                      rows={5}
                      value={targetJd}
                      onChange={(e) => setTargetJd(e.target.value)}
                      placeholder="Paste target Job Description…"
                      className="bg-black/30 border-white/15 text-white text-xs"
                    />
                    <Button onClick={handleTailorCv} disabled={cvBusy} className="bg-[#C9B5FF] text-[#1B1035] hover:bg-white font-bold text-xs cursor-pointer">
                      {cvBusy ? "Tailoring…" : "Tailor CV & Compute ATS Score"}
                    </Button>
                    {cvMessage && <p className="text-xs text-[#C9B5FF]">{cvMessage}</p>}
                  </CardContent>
                </Card>
              </div>

              <Card className="border-white/12 bg-[#1B1035] text-white">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-sm">ATS Preview &amp; Export</CardTitle>
                  {activeCvPreview && (
                    <Button size="sm" onClick={exportCvPrint} className="bg-white text-[#120A24] hover:bg-white/90 font-bold text-xs cursor-pointer">
                      <Download className="h-3.5 w-3.5 mr-1.5" /> Export PDF
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {activeCvPreview ? (
                    <pre className="whitespace-pre-wrap rounded-lg bg-black/30 border border-white/10 p-3.5 text-xs leading-relaxed max-h-[460px] overflow-y-auto font-sans">
                      {activeCvPreview.structuredJson}
                    </pre>
                  ) : (
                    <div className="text-xs text-white/50 py-16 text-center">Save or tailor a CV to preview and export.</div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* AI SIMULATION TAB */}
          {activeTab === "simulation" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="border-white/12 bg-[#1B1035] text-white">
                <CardHeader>
                  <CardTitle className="text-sm">Practice Studio</CardTitle>
                  <CardDescription className="text-xs text-white/60">150 credits/min (75 cr per 30s tick)</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <select value={simMode} onChange={(e) => setSimMode(e.target.value as any)} className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white">
                    <option value="mixed">Mixed (HR + Hiring Manager)</option>
                    <option value="behavioral">Behavioral (STAR)</option>
                    <option value="technical">Technical / Role-Specific</option>
                  </select>
                  <select value={simDifficulty} onChange={(e) => setSimDifficulty(e.target.value as any)} className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white">
                    <option value="junior">Junior</option>
                    <option value="mid">Mid-Level</option>
                    <option value="senior">Senior / Lead</option>
                  </select>
                  <div className="flex gap-2">
                    {!simId ? (
                      <Button onClick={startSimulation} disabled={simBusy} className="flex-1 bg-[#C9B5FF] text-[#1B1035] hover:bg-white font-bold text-xs cursor-pointer">
                        <Play className="h-3.5 w-3.5 mr-1.5" /> Start
                      </Button>
                    ) : (
                      <Button onClick={() => endSimulation()} disabled={simBusy} className="flex-1 bg-red-500 text-white hover:bg-red-600 font-bold text-xs cursor-pointer">
                        <Square className="h-3.5 w-3.5 mr-1.5" /> End &amp; Score
                      </Button>
                    )}
                    <Button variant="outline" onClick={toggleCamera} className="border-white/15 bg-white/5 text-white cursor-pointer">
                      {camActive ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                    </Button>
                  </div>
                  {camActive && <video ref={videoRef} autoPlay muted playsInline className="w-full rounded-lg bg-black aspect-video object-cover" />}
                  {simError && <p className="text-xs text-red-300">{simError}</p>}
                </CardContent>
              </Card>

              <Card className="lg:col-span-2 border-white/12 bg-[#1B1035] text-white flex flex-col">
                <CardHeader>
                  <CardTitle className="text-sm">Live Voice &amp; Transcript</CardTitle>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col gap-3">
                  <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[320px]">
                    {simTurns.map((t, i) => (
                      <div key={i} className={`rounded-lg p-3 text-xs ${t.role === "assistant" ? "bg-[#2A1650] border border-[#C9B5FF]/25" : "bg-white/10 ml-8"}`}>
                        <div className="text-[10px] uppercase text-[#C9B5FF] mb-1">{t.role === "assistant" ? "AI Interviewer" : "You"}</div>
                        {t.content}
                      </div>
                    ))}
                  </div>
                  {simId && (
                    <form onSubmit={(e) => { e.preventDefault(); sendSimulationAnswer(simInput); }} className="flex gap-2">
                      <Button type="button" onClick={toggleMic} className={micActive ? "bg-red-500 text-white" : "bg-white/10 text-white"}>
                        {micActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      </Button>
                      <Input value={simInput} onChange={(e) => setSimInput(e.target.value)} placeholder="Speak or type your answer…" className="bg-black/30 border-white/15 text-white text-xs" />
                      <Button type="submit" disabled={simBusy || !simInput.trim()} className="bg-white text-[#120A24] font-bold text-xs cursor-pointer">
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </form>
                  )}
                  {simReport && (
                    <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-emerald-200">
                        <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Scorecard</span>
                        <span className="text-base text-white">{simReport.overallScore}/100</span>
                      </div>
                      <p className="text-white/85">{simReport.summary}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* USAGE LEDGER TAB */}
          {activeTab === "ledger" && (
            <Card className="border-white/12 bg-[#1B1035] text-white">
              <CardHeader>
                <CardTitle className="text-sm">Immutable Credit Ledger</CardTitle>
                <CardDescription className="text-xs text-white/60">Every top-up, tool run, and refund across all platforms</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10">
                      <TableHead className="text-white/60 text-xs">Feature</TableHead>
                      <TableHead className="text-white/60 text-xs">Delta</TableHead>
                      <TableHead className="text-white/60 text-xs">Balance After</TableHead>
                      <TableHead className="text-white/60 text-xs">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((tx) => (
                      <TableRow key={tx.id} className="border-white/5">
                        <TableCell className="text-xs font-medium">{formatFeatureLabel(tx.feature)}</TableCell>
                        <TableCell className={`text-xs font-bold ${tx.amount >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                          {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                        </TableCell>
                        <TableCell className="text-xs">{tx.balanceAfter}</TableCell>
                        <TableCell className="text-xs text-white/60">{new Date(tx.createdAtUtc).toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
