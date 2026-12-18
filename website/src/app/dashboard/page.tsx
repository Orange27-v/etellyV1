"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  CreditCard,
  Download,
  FileText,
  HelpCircle,
  History,
  KeyRound,
  Laptop,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Play,
  Search,
  Send,
  Settings,
  Smartphone,
  Sparkles,
  Square,
  Upload,
  User,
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
  ActivityHeatmap,
  AreaTrendChart,
  SemiCircleGauge,
  UsageBarGraph,
  UsagePieChart,
  formatFeatureLabel,
  pickSliceColor,
} from "@/components/ui/usage-charts";
import { API_BASE } from "@/lib/utils";
import { SUPPORTED_CV_ACCEPT, parseCvFile } from "@/lib/cv-file-parser";
import { MeraInterviewStudio } from "@/components/mera-interview-studio";

type UserProfile = { id: string; email: string; fullName: string; avatarUrl?: string | null };
type UserNavTab =
  | "overview"
  | "cv"
  | "simulation"
  | "keys"
  | "billing"
  | "ledger"
  | "apps"
  | "profile"
  | "help";
type AuthMode = "login" | "register" | "key";

type UserLicense = {
  licenseId: string;
  planTier: string;
  creditsAllocated: number;
  machineId?: string | null;
  signedKey: string;
  status: string;
  createdAtUtc: string;
  keyName?: string | null;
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
  const [googleClientId, setGoogleClientId] = useState(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""
  );
  const [googleReady, setGoogleReady] = useState(false);
  const [backendOffline, setBackendOffline] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  // Sidebar & navigation
  const [activeTab, setActiveTab] = useState<UserNavTab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [ledgerFilter, setLedgerFilter] = useState<"all" | "spent" | "added">("all");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [profileMenuOpen]);

  // Analytics + Licenses + Ledger
  const [licenses, setLicenses] = useState<UserLicense[]>([]);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [keyNameInput, setKeyNameInput] = useState("");
  const [hwidInput, setHwidInput] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [editingKeyId, setEditingKeyId] = useState<string | null>(null);
  const [editingKeyName, setEditingKeyName] = useState("");
  const [transactions, setTransactions] = useState<TxItem[]>([]);
  const [featureUsage, setFeatureUsage] = useState<{ feature: string; spent: number; runs: number }[]>([]);
  const [dailyUsage, setDailyUsage] = useState<{ day: string; spent: number; added: number }[]>([]);
  const [counts, setCounts] = useState({ cvCount: 0, simCount: 0, licenseCount: 0 });

  // Paystack checkout state
  const [payBusy, setPayBusy] = useState(false);
  const [payMsg, setPayMsg] = useState("");
  const [customCreditsInput, setCustomCreditsInput] = useState("5000");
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
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [uploadedFileFormat, setUploadedFileFormat] = useState("");
  const [cvParsing, setCvParsing] = useState(false);
  const [cvDragging, setCvDragging] = useState(false);
  const [showManualPaste, setShowManualPaste] = useState(false);
  const cvFileInputRef = useRef<HTMLInputElement | null>(null);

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

  async function apiCall(path: string, init?: RequestInit, tokenOverride?: string) {
    const headers: Record<string, string> = { ...(init?.headers as Record<string, string>) };
    const tok = tokenOverride || accessToken;
    if (tok) headers.Authorization = `Bearer ${tok}`;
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

  async function loadAllData(tokenOverride?: string) {
    const [licRes, cvRes, txRes, anRes] = await Promise.all([
      apiCall("/api/user/licenses", undefined, tokenOverride),
      apiCall("/api/cv-foundry/list", undefined, tokenOverride),
      apiCall("/api/wallet/transactions?limit=50", undefined, tokenOverride),
      apiCall("/api/user/analytics", undefined, tokenOverride),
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

  async function fetchAuthConfig() {
    setBackendOffline(false);
    setAuthError("");
    try {
      const r = await fetch(`${API_BASE}/api/auth/config`, { cache: "no-store" });
      if (!r.ok) {
        setBackendOffline(true);
        setAuthError("Backend API is not responding on port 5000. Start EtellyAI.Api and click Retry.");
        return;
      }
      const cfg = await r.json().catch(() => null);
      if (cfg?.googleClientId) {
        setGoogleClientId(cfg.googleClientId);
      } else {
        setAuthError("Google Client ID is not configured on the backend.");
      }
    } catch {
      setBackendOffline(true);
      setAuthError("Cannot reach EtellyAI backend API on port 5000. Start EtellyAI.Api and click Retry.");
    }
  }

  useEffect(() => {
    (async () => {
      try {
        await fetchAuthConfig();

        const res = await apiCall("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
          setBalance(data.wallet?.balance ?? 0);
          setLifetimeSpent(data.wallet?.lifetimeSpent ?? 0);
          await loadAllData();

          const params = new URLSearchParams(window.location.search);
          const requestedTab = params.get("tab") as UserNavTab | null;
          if (
            requestedTab &&
            ["overview", "cv", "simulation", "keys", "billing", "ledger", "apps", "profile", "help"].includes(
              requestedTab
            )
          ) {
            setActiveTab(requestedTab);
          }
          const psRef = params.get("reference") || params.get("trxref");
          if (psRef) {
            window.location.href = `/payment/success?reference=${encodeURIComponent(psRef)}`;
            return;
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
        await loadAllData(data.accessToken || undefined);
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
      setGoogleReady(true);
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
    script.onerror = () => {
      setAuthError("Could not load Google Sign-In script. Check your internet connection or disable ad-blockers for localhost.");
    };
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

  function maskLicenseKey(key: string): string {
    if (!key) return "****";
    const visible = key.slice(0, Math.min(10, Math.max(4, Math.floor(key.length / 4))));
    return `${visible}****************`;
  }

  async function handleGenerateKey() {
    setKeyBusy(true);
    try {
      const res = await apiCall("/api/user/licenses/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machineId: hwidInput.trim() || null,
          keyName: keyNameInput.trim() || null,
        }),
      });
      if (res.ok) {
        setHwidInput("");
        setKeyNameInput("");
        await loadAllData();
      }
    } finally {
      setKeyBusy(false);
    }
  }

  async function handleRenameKey(licenseId: string) {
    const clean = editingKeyName.trim();
    if (!clean) return;
    setKeyBusy(true);
    try {
      const res = await apiCall(`/api/user/licenses/${encodeURIComponent(licenseId)}/name`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyName: clean }),
      });
      if (res.ok) {
        setEditingKeyId(null);
        setEditingKeyName("");
        await loadAllData();
      }
    } finally {
      setKeyBusy(false);
    }
  }

  async function handleStartPaystack(planTier: string, customCredits?: number) {
    setPayBusy(true);
    setPayMsg("");
    setPendingSandbox(null);
    try {
      if (planTier === "custom") {
        const amt = Math.round(Number(customCredits || 0));
        if (!Number.isFinite(amt) || amt < 5000) {
          throw new Error("Minimum custom top-up is 5,000 credits (₦5,000).");
        }
      }
      const res = await apiCall("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planTier,
          customCredits: planTier === "custom" ? Math.round(Number(customCredits)) : null,
          callbackUrl: `${window.location.origin}/payment/success`,
          cancelUrl: `${window.location.origin}/payment/failed?reason=Payment+was+cancelled.`,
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

  async function handleCvFileSelect(file: File | null) {
    if (!file) return;
    setCvParsing(true);
    setCvMessage("");
    try {
      const parsed = await parseCvFile(file);
      setRawCvText(parsed.text);
      setCvTitle(parsed.suggestedTitle);
      setUploadedFileName(parsed.fileName);
      setUploadedFileFormat(parsed.format);
      setCvMessage(`Loaded ${parsed.fileName} (${parsed.format}). Click "Save CV" to store it for free.`);
    } catch (err: any) {
      setUploadedFileName("");
      setUploadedFileFormat("");
      setCvMessage(err.message || "Could not read that file. Try PDF, DOCX, TXT, or paste your CV text.");
    } finally {
      setCvParsing(false);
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
      setCvMessage("CV saved for free and synced across Desktop Assistant & Chrome Extension.");
      setRawCvText("");
      setUploadedFileName("");
      setUploadedFileFormat("");
      setShowManualPaste(false);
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
                <div className={googleReady ? "flex justify-center min-h-[44px]" : "hidden"}>
                  <div ref={googleBtnRef} />
                </div>

                {!googleReady && (
                  <button
                    type="button"
                    onClick={() => fetchAuthConfig()}
                    className="w-full flex items-center justify-center gap-3 rounded-[8px] border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink shadow-1 hover:bg-surface-2 cursor-pointer transition"
                  >
                    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
                      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
                      <path fill="#FBBC05" d="M5.28 14.29A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z" />
                      <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76z" />
                    </svg>
                    <span>{backendOffline ? "Retry Google Sign-In" : "Continue with Google"}</span>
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
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "cv", label: "CV Builder", icon: FileText },
    { id: "simulation", label: "Mock Interviews", icon: Mic },
    { id: "keys", label: "License Keys", icon: KeyRound },
    { id: "billing", label: "Credits & Billing", icon: CreditCard },
    { id: "ledger", label: "Usage History", icon: History },
    { id: "apps", label: "Downloads", icon: Laptop },
    { id: "profile", label: "Account", icon: User },
    { id: "help", label: "Help Center", icon: HelpCircle },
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

  const trendData = dailyUsage.map((d) => ({
    label: d.day,
    value: d.spent,
  }));

  const initials = (user.fullName || user.email || "U").slice(0, 2).toUpperCase();
  const firstName = (user.fullName || user.email || "there").split(/\s+|@/)[0];
  const hourNow = new Date().getHours();
  const greeting =
    hourNow < 12 ? "Good Morning" : hourNow < 18 ? "Good Afternoon" : "Good Evening";

  const filteredTransactions = searchQuery.trim()
    ? transactions.filter((t) =>
        formatFeatureLabel(t.feature).toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : transactions;

  const ledgerTransactions = filteredTransactions.filter((t) => {
    if (ledgerFilter === "spent") return t.amount < 0;
    if (ledgerFilter === "added") return t.amount > 0;
    return true;
  });

  const totalCreditsAdded = transactions.reduce(
    (sum, t) => (t.amount > 0 ? sum + t.amount : sum),
    0
  );
  const totalFeatureRuns =
    featureUsage.reduce((sum, f) => sum + (f.runs || 0), 0) ||
    transactions.filter((t) => t.amount < 0).length;
  const topToolEntry = featureUsage.reduce<{ feature: string; spent: number } | null>(
    (best, f) => (!best || f.spent > best.spent ? f : best),
    null
  );

  function exportLedgerCsv() {
    const header = "Feature,Delta,Balance After,Date\n";
    const rows = ledgerTransactions
      .map(
        (tx) =>
          `"${formatFeatureLabel(tx.feature).replace(/"/g, '""')}",${tx.amount},${tx.balanceAfter},"${new Date(tx.createdAtUtc).toISOString()}"`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "etellyai-usage-history.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#F8F7FC] text-[#2A1650] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#2A1650]/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* CRISP WHITE EXECUTIVE SIDEBAR */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col border-r border-[#2A1650]/10 bg-white transition-all duration-200 ${
          sidebarCollapsed ? "w-[74px]" : "w-[248px]"
        } ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="h-[72px] px-4 flex items-center justify-between border-b border-[#2A1650]/8">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <BrandMark className="h-7 w-7 shrink-0" />
            {!sidebarCollapsed && (
              <span className="text-[17px] font-bold tracking-tight text-[#2A1650] truncate">
                EtellyAI
              </span>
            )}
          </Link>
          <button
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-[#7B718F] hover:text-[#2A1650] hover:bg-[#F6F3FC] cursor-pointer transition-colors"
            title="Toggle Sidebar"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#7B718F] hover:text-[#2A1650]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-[13px] font-medium cursor-pointer transition-all ${
                  active
                    ? "bg-[#2A1650] text-white shadow-[0_4px_12px_rgba(42,22,80,0.18)]"
                    : "text-[#54486B] hover:bg-[#F6F3FC] hover:text-[#2A1650]"
                }`}
                title={item.label}
              >
                <Icon className={`h-[17px] w-[17px] shrink-0 ${active ? "text-white" : "text-[#7B718F]"}`} />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 space-y-3 border-t border-[#2A1650]/8">
          {!sidebarCollapsed && (
            <div className="rounded-[14px] bg-[#F6F3FC] border border-[#2A1650]/8 p-4 text-center">
              <img
                src="/images/dashboard-hero-monoline.svg"
                alt="Top up EtellyAI credits"
                className="mx-auto h-24 w-auto object-contain mb-2"
              />
              <div className="text-[13px] font-bold text-[#2A1650]">Top Up Credits</div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#7B718F]">
                Balance: <span className="font-semibold text-[#2A1650]">{Math.round(balance).toLocaleString()} cr</span> across Desktop, Extension &amp; Web.
              </p>
              <button
                onClick={() => setActiveTab("billing")}
                className="mt-3 w-full rounded-[8px] bg-[#2A1650] text-white py-2 text-xs font-semibold hover:bg-[#3a206b] transition-colors cursor-pointer"
              >
                Upgrade Now
              </button>
            </div>
          )}
          <Button
            variant="ghost"
            onClick={handleLogout}
            className="w-full justify-start gap-2.5 text-[13px] font-medium text-[#54486B] hover:text-[#2A1650] hover:bg-[#F6F3FC] cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0 text-[#7B718F]" />
            {!sidebarCollapsed && <span>Sign out</span>}
          </Button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOP EXECUTIVE HEADER */}
        <header className="h-[72px] border-b border-[#2A1650]/8 bg-white/95 backdrop-blur px-5 lg:px-7 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#2A1650]/12 text-[#2A1650] hover:bg-[#F6F3FC]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[18px] sm:text-[20px] font-bold tracking-tight text-[#2A1650] truncate">
                {activeTab === "overview"
                  ? `${greeting}, ${firstName}!`
                  : navItems.find((n) => n.id === activeTab)?.label}
              </h1>
              <p className="text-[11px] text-[#7B718F] truncate">
                Web · Desktop Assistant · Chrome Extension
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Search Pill */}
            <div className="relative hidden md:block w-56 lg:w-64">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search activity or tools..."
                className="h-9 rounded-full bg-[#F6F3FC] border-[#2A1650]/10 pl-3.5 pr-9 text-xs text-[#2A1650] placeholder:text-[#7B718F] focus-visible:ring-[#7B57E0]"
              />
              <Search className="h-3.5 w-3.5 text-[#7B718F] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              onClick={() => setActiveTab("ledger")}
              className="h-9 w-9 rounded-full bg-[#F6F3FC] border border-[#2A1650]/8 flex items-center justify-center text-[#54486B] hover:text-[#2A1650] hover:bg-[#EDE6FA] transition-colors cursor-pointer"
              title="Recent Activity & Ledger"
            >
              <Bell className="h-4 w-4" />
            </button>

            <button
              onClick={() => setActiveTab("keys")}
              className="h-9 w-9 rounded-full bg-[#F6F3FC] border border-[#2A1650]/8 flex items-center justify-center text-[#54486B] hover:text-[#2A1650] hover:bg-[#EDE6FA] transition-colors cursor-pointer"
              title="License Keys & Sync"
            >
              <Settings className="h-4 w-4" />
            </button>

            <div className="relative pl-1" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 hover:bg-[#F6F3FC] transition-colors cursor-pointer"
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
              >
                <Avatar className="h-9 w-9 border border-[#2A1650]/12">
                  <AvatarFallback className="bg-[#2A1650] text-white text-xs font-bold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-xs font-semibold text-[#2A1650] max-w-[130px] truncate">
                    {user.fullName}
                  </div>
                  <div className="text-[10px] text-[#7B718F]">
                    {Math.round(balance).toLocaleString()} cr · Member
                  </div>
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#7B718F] transition-transform ${
                    profileMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-[14px] border border-[#2A1650]/10 bg-white p-1.5 shadow-[0_12px_32px_rgba(42,22,80,0.12)] z-50"
                >
                  <div className="px-3 py-2 border-b border-[#2A1650]/8 mb-1">
                    <div className="text-xs font-bold text-[#2A1650] truncate">{user.fullName}</div>
                    <div className="text-[11px] text-[#7B718F] truncate">{user.email}</div>
                  </div>
                  {[
                    { tab: "profile" as UserNavTab, label: "Account", icon: User },
                    { tab: "keys" as UserNavTab, label: "License Keys", icon: KeyRound },
                    { tab: "billing" as UserNavTab, label: "Credits & Billing", icon: CreditCard },
                    { tab: "ledger" as UserNavTab, label: "Usage History", icon: History },
                    { tab: "apps" as UserNavTab, label: "Downloads", icon: Laptop },
                    { tab: "help" as UserNavTab, label: "Help Center", icon: HelpCircle },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.tab}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setActiveTab(item.tab);
                          setProfileMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 rounded-[9px] px-3 py-2 text-xs font-medium text-[#54486B] hover:bg-[#F6F3FC] hover:text-[#2A1650] transition-colors cursor-pointer text-left"
                      >
                        <Icon className="h-3.5 w-3.5 text-[#7B718F]" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                  <div className="my-1 border-t border-[#2A1650]/8" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      handleLogout();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-[9px] px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-7 max-w-[1440px] w-full mx-auto space-y-6">
          {/* OVERVIEW & ANALYTICS TAB (EDUVA 3-ZONE WHITE-SURFACE LAYOUT) */}
          {activeTab === "overview" && (
            <div className="flex flex-col xl:flex-row gap-5 items-start">
              {/* LEFT + CENTER MAIN ANALYTICS COLUMN */}
              <div className="flex-1 min-w-0 w-full space-y-5">
                {/* WELCOME ILLUSTRATION BANNER (MONOLINE STYLE) */}
                <div className="rounded-[16px] bg-white border border-[#2A1650]/8 p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <div className="space-y-2.5 text-center sm:text-left">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F3FC] px-3 py-1 text-[11px] font-semibold text-[#7B57E0]">
                      <Sparkles className="h-3.5 w-3.5" /> Ready for your next interview
                    </span>
                    <h2 className="text-lg sm:text-xl font-bold text-[#2A1650] tracking-tight">
                      Prepare smarter with your unified workspace
                    </h2>
                    <p className="text-xs text-[#54486B] max-w-md leading-relaxed">
                      Upload your CV once in PDF or Word format, practice live with AI, and keep your credits synced across Desktop and Chrome.
                    </p>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
                      <Button
                        size="sm"
                        onClick={() => setActiveTab("cv")}
                        className="bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold text-xs cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5 mr-1.5" /> Upload CV
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveTab("simulation")}
                        className="border-[#2A1650]/15 bg-[#F6F3FC] text-[#2A1650] hover:bg-[#EDE6FA] font-semibold text-xs cursor-pointer"
                      >
                        <Mic className="h-3.5 w-3.5 mr-1.5" /> Start Practice
                      </Button>
                    </div>
                  </div>
                  <img
                    src="/images/dashboard-hero-monoline.svg"
                    alt="Candidate preparing with EtellyAI"
                    className="h-36 sm:h-40 w-auto shrink-0 object-contain"
                  />
                </div>

                {/* TOP 3 COMPACT KPI CARDS */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-[14px] bg-white border border-[#2A1650]/8 p-4 flex items-center gap-3.5 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                    <div className="h-11 w-11 rounded-[10px] bg-[#F6F3FC] text-[#7B57E0] flex items-center justify-center shrink-0">
                      <Wallet className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#7B718F]">Available Credits</div>
                      <div className="text-[22px] font-extrabold text-[#2A1650] leading-tight">
                        {Math.round(balance).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[14px] bg-white border border-[#2A1650]/8 p-4 flex items-center gap-3.5 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                    <div className="h-11 w-11 rounded-[10px] bg-[#F6F3FC] text-[#2A1650] flex items-center justify-center shrink-0">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#7B718F]">Lifetime Spent</div>
                      <div className="text-[22px] font-extrabold text-[#2A1650] leading-tight">
                        {Math.round(lifetimeSpent).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[14px] bg-white border border-[#2A1650]/8 p-4 flex items-center gap-3.5 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                    <div className="h-11 w-11 rounded-[10px] bg-[#F6F3FC] text-[#7B57E0] flex items-center justify-center shrink-0">
                      <KeyRound className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#7B718F]">Keys · CVs &amp; Sims</div>
                      <div className="text-[22px] font-extrabold text-[#2A1650] leading-tight">
                        {counts.licenseCount} · {counts.cvCount + counts.simCount}
                      </div>
                    </div>
                  </div>
                </div>

                {/* ROW 2: CREDIT USAGE BAR CHART + USAGE TRENDS AREA CHART */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <Card className="rounded-[14px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                      <div>
                        <CardTitle className="text-sm font-bold text-[#2A1650]">Credit Usage</CardTitle>
                        <CardDescription className="text-[11px] text-[#7B718F] mt-0.5">
                          Daily spent vs. credits added
                        </CardDescription>
                      </div>
                      <span className="rounded-full bg-[#F6F3FC] border border-[#2A1650]/8 px-2.5 py-1 text-[10px] font-semibold text-[#54486B]">
                        Last 7 Days
                      </span>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="text-2xl font-extrabold text-[#2A1650]">
                        {Math.round(balance).toLocaleString()}{" "}
                        <span className="text-xs font-medium text-[#7B718F]">cr available</span>
                      </div>
                      <UsageBarGraph data={barData} theme="light" />
                    </CardContent>
                  </Card>

                  <Card className="rounded-[14px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                      <div>
                        <CardTitle className="text-sm font-bold text-[#2A1650]">Usage Trends</CardTitle>
                        <CardDescription className="text-[11px] text-[#7B718F] mt-0.5">
                          Total credits consumed across tools
                        </CardDescription>
                      </div>
                      <span className="rounded-full bg-[#F6F3FC] border border-[#2A1650]/8 px-2.5 py-1 text-[10px] font-semibold text-[#54486B]">
                        Last 7 Days
                      </span>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl font-extrabold text-[#2A1650]">
                          {Math.round(lifetimeSpent).toLocaleString()}
                        </span>
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Unified Wallet
                        </span>
                      </div>
                      <AreaTrendChart data={trendData} />
                    </CardContent>
                  </Card>
                </div>

                {/* ROW 3: SEMI-CIRCLE TOOL BREAKDOWN + WEEKLY ACTIVITY HEATMAP */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <Card className="rounded-[14px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                      <div>
                        <CardTitle className="text-sm font-bold text-[#2A1650]">Tool Breakdown</CardTitle>
                        <CardDescription className="text-[11px] text-[#7B718F] mt-0.5">
                          Share of credits spent per tool
                        </CardDescription>
                      </div>
                      <span className="rounded-full bg-[#F6F3FC] border border-[#2A1650]/8 px-2.5 py-1 text-[10px] font-semibold text-[#54486B]">
                        All Time
                      </span>
                    </CardHeader>
                    <CardContent>
                      <SemiCircleGauge
                        data={pieData}
                        centerLabel="Credits Used"
                        emptyLabel="Run any tool to see your live usage breakdown"
                      />
                    </CardContent>
                  </Card>

                  <Card className="rounded-[14px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                      <div>
                        <CardTitle className="text-sm font-bold text-[#2A1650]">Session Activity</CardTitle>
                        <CardDescription className="text-[11px] text-[#7B718F] mt-0.5">
                          Tool runs by day and time of day
                        </CardDescription>
                      </div>
                      <span className="rounded-full bg-[#F6F3FC] border border-[#2A1650]/8 px-2.5 py-1 text-[10px] font-semibold text-[#54486B]">
                        Last 7 Days
                      </span>
                    </CardHeader>
                    <CardContent>
                      <ActivityHeatmap
                        txTimestamps={transactions
                          .filter((t) => t.amount < 0)
                          .map((t) => t.createdAtUtc)}
                      />
                    </CardContent>
                  </Card>
                </div>
              </div>

              {/* RIGHT UTILITY RAIL (KEY COPY + QUICK LAUNCH + RECENT ACTIVITIES) */}
              <div className="w-full xl:w-[320px] shrink-0 space-y-5">
                {/* ACTIVE LICENSE KEY CARD (ALWAYS VISIBLE & COPYABLE) */}
                <Card className="rounded-[14px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <CardHeader className="pb-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm font-bold text-[#2A1650]">Active License Key</CardTitle>
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        {licenses[0] ? "Active" : "Not Issued"}
                      </span>
                    </div>
                    <CardDescription className="text-[11px] text-[#7B718F]">
                      Paste into Desktop Assistant or Chrome Extension anytime.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {licenses[0] ? (
                      <>
                        <div className="rounded-[10px] bg-[#F6F3FC] border border-[#2A1650]/10 p-3 font-mono text-xs text-[#2A1650] tracking-wider">
                          {maskLicenseKey(licenses[0].signedKey)}
                        </div>
                        <Button
                          size="sm"
                          onClick={() => copyKey(licenses[0].signedKey, licenses[0].licenseId)}
                          className="w-full bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold text-xs cursor-pointer"
                        >
                          {copiedKeyId === licenses[0].licenseId ? (
                            <Check className="h-3.5 w-3.5 mr-1.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 mr-1.5" />
                          )}
                          {copiedKeyId === licenses[0].licenseId ? "Copied to Clipboard" : "Copy License Key"}
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => setActiveTab("keys")}
                        className="w-full bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold text-xs cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5 mr-1.5" />
                        Generate License Key
                      </Button>
                    )}
                  </CardContent>
                </Card>

                {/* QUICK LAUNCH WORKSPACE TOOLS (EDUVA SCHEDULES STYLE) */}
                <Card className="rounded-[14px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-bold text-[#2A1650]">Quick Launch</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    <button
                      onClick={() => setActiveTab("simulation")}
                      className="w-full text-left rounded-[12px] bg-[#F6F3FC] hover:bg-[#EDE6FA] transition-colors p-3 flex items-center gap-3 cursor-pointer"
                    >
                      <div className="h-11 w-11 rounded-[10px] bg-[#2A1650] text-white flex flex-col items-center justify-center shrink-0">
                        <Mic className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#7B57E0]">
                            Practice
                          </span>
                          <span className="text-[10px] text-[#7B718F]">150 cr/min</span>
                        </div>
                        <div className="text-xs font-bold text-[#2A1650] truncate mt-1">
                          AI Interview Simulation
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-[#7B718F] shrink-0" />
                    </button>

                    <button
                      onClick={() => setActiveTab("cv")}
                      className="w-full text-left rounded-[12px] bg-[#F6F3FC] hover:bg-[#EDE6FA] transition-colors p-3 flex items-center gap-3 cursor-pointer"
                    >
                      <div className="h-11 w-11 rounded-[10px] bg-[#7B57E0] text-white flex flex-col items-center justify-center shrink-0">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#7B57E0]">
                            Resume
                          </span>
                          <span className="text-[10px] text-[#7B718F]">500 cr</span>
                        </div>
                        <div className="text-xs font-bold text-[#2A1650] truncate mt-1">
                          CV Foundry &amp; ATS Tailoring
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-[#7B718F] shrink-0" />
                    </button>

                    <Link
                      href="/download"
                      className="w-full text-left rounded-[12px] bg-[#F6F3FC] hover:bg-[#EDE6FA] transition-colors p-3 flex items-center gap-3"
                    >
                      <div className="h-11 w-11 rounded-[10px] bg-[#EDE6FA] text-[#2A1650] flex flex-col items-center justify-center shrink-0">
                        <Laptop className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#2A1650]">
                            Desktop
                          </span>
                          <span className="text-[10px] text-[#7B718F]">Windows App</span>
                        </div>
                        <div className="text-xs font-bold text-[#2A1650] truncate mt-1">
                          Download Desktop Assistant
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-[#7B718F] shrink-0" />
                    </Link>
                  </CardContent>
                </Card>

                {/* RECENT ACTIVITIES FEED (EDUVA STYLE) */}
                <Card className="rounded-[14px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
                    <CardTitle className="text-sm font-bold text-[#2A1650]">Recent Activities</CardTitle>
                    <button
                      onClick={() => setActiveTab("ledger")}
                      className="text-[11px] font-semibold text-[#7B57E0] hover:text-[#2A1650] cursor-pointer"
                    >
                      View all
                    </button>
                  </CardHeader>
                  <CardContent className="space-y-3.5">
                    {filteredTransactions.length === 0 ? (
                      <p className="text-xs text-[#7B718F] py-4 text-center">
                        No recent wallet activity yet.
                      </p>
                    ) : (
                      filteredTransactions.slice(0, 5).map((tx) => (
                        <div key={tx.id} className="flex items-start gap-3">
                          <div
                            className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                              tx.amount >= 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-[#F6F3FC] text-[#2A1650]"
                            }`}
                          >
                            <History className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-block rounded bg-[#F6F3FC] px-1.5 py-0.5 text-[10px] font-semibold text-[#54486B] truncate">
                                {formatFeatureLabel(tx.feature)}
                              </span>
                              <span
                                className={`text-xs font-bold shrink-0 ${
                                  tx.amount >= 0 ? "text-emerald-600" : "text-[#2A1650]"
                                }`}
                              >
                                {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} cr
                              </span>
                            </div>
                            <div className="text-[11px] text-[#7B718F] mt-1">
                              Balance after: {Math.round(tx.balanceAfter).toLocaleString()} cr
                            </div>
                            <div className="text-[10px] text-[#7B718F]/80 mt-0.5">
                              {new Date(tx.createdAtUtc).toLocaleString()}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* LICENSE KEYS TAB */}
          {activeTab === "keys" && (
            <div className="max-w-5xl mx-auto space-y-5">
              {/* HERO VISUAL BANNER */}
              <div className="rounded-[16px] bg-white border border-[#2A1650]/10 p-6 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                <div className="space-y-2 text-center sm:text-left">
                  <Badge className="bg-[#F6F3FC] text-[#7B57E0] border border-[#2A1650]/10 font-semibold text-[11px]">
                    Unified Wallet Sync
                  </Badge>
                  <h2 className="text-lg font-bold text-[#2A1650] tracking-tight">
                    One License Key across every device
                  </h2>
                  <p className="text-xs text-[#54486B] max-w-lg leading-relaxed">
                    Paste your key into the Desktop Assistant or Chrome Extension to sync your credit balance, 16 AI models, and CV Builder resumes automatically. Keys are masked on screen for privacy—click Copy Key anytime.
                  </p>
                </div>
                <img
                  src="/images/cv-foundry-illustration.svg"
                  alt="Unified EtellyAI License Keys"
                  className="h-32 w-auto shrink-0 object-contain"
                />
              </div>

              {/* GENERATE KEY + QUICK SYNC GUIDE */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card className="lg:col-span-7 rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <CardHeader>
                    <CardTitle className="text-sm font-bold text-[#2A1650]">
                      Generate / Bind New License Key
                    </CardTitle>
                    <CardDescription className="text-xs text-[#7B718F]">
                      Give your key a memorable name (e.g. &ldquo;Work Laptop&rdquo;). Leave Machine ID blank for Chrome Extension / universal use.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <Input
                        value={keyNameInput}
                        onChange={(e) => setKeyNameInput(e.target.value)}
                        placeholder="Key Name (e.g. Work Laptop)"
                        className="bg-[#F6F3FC] border-[#2A1650]/12 text-[#2A1650] placeholder:text-[#7B718F] text-xs h-10 rounded-[10px]"
                      />
                      <Input
                        value={hwidInput}
                        onChange={(e) => setHwidInput(e.target.value)}
                        placeholder="Optional Windows HWID"
                        className="bg-[#F6F3FC] border-[#2A1650]/12 text-[#2A1650] placeholder:text-[#7B718F] font-mono text-xs h-10 rounded-[10px]"
                      />
                    </div>
                    <Button
                      onClick={handleGenerateKey}
                      disabled={keyBusy}
                      className="w-full sm:w-auto bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold cursor-pointer h-10 px-5"
                    >
                      <KeyRound className="h-3.5 w-3.5 mr-1.5" />
                      {keyBusy ? "Generating…" : "Generate Key"}
                    </Button>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5 rounded-[16px] border-[#2A1650]/10 bg-[#F8F7FC] text-[#2A1650] shadow-none">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-wider text-[#7B57E0]">
                      How to Link Your Key
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-[#54486B]">
                    <div><strong className="text-[#2A1650]">1.</strong> Click <strong>Copy Key</strong> on any active key below.</div>
                    <div><strong className="text-[#2A1650]">2.</strong> Open Desktop Assistant or Chrome Extension settings.</div>
                    <div><strong className="text-[#2A1650]">3.</strong> Paste once—your credits &amp; CVs stay synced live.</div>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-3">
                {licenses.length === 0 ? (
                  <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#7B718F] p-10 text-center text-xs shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                    No keys yet. Click <strong className="text-[#2A1650]">Generate Key</strong> above or top up credits in <strong>Credits &amp; Billing</strong>.
                  </Card>
                ) : (
                  licenses.map((lic) => (
                    <Card
                      key={lic.licenseId}
                      className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]"
                    >
                      <CardHeader className="pb-2.5 flex flex-row items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          {editingKeyId === lic.licenseId ? (
                            <div className="flex items-center gap-2 max-w-sm">
                              <Input
                                value={editingKeyName}
                                onChange={(e) => setEditingKeyName(e.target.value)}
                                placeholder="Enter key name…"
                                className="h-8 bg-[#F6F3FC] border-[#2A1650]/15 text-xs text-[#2A1650]"
                              />
                              <Button
                                size="sm"
                                onClick={() => handleRenameKey(lic.licenseId)}
                                disabled={keyBusy || !editingKeyName.trim()}
                                className="h-8 px-3 bg-[#2A1650] text-white text-xs cursor-pointer"
                              >
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingKeyId(null)}
                                className="h-8 px-2 text-xs text-[#7B718F]"
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#2A1650] truncate">
                                {lic.keyName || "My License Key"}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingKeyId(lic.licenseId);
                                  setEditingKeyName(lic.keyName || "My License Key");
                                }}
                                className="p-1 rounded text-[#7B718F] hover:text-[#2A1650] hover:bg-[#F6F3FC] cursor-pointer"
                                title="Rename license key"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge className="bg-[#F6F3FC] text-[#2A1650] border border-[#2A1650]/10 uppercase text-[10px] font-bold">
                              {lic.planTier}
                            </Badge>
                            <Badge
                              className={
                                lic.status === "active"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-red-50 text-red-700 border border-red-200"
                              }
                            >
                              {lic.status}
                            </Badge>
                            <span className="text-xs text-[#54486B]">
                              {Math.round(lic.creditsAllocated).toLocaleString()} credits · {lic.machineId || "Universal / Extension"}
                            </span>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => copyKey(lic.signedKey, lic.licenseId)}
                          className="bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold cursor-pointer shrink-0"
                        >
                          {copiedKeyId === lic.licenseId ? (
                            <Check className="h-3.5 w-3.5 mr-1.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 mr-1.5" />
                          )}
                          {copiedKeyId === lic.licenseId ? "Copied!" : "Copy Key"}
                        </Button>
                      </CardHeader>
                      <CardContent>
                        <div className="rounded-[10px] bg-[#F6F3FC] border border-[#2A1650]/10 p-3 font-mono text-xs text-[#2A1650] tracking-wider">
                          {maskLicenseKey(lic.signedKey)}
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
              {/* IMAGE CARD: PLAN NEVER EXPIRES + CUSTOM CREDIT BUILDER */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Never Expires Image Card */}
                <Card className="lg:col-span-5 rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)] flex flex-col justify-between overflow-hidden">
                  <div className="p-5 pb-2 flex items-center justify-center bg-[#F8F7FC] border-b border-[#2A1650]/8">
                    <img
                      src="/images/dashboard-hero-monoline.svg"
                      alt="Your EtellyAI credit plan never expires"
                      className="h-36 w-auto object-contain"
                    />
                  </div>
                  <CardContent className="p-5 space-y-2">
                    <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px]">
                      Plan Never Expires
                    </Badge>
                    <h3 className="text-base font-bold text-[#2A1650]">
                      One-time credits. Zero expiry.
                    </h3>
                    <p className="text-xs text-[#54486B] leading-relaxed">
                      Every plan and custom top-up stays in your unified wallet forever—no monthly subscriptions, no rollover limits. Use across Desktop Assistant, Chrome Extension, CV Builder, and Mera anytime.
                    </p>
                  </CardContent>
                </Card>

                {/* Custom Credit Top-Up Card (Min 1,500 cr = ₦1,500) */}
                <Card className="lg:col-span-7 rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)] flex flex-col justify-between">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base font-bold text-[#2A1650]">
                          Customize Your Credits
                        </CardTitle>
                        <CardDescription className="text-xs text-[#7B718F] mt-0.5">
                          Choose any amount starting from 5,000 credits (₦5,000). ₦1 = 1 credit.
                        </CardDescription>
                      </div>
                      <Badge className="bg-[#F6F3FC] text-[#7B57E0] border border-[#2A1650]/10 font-semibold text-[11px] shrink-0">
                        Min 5,000 cr
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {(() => {
                      const parsed = Math.max(0, Math.round(Number(customCreditsInput) || 0));
                      const isValid = parsed >= 5000 && parsed <= 500000;
                      return (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-[#54486B]">
                                Credits Amount
                              </label>
                              <Input
                                type="number"
                                min={5000}
                                max={500000}
                                step={1000}
                                value={customCreditsInput}
                                onChange={(e) => setCustomCreditsInput(e.target.value)}
                                className="h-11 rounded-[10px] bg-[#F6F3FC] border-[#2A1650]/15 text-base font-bold text-[#2A1650]"
                              />
                            </div>
                            <div className="rounded-[10px] bg-[#F8F7FC] border border-[#2A1650]/10 px-4 py-2.5 flex items-center justify-between h-11">
                              <span className="text-xs font-medium text-[#7B718F]">Total Price</span>
                              <span className="text-lg font-extrabold text-[#2A1650]">
                                ₦{parsed.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {[5000, 10000, 15000, 25000, 50000].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setCustomCreditsInput(String(preset))}
                                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer border ${
                                  parsed === preset
                                    ? "bg-[#2A1650] text-white border-[#2A1650]"
                                    : "bg-[#F6F3FC] text-[#54486B] border-[#2A1650]/10 hover:bg-[#EDE6FA]"
                                }`}
                              >
                                {preset.toLocaleString()} cr · ₦{preset.toLocaleString()}
                              </button>
                            ))}
                          </div>

                          {!isValid && (
                            <p className="text-xs text-rose-600 font-medium">
                              Enter at least 5,000 credits (₦5,000) to top up.
                            </p>
                          )}

                          <Button
                            onClick={() => handleStartPaystack("custom", parsed)}
                            disabled={payBusy || !isValid}
                            className="w-full bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold cursor-pointer"
                          >
                            <CreditCard className="h-4 w-4 mr-2" />
                            Pay ₦{parsed.toLocaleString()} for {parsed.toLocaleString()} Credits
                          </Button>
                        </>
                      );
                    })()}
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {CREDIT_PLANS.map((plan) => (
                  <Card
                    key={plan.id}
                    className={`rounded-[14px] border bg-white text-[#2A1650] flex flex-col justify-between shadow-[0_1px_3px_rgba(42,22,80,0.04)] ${
                      plan.popular ? "border-[#7B57E0] ring-1 ring-[#7B57E0]/20" : "border-[#2A1650]/10"
                    }`}
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base font-bold text-[#2A1650]">{plan.name}</CardTitle>
                        {plan.popular && (
                          <Badge className="bg-[#2A1650] text-white font-semibold">Popular</Badge>
                        )}
                      </div>
                      <div className="pt-2">
                        <span className="text-3xl font-extrabold text-[#2A1650]">
                          ₦{plan.priceNgn.toLocaleString()}
                        </span>
                        <span className="text-xs text-[#7B718F] ml-2">one-time · never expires</span>
                      </div>
                      <CardDescription className="text-xs text-[#7B57E0] font-semibold pt-1">
                        {plan.credits.toLocaleString()} Unified Credits + Copyable License Key
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-xs text-[#54486B] leading-relaxed">{plan.desc}</p>
                      <Button
                        onClick={() => handleStartPaystack(plan.id)}
                        disabled={payBusy}
                        className={`w-full font-semibold cursor-pointer ${
                          plan.popular
                            ? "bg-[#2A1650] text-white hover:bg-[#3a206b]"
                            : "bg-[#F6F3FC] text-[#2A1650] border border-[#2A1650]/15 hover:bg-[#2A1650] hover:text-white"
                        }`}
                      >
                        <CreditCard className="h-4 w-4 mr-2" />
                        Pay with Paystack
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {pendingSandbox && (
                <Card className="rounded-[14px] border-emerald-200 bg-emerald-50/70 text-[#2A1650]">
                  <CardHeader>
                    <CardTitle className="text-sm font-bold text-emerald-800">
                      Paystack Sandbox Checkout Ready
                    </CardTitle>
                    <CardDescription className="text-xs text-emerald-900/80">
                      Reference: <span className="font-mono">{pendingSandbox.reference}</span> · {pendingSandbox.planName} (₦
                      {pendingSandbox.amountNgn.toLocaleString()} → {pendingSandbox.credits.toLocaleString()} credits)
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-3">
                    <Button
                      onClick={() => {
                        window.location.href = `/payment/success?reference=${encodeURIComponent(pendingSandbox.reference)}`;
                      }}
                      disabled={payBusy}
                      className="bg-emerald-600 text-white hover:bg-emerald-700 font-semibold cursor-pointer"
                    >
                      Complete Paystack Payment &amp; Issue Key
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setPendingSandbox(null);
                        window.location.href = "/payment/failed?reason=Payment+was+cancelled.";
                      }}
                      className="text-[#54486B] hover:text-[#2A1650] cursor-pointer"
                    >
                      Cancel
                    </Button>
                  </CardContent>
                </Card>
              )}

              {payMsg && (
                <div className="rounded-[12px] border border-[#7B57E0]/25 bg-[#F6F3FC] px-4 py-3 text-xs font-medium text-[#2A1650]">
                  {payMsg}
                </div>
              )}
            </div>
          )}

          {/* CV BUILDER TAB (SIMPLE, UNCROWDED, MULTI-FORMAT UPLOAD) */}
          {activeTab === "cv" && (
            <div className="max-w-4xl mx-auto space-y-6">
              {/* STEP 1: UPLOAD YOUR CV */}
              <Card className="rounded-[16px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-base font-bold text-[#2A1650]">
                        1. Upload your CV
                      </CardTitle>
                      <CardDescription className="text-xs text-[#7B718F] mt-0.5">
                        Free to save. Supports PDF, Word (DOCX / DOC), RTF, ODT, TXT, and Markdown.
                      </CardDescription>
                    </div>
                    <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px]">
                      Free Sync
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <form onSubmit={handleUploadBaseCv} className="space-y-4">
                    <input
                      ref={cvFileInputRef}
                      type="file"
                      accept={SUPPORTED_CV_ACCEPT}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        handleCvFileSelect(file);
                        e.target.value = "";
                      }}
                    />

                    {/* Drag & Drop Upload Box */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setCvDragging(true);
                      }}
                      onDragLeave={() => setCvDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setCvDragging(false);
                        const file = e.dataTransfer.files?.[0] || null;
                        handleCvFileSelect(file);
                      }}
                      onClick={() => cvFileInputRef.current?.click()}
                      className={`rounded-[14px] border-2 border-dashed p-6 sm:p-8 text-center cursor-pointer transition-all ${
                        cvDragging
                          ? "border-[#7B57E0] bg-[#F6F3FC]"
                          : "border-[#2A1650]/15 bg-[#FAFAFE] hover:border-[#7B57E0]/60 hover:bg-[#F6F3FC]/60"
                      }`}
                    >
                      <img
                        src="/images/dashboard-cv-upload.svg"
                        alt="Upload your CV"
                        className="mx-auto h-28 w-auto object-contain mb-3"
                      />
                      {cvParsing ? (
                        <p className="text-sm font-semibold text-[#7B57E0]">Reading your document…</p>
                      ) : uploadedFileName ? (
                        <div className="space-y-1.5">
                          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {uploadedFileName} ({uploadedFileFormat})
                          </div>
                          <p className="text-xs text-[#7B718F]">
                            {rawCvText.length.toLocaleString()} characters ready · Click to replace file
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <p className="text-sm font-bold text-[#2A1650]">
                            Drop your CV here, or <span className="text-[#7B57E0] underline">browse files</span>
                          </p>
                          <p className="text-xs text-[#7B718F]">
                            PDF, DOCX, DOC, ODT, RTF, TXT, or MD
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Title + Save Action (shown cleanly when file loaded or pasting) */}
                    {(rawCvText || showManualPaste) && (
                      <div className="space-y-3 pt-1">
                        <div className="flex flex-col sm:flex-row gap-3">
                          <Input
                            value={cvTitle}
                            onChange={(e) => setCvTitle(e.target.value)}
                            placeholder="Give this CV a simple name (e.g. Product Manager CV)"
                            className="bg-[#F6F3FC] border-[#2A1650]/12 text-[#2A1650] placeholder:text-[#7B718F] text-xs"
                          />
                          <Button
                            type="submit"
                            disabled={cvBusy || !rawCvText.trim()}
                            className="bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold text-xs cursor-pointer shrink-0 px-5"
                          >
                            {cvBusy ? "Saving…" : "Save CV (Free)"}
                          </Button>
                        </div>

                        {showManualPaste && (
                          <Textarea
                            rows={6}
                            value={rawCvText}
                            onChange={(e) => setRawCvText(e.target.value)}
                            placeholder="Paste your CV text here…"
                            className="bg-[#F6F3FC] border-[#2A1650]/12 text-[#2A1650] placeholder:text-[#7B718F] text-xs"
                          />
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setShowManualPaste((v) => !v)}
                        className="font-medium text-[#7B57E0] hover:text-[#2A1650] cursor-pointer"
                      >
                        {showManualPaste ? "Hide text box" : "Or paste CV text manually"}
                      </button>
                      {cvMessage && (
                        <span className="font-medium text-[#2A1650] bg-[#F6F3FC] px-3 py-1 rounded-full">
                          {cvMessage}
                        </span>
                      )}
                    </div>
                  </form>

                  {/* Saved CVs list as simple chips */}
                  {cvs.length > 0 && (
                    <div className="pt-3 border-t border-[#2A1650]/8 space-y-2">
                      <div className="text-[11px] font-semibold text-[#7B718F] uppercase tracking-wider">
                        Your Saved CVs ({cvs.length})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {cvs.map((c) => {
                          const isSelected = selectedCvId === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSelectedCvId(c.id);
                                setActiveCvPreview(c);
                              }}
                              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer border ${
                                isSelected
                                  ? "bg-[#2A1650] text-white border-[#2A1650]"
                                  : "bg-[#F6F3FC] text-[#2A1650] border-[#2A1650]/10 hover:bg-[#EDE6FA]"
                              }`}
                            >
                              {c.title}
                              {c.atsScore ? ` · ${c.atsScore}% ATS` : ""}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* STEP 2: TAILOR FOR A JOB (OPTIONAL) */}
              <Card className="rounded-[16px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-base font-bold text-[#2A1650]">
                        2. Tailor for a specific job
                      </CardTitle>
                      <CardDescription className="text-xs text-[#7B718F] mt-0.5">
                        Paste the job description below and we will rewrite your CV to match key skills.
                      </CardDescription>
                    </div>
                    <Badge className="bg-[#F6F3FC] text-[#7B57E0] border border-[#2A1650]/10 font-semibold text-[11px]">
                      500 credits
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    rows={4}
                    value={targetJd}
                    onChange={(e) => setTargetJd(e.target.value)}
                    placeholder="Paste the job posting or role requirements here…"
                    className="bg-[#F6F3FC] border-[#2A1650]/12 text-[#2A1650] placeholder:text-[#7B718F] text-xs"
                  />
                  <Button
                    onClick={handleTailorCv}
                    disabled={cvBusy || !targetJd.trim()}
                    className="bg-[#7B57E0] text-white hover:bg-[#6943d4] font-semibold text-xs cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                    {cvBusy ? "Tailoring your CV…" : "Tailor CV & Check ATS Score"}
                  </Button>
                </CardContent>
              </Card>

              {/* STEP 3: CLEAN PREVIEW & EXPORT */}
              {activeCvPreview && (
                <Card className="rounded-[16px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                    <div>
                      <CardTitle className="text-base font-bold text-[#2A1650]">
                        {activeCvPreview.title}
                      </CardTitle>
                      <CardDescription className="text-xs text-[#7B718F] mt-0.5">
                        {activeCvPreview.atsScore
                          ? `ATS Match Score: ${activeCvPreview.atsScore}%`
                          : "Saved Master CV"}
                      </CardDescription>
                    </div>
                    <Button
                      size="sm"
                      onClick={exportCvPrint}
                      className="bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold text-xs cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 mr-1.5" /> Export PDF
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {(() => {
                      let parsed: any = null;
                      try {
                        parsed = JSON.parse(activeCvPreview.structuredJson);
                      } catch {}
                      if (parsed && (parsed.summary || parsed.rawText || parsed.skills)) {
                        return (
                          <div className="space-y-4 rounded-[12px] bg-[#F8F7FC] border border-[#2A1650]/8 p-4 text-xs text-[#2A1650]">
                            {parsed.summary && (
                              <div>
                                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7B57E0] mb-1">
                                  Summary
                                </div>
                                <p className="leading-relaxed text-[#54486B]">{parsed.summary}</p>
                              </div>
                            )}
                            {Array.isArray(parsed.skills) && parsed.skills.length > 0 && (
                              <div>
                                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7B57E0] mb-1.5">
                                  Key Skills
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {parsed.skills.map((s: string, i: number) => (
                                    <span
                                      key={i}
                                      className="rounded-full bg-white border border-[#2A1650]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#2A1650]"
                                    >
                                      {s}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                            {parsed.rawText && (
                              <div>
                                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7B57E0] mb-1">
                                  Document Content
                                </div>
                                <pre className="whitespace-pre-wrap font-sans text-xs text-[#54486B] leading-relaxed max-h-[340px] overflow-y-auto">
                                  {parsed.rawText}
                                </pre>
                              </div>
                            )}
                          </div>
                        );
                      }
                      return (
                        <pre className="whitespace-pre-wrap rounded-[12px] bg-[#F8F7FC] border border-[#2A1650]/8 p-4 text-xs text-[#54486B] leading-relaxed max-h-[360px] overflow-y-auto font-sans">
                          {activeCvPreview.structuredJson}
                        </pre>
                      );
                    })()}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* AI MOCK INTERVIEW STUDIO (MERA FULL-SCREEN VOICE) */}
          {activeTab === "simulation" && (
            <MeraInterviewStudio
              balance={balance}
              cvs={cvs.map((c) => ({ id: c.id, title: c.title, atsScore: c.atsScore }))}
              selectedCvId={selectedCvId}
              onSelectCvId={setSelectedCvId}
              targetJd={targetJd}
              onChangeTargetJd={setTargetJd}
              apiCall={apiCall}
              onBalanceUpdate={setBalance}
              onSessionComplete={loadAllData}
            />
          )}

          {/* USAGE HISTORY & ANALYTICS TAB */}
          {activeTab === "ledger" && (
            <div className="space-y-5">
              {/* ANALYTICS SUMMARY ROW */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-[14px] bg-white border border-[#2A1650]/8 p-4 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <div className="text-[11px] font-medium text-[#7B718F]">Total Spent</div>
                  <div className="text-2xl font-extrabold text-[#2A1650] mt-1">
                    {Math.round(lifetimeSpent).toLocaleString()} <span className="text-xs font-medium text-[#7B718F]">cr</span>
                  </div>
                </div>
                <div className="rounded-[14px] bg-white border border-[#2A1650]/8 p-4 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <div className="text-[11px] font-medium text-[#7B718F]">Total Credits Added</div>
                  <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                    +{Math.round(totalCreditsAdded).toLocaleString()} <span className="text-xs font-medium text-[#7B718F]">cr</span>
                  </div>
                </div>
                <div className="rounded-[14px] bg-white border border-[#2A1650]/8 p-4 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <div className="text-[11px] font-medium text-[#7B718F]">Total Tool Runs</div>
                  <div className="text-2xl font-extrabold text-[#2A1650] mt-1">
                    {totalFeatureRuns.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-[14px] bg-white border border-[#2A1650]/8 p-4 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <div className="text-[11px] font-medium text-[#7B718F]">Most Used Tool</div>
                  <div className="text-base font-bold text-[#7B57E0] mt-2 truncate">
                    {topToolEntry ? formatFeatureLabel(topToolEntry.feature) : "No runs yet"}
                  </div>
                </div>
              </div>

              {/* ANALYTICS CHARTS ROW */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card className="rounded-[14px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-bold text-[#2A1650] flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-[#7B57E0]" />
                      Credit Distribution by Tool
                    </CardTitle>
                    <CardDescription className="text-xs text-[#7B718F]">
                      Percentage of credits spent across each feature
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <UsagePieChart
                      data={pieData}
                      theme="light"
                      emptyLabel="Run any tool to populate your usage analytics"
                    />
                  </CardContent>
                </Card>

                <Card className="rounded-[14px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-bold text-[#2A1650]">7-Day Spend vs. Top-Up</CardTitle>
                    <CardDescription className="text-xs text-[#7B718F]">
                      Daily credit consumption compared with wallet top-ups
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <UsageBarGraph data={barData} theme="light" />
                  </CardContent>
                </Card>
              </div>

              {/* IMMUTABLE LEDGER TABLE WITH FILTERS & CSV EXPORT */}
              <Card className="rounded-[14px] border-[#2A1650]/8 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-sm font-bold text-[#2A1650]">Transaction History</CardTitle>
                    <CardDescription className="text-xs text-[#7B718F]">
                      Every top-up, tool run, and refund across all platforms
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(["all", "spent", "added"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setLedgerFilter(f)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition-colors cursor-pointer ${
                          ledgerFilter === f
                            ? "bg-[#2A1650] text-white"
                            : "bg-[#F6F3FC] text-[#54486B] hover:bg-[#EDE6FA]"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={exportLedgerCsv}
                      disabled={ledgerTransactions.length === 0}
                      className="border-[#2A1650]/15 bg-white text-[#2A1650] hover:bg-[#F6F3FC] text-[11px] font-semibold h-7 px-2.5 cursor-pointer"
                    >
                      <Download className="h-3 w-3 mr-1" /> Export CSV
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-[#2A1650]/10 hover:bg-transparent">
                        <TableHead className="text-[#7B718F] text-xs font-semibold">Feature</TableHead>
                        <TableHead className="text-[#7B718F] text-xs font-semibold">Delta</TableHead>
                        <TableHead className="text-[#7B718F] text-xs font-semibold">Balance After</TableHead>
                        <TableHead className="text-[#7B718F] text-xs font-semibold">Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ledgerTransactions.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-xs text-[#7B718F] py-10">
                            No matching transactions found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        ledgerTransactions.map((tx) => (
                          <TableRow key={tx.id} className="border-[#2A1650]/6 hover:bg-[#F6F3FC]/60">
                            <TableCell className="text-xs font-semibold text-[#2A1650]">
                              {formatFeatureLabel(tx.feature)}
                            </TableCell>
                            <TableCell
                              className={`text-xs font-bold ${
                                tx.amount >= 0 ? "text-emerald-600" : "text-rose-600"
                              }`}
                            >
                              {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                            </TableCell>
                            <TableCell className="text-xs text-[#54486B]">
                              {Math.round(tx.balanceAfter).toLocaleString()}
                            </TableCell>
                            <TableCell className="text-xs text-[#7B718F]">
                              {new Date(tx.createdAtUtc).toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}

          {/* DOWNLOADS TAB */}
          {activeTab === "apps" && (
            <div className="max-w-5xl mx-auto space-y-6">
              {/* FEATURED WINDOWS HERO BANNER */}
              <div className="rounded-[16px] bg-white border border-[#2A1650]/10 overflow-hidden shadow-[0_1px_3px_rgba(42,22,80,0.04)] grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-6 p-6 sm:p-7 flex flex-col justify-center space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-[11px]">
                      Windows 10 &amp; 11 Ready
                    </Badge>
                    <Badge className="bg-[#F6F3FC] text-[#54486B] border border-[#2A1650]/10 text-[11px]">
                      Mac Apple Silicon &amp; Intel Coming Soon
                    </Badge>
                  </div>
                  <h2 className="text-xl font-bold text-[#2A1650] tracking-tight">
                    Get EtellyAI Desktop Assistant
                  </h2>
                  <p className="text-xs text-[#54486B] leading-relaxed">
                    Private floating companion invisible to screen sharing, with live audio capture, 16 AI models, and built-in Phone Remote—synced to your account.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <Link
                      href="/download"
                      className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2A1650] text-white px-5 py-2.5 text-xs font-semibold hover:bg-[#3a206b] transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" /> Open Downloads Page
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveTab("keys")}
                      className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#F6F3FC] text-[#2A1650] border border-[#2A1650]/12 px-4 py-2.5 text-xs font-semibold hover:bg-[#EDE6FA] transition-colors cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Copy License Key
                    </button>
                  </div>
                </div>
                <div className="lg:col-span-6 bg-[#F8F7FC] border-t lg:border-t-0 lg:border-l border-[#2A1650]/8">
                  <img
                    src="/images/hero-hud.jpg"
                    alt="EtellyAI Desktop Assistant"
                    className="h-full w-full min-h-[210px] object-cover object-center"
                  />
                </div>
              </div>

              {/* 3 VISUAL PLATFORM CARDS */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#2A1650]/8 bg-[#F8F7FC]">
                      <img
                        src="/images/desktop-clean.png"
                        alt="Desktop Assistant for Windows"
                        loading="lazy"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <CardTitle className="text-sm font-bold">Desktop Assistant</CardTitle>
                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px]">
                          Windows
                        </Badge>
                      </div>
                      <CardDescription className="text-xs text-[#7B718F]">
                        Stealth floating assistant with right-edge collapse and auto-updates.
                      </CardDescription>
                    </CardHeader>
                  </div>
                  <CardContent className="pt-2">
                    <Link
                      href="/download"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#2A1650] text-white py-2 text-xs font-semibold hover:bg-[#3a206b] transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" /> Download App
                    </Link>
                  </CardContent>
                </Card>

                <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#2A1650]/8 bg-[#F8F7FC]">
                      <img
                        src="/images/hero-slide-2-interview.jpg"
                        alt="Chrome Side Panel Extension"
                        loading="lazy"
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <CardTitle className="text-sm font-bold">Chrome Extension</CardTitle>
                        <Badge className="bg-[#F6F3FC] text-[#7B57E0] border border-[#2A1650]/10 text-[10px]">
                          Win &amp; Mac
                        </Badge>
                      </div>
                      <CardDescription className="text-xs text-[#7B718F]">
                        Side-panel assistant for browser interviews and coding assessments.
                      </CardDescription>
                    </CardHeader>
                  </div>
                  <CardContent className="pt-2">
                    <Link
                      href="/apps/chrome-extension"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#F6F3FC] text-[#2A1650] border border-[#2A1650]/12 py-2 text-xs font-semibold hover:bg-[#EDE6FA] transition-colors"
                    >
                      Open Setup Guide <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </CardContent>
                </Card>

                <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#2A1650]/8 bg-[#F8F7FC]">
                      <img
                        src="/images/phone-remote.jpg"
                        alt="Phone Web Remote"
                        loading="lazy"
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <CardTitle className="text-sm font-bold">Phone Remote</CardTitle>
                        <Badge className="bg-[#F6F3FC] text-[#54486B] border border-[#2A1650]/10 text-[10px]">
                          iOS &amp; Android
                        </Badge>
                      </div>
                      <CardDescription className="text-xs text-[#7B718F]">
                        Scan the QR code to read answers and control sessions from your phone.
                      </CardDescription>
                    </CardHeader>
                  </div>
                  <CardContent className="pt-2">
                    <Link
                      href="/apps/phone-remote"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#F6F3FC] text-[#2A1650] border border-[#2A1650]/12 py-2 text-xs font-semibold hover:bg-[#EDE6FA] transition-colors"
                    >
                      Learn How to Pair <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* ACCOUNT TAB */}
          {activeTab === "profile" && (
            <div className="max-w-4xl mx-auto space-y-5">
              {/* PROFILE HERO CARD WITH ILLUSTRATION */}
              <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)] overflow-hidden">
                <div className="p-6 flex flex-col sm:flex-row items-center justify-between gap-6">
                  <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                    <Avatar className="h-16 w-16 border-2 border-[#7B57E0]/25">
                      <AvatarFallback className="bg-[#2A1650] text-white text-xl font-bold">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <h2 className="text-lg font-bold text-[#2A1650]">{user.fullName}</h2>
                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                          Google Verified
                        </Badge>
                      </div>
                      <p className="text-xs text-[#7B718F]">{user.email}</p>
                      <p className="text-[11px] text-[#54486B]">
                        Unified EtellyAI Member · Credits never expire
                      </p>
                    </div>
                  </div>
                  <img
                    src="/images/dashboard-hero-monoline.svg"
                    alt="Your EtellyAI Account"
                    className="h-28 w-auto shrink-0 object-contain"
                  />
                </div>
              </Card>

              {/* 4 ACCOUNT METRICS */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-[14px] bg-white border border-[#2A1650]/10 p-4 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <div className="text-[11px] font-medium text-[#7B718F]">Available Credits</div>
                  <div className="text-2xl font-extrabold text-[#2A1650] mt-1">
                    {Math.round(balance).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-[14px] bg-white border border-[#2A1650]/10 p-4 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <div className="text-[11px] font-medium text-[#7B718F]">Lifetime Spent</div>
                  <div className="text-2xl font-extrabold text-[#2A1650] mt-1">
                    {Math.round(lifetimeSpent).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-[14px] bg-white border border-[#2A1650]/10 p-4 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <div className="text-[11px] font-medium text-[#7B718F]">Saved CVs</div>
                  <div className="text-2xl font-extrabold text-[#2A1650] mt-1">{counts.cvCount}</div>
                </div>
                <div className="rounded-[14px] bg-white border border-[#2A1650]/10 p-4 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <div className="text-[11px] font-medium text-[#7B718F]">License Keys</div>
                  <div className="text-2xl font-extrabold text-[#2A1650] mt-1">{counts.licenseCount}</div>
                </div>
              </div>

              {/* CONNECTED PLATFORMS & SESSION CONTROLS */}
              <Card className="rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold text-[#2A1650]">Connected Workspace</CardTitle>
                  <CardDescription className="text-xs text-[#7B718F]">
                    Your wallet and CV Builder stay automatically synced across all EtellyAI apps.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { name: "Web Dashboard", status: "Active now" },
                      { name: "Desktop Assistant", status: licenses.length > 0 ? "Key Ready" : "Needs Key" },
                      { name: "Chrome Extension", status: licenses.length > 0 ? "Key Ready" : "Needs Key" },
                    ].map((p) => (
                      <div
                        key={p.name}
                        className="rounded-[12px] bg-[#F8F7FC] border border-[#2A1650]/8 p-3.5 flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-semibold text-[#2A1650]">{p.name}</span>
                        <span className="rounded-full bg-white border border-[#2A1650]/10 px-2 py-0.5 text-[10px] font-semibold text-[#7B57E0]">
                          {p.status}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2A1650]/8">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => setActiveTab("billing")}
                        className="bg-[#2A1650] text-white hover:bg-[#3a206b] text-xs font-semibold cursor-pointer"
                      >
                        <CreditCard className="h-3.5 w-3.5 mr-1.5" /> Top Up Credits
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveTab("keys")}
                        className="border-[#2A1650]/15 bg-[#F6F3FC] text-[#2A1650] hover:bg-[#EDE6FA] text-xs font-semibold cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5 mr-1.5" /> Manage Keys
                      </Button>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleLogout}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5 mr-1.5" /> Sign out
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* HELP CENTER TAB */}
          {activeTab === "help" && (
            <div className="max-w-5xl mx-auto space-y-6">
              {/* HELP HERO CARD WITH IMAGE */}
              <div className="rounded-[16px] bg-white border border-[#2A1650]/10 p-6 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                <div className="space-y-2.5 text-center sm:text-left">
                  <Badge className="bg-[#F6F3FC] text-[#7B57E0] border border-[#2A1650]/10 font-semibold text-[11px]">
                    Help Center
                  </Badge>
                  <h2 className="text-xl font-bold text-[#2A1650] tracking-tight">
                    Everything you need to ace your next interview
                  </h2>
                  <p className="text-xs text-[#54486B] max-w-lg leading-relaxed">
                    Follow the 3-step quick start below to connect your Desktop Assistant, tailor your CV, or launch a live voice session with Mera.
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <Button
                      size="sm"
                      onClick={() => setActiveTab("cv")}
                      className="bg-[#2A1650] text-white hover:bg-[#3a206b] text-xs font-semibold cursor-pointer"
                    >
                      Open CV Builder
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveTab("simulation")}
                      className="border-[#2A1650]/15 bg-[#F6F3FC] text-[#2A1650] hover:bg-[#EDE6FA] text-xs font-semibold cursor-pointer"
                    >
                      Practice with Mera
                    </Button>
                  </div>
                </div>
                <img
                  src="/images/simulation-illustration.jpg"
                  alt="EtellyAI Interview Preparation Guide"
                  className="h-36 sm:h-40 w-auto rounded-[12px] border border-[#2A1650]/8 object-cover shrink-0"
                />
              </div>

              {/* 2-COLUMN GUIDE + SHORTCUTS & FAQ */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card className="lg:col-span-7 rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <CardHeader>
                    <CardTitle className="text-sm font-bold text-[#2A1650]">Quick Start Guide</CardTitle>
                    <CardDescription className="text-xs text-[#7B718F]">
                      Get fully set up in under 2 minutes.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs text-[#54486B]">
                    <div className="rounded-[12px] bg-[#F8F7FC] border border-[#2A1650]/8 p-4">
                      <div className="font-bold text-[#2A1650] mb-1">1. Upload your CV (Free)</div>
                      Go to <strong>CV Builder</strong> and drop your PDF or Word resume. It syncs automatically to your Desktop Assistant, Chrome Extension, and Mera.
                    </div>
                    <div className="rounded-[12px] bg-[#F8F7FC] border border-[#2A1650]/8 p-4">
                      <div className="font-bold text-[#2A1650] mb-1">2. Copy &amp; Paste your License Key</div>
                      Open <strong>License Keys</strong>, click <strong>Copy Key</strong>, and paste it into the Desktop Assistant or Chrome Extension to link your credit balance.
                    </div>
                    <div className="rounded-[12px] bg-[#F8F7FC] border border-[#2A1650]/8 p-4">
                      <div className="font-bold text-[#2A1650] mb-1">3. Practice with Mera or Go Live</div>
                      Use <strong>Mock Interviews</strong> for live voice prep with downloadable PDF/DOCX scorecards, or launch the Desktop Assistant during real calls.
                    </div>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5 rounded-[16px] border-[#2A1650]/10 bg-white text-[#2A1650] shadow-[0_1px_3px_rgba(42,22,80,0.04)]">
                  <CardHeader>
                    <CardTitle className="text-sm font-bold text-[#2A1650]">Shortcuts &amp; Essentials</CardTitle>
                    <CardDescription className="text-xs text-[#7B718F]">
                      Handy hotkeys and credit facts.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {[
                      { key: "Ctrl + Enter", desc: "Generate instant answer in Desktop Assistant" },
                      { key: "Ctrl + H", desc: "Show or hide Desktop Assistant instantly" },
                      { key: "Alt + Shift + E", desc: "Open Chrome Side Panel on any tab" },
                    ].map((s) => (
                      <div
                        key={s.key}
                        className="flex items-center justify-between gap-3 rounded-[10px] bg-[#F8F7FC] border border-[#2A1650]/8 px-3.5 py-2.5"
                      >
                        <span className="text-[#54486B]">{s.desc}</span>
                        <kbd className="rounded bg-white border border-[#2A1650]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#2A1650] shrink-0">
                          {s.key}
                        </kbd>
                      </div>
                    ))}
                    <div className="rounded-[10px] bg-emerald-50 border border-emerald-200 p-3 text-[11px] text-emerald-800 mt-2">
                      <strong>Credits never expire.</strong> Top up once from ₦5,000 and use your balance at your own pace across every tool.
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
