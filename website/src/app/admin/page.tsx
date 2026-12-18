"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Ban,
  BarChart3,
  Check,
  ChevronDown,
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  Keyboard,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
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
  pickSliceColor
} from "@/components/ui/usage-charts";
import { API_BASE } from "@/lib/utils";

const TIER_CREDITS: Record<string, number> = {
  free: 1500,
  starter: 15000,
  standard: 25000,
  pro: 50000
};

type NavSection = "overview" | "issue" | "users" | "licenses";

interface Stats {
  totalUsers: number;
  activeLicenses: number;
  revokedLicenses: number;
  totalCreditsIssued: number;
  totalActivations: number;
}

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
  licenseCount: number;
  createdAtUtc: string;
}

interface LicenseRow {
  licenseId: string;
  userId: string;
  email: string;
  fullName: string;
  role: string;
  planTier: string;
  creditsAllocated: number;
  machineId?: string | null;
  validFromUtc: string;
  expiresAtUtc: string;
  signedKey: string;
  status: string;
  notes?: string | null;
  createdAtUtc: string;
  lastSyncedMachineId?: string | null;
  lastCreditsRemaining?: number | null;
  lastSeenUtc?: string | null;
}

export default function AdminDashboardPage() {
  // Auth state (server-side HttpOnly session cookie — no secrets stored in browser storage)
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Navigation & data
  const [activeTab, setActiveTab] = useState<NavSection>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const avatarMenuRef = useRef<HTMLDivElement | null>(null);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [licenses, setLicenses] = useState<LicenseRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Issue form
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("user");
  const [planTier, setPlanTier] = useState("starter");
  const [credits, setCredits] = useState(15000);
  const [machineId, setMachineId] = useState("");
  const [notes, setNotes] = useState("");
  const [issueStatus, setIssueStatus] = useState("");
  const [issuedKey, setIssuedKey] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filters & Analytics + User Flow Inspector
  const [userSearch, setUserSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [adminAnalytics, setAdminAnalytics] = useState<{
    byFeature: { feature: string; spent: number; events: number }[];
    dailyFlow: { day: string; spent: number; credited: number; events: number }[];
    kpis: { bannedUsers: number; totalCvs: number; totalSimulations: number; paidOrders: number; totalRevenueNgn: number; totalSpentCredits: number };
  } | null>(null);
  const [inspectFlow, setInspectFlow] = useState<any | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const apiFetch = useCallback(
    async <T,>(path: string, init?: RequestInit): Promise<T> => {
      const res = await fetch(`${API_BASE}${path}`, {
        ...init,
        cache: "no-store",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(init?.headers || {})
        }
      });
      if (res.status === 401) {
        setIsAuthenticated(false);
        throw new Error("Session expired. Please sign in again.");
      }
      if (res.status === 429) {
        throw new Error("Too many requests. Please wait a minute.");
      }
      if (!res.ok) throw new Error((await res.text()) || `HTTP ${res.status}`);
      return (await res.json()) as T;
    },
    []
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const health = await fetch(`${API_BASE}/api/health`).then((r) => r.json());
      setDbConnected(!!health.mysqlConnected);
    } catch {
      setDbConnected(false);
      setLoading(false);
      return;
    }

    try {
      const [s, u, l, an] = await Promise.all([
        apiFetch<Stats>("/api/admin/stats"),
        apiFetch<UserRow[]>("/api/admin/users"),
        apiFetch<LicenseRow[]>("/api/admin/licenses"),
        apiFetch<any>("/api/admin/analytics").catch(() => null)
      ]);
      setStats(s);
      setUsers(u);
      setLicenses(l);
      if (an) setAdminAnalytics(an);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  async function handleBanToggle(u: UserRow) {
    const willBan = u.status !== "banned";
    if (!window.confirm(`${willBan ? "Ban" : "Unban"} ${u.email}?`)) return;
    await apiFetch(`/api/admin/users/${encodeURIComponent(u.id)}/ban`, {
      method: "POST",
      body: JSON.stringify({ banned: willBan, reason: willBan ? "Suspended by admin" : "Restored by admin" })
    });
    await loadDashboard();
  }

  async function handleDeleteUser(u: UserRow) {
    if (!window.confirm(`Permanently DELETE ${u.email} and all their keys, wallet, CVs, and logs?`)) return;
    await apiFetch(`/api/admin/users/${encodeURIComponent(u.id)}`, { method: "DELETE" });
    if (inspectFlow?.profile?.id === u.id) setInspectFlow(null);
    await loadDashboard();
  }

  async function openUserFlow(u: UserRow) {
    setInspectLoading(true);
    try {
      const data = await apiFetch<any>(`/api/admin/users/${encodeURIComponent(u.id)}/activity`);
      setInspectFlow(data);
    } finally {
      setInspectLoading(false);
    }
  }

  // Verify existing HttpOnly cookie session on mount
  useEffect(() => {
    fetch(`${API_BASE}/api/admin/me`, { credentials: "include", cache: "no-store" })
      .then((res) => {
        if (res.ok) {
          setIsAuthenticated(true);
          return loadDashboard();
        }
        return undefined;
      })
      .catch(() => {})
      .finally(() => setCheckingAuth(false));
  }, [loadDashboard]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const username = usernameInput.trim();
    const password = passwordInput;
    if (!username || !password) return;
    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, website: honeypot })
      });
      if (res.status === 429) {
        throw new Error("Too many login attempts. Try again in 1 minute.");
      }
      if (res.status === 401) {
        throw new Error("Invalid username or password.");
      }
      if (!res.ok) {
        throw new Error(`Login failed (HTTP ${res.status}).`);
      }
      setIsAuthenticated(true);
      setPasswordInput("");
      await loadDashboard();
    } catch (err) {
      setLoginError(
        err instanceof Error && err.message !== "Failed to fetch"
          ? err.message
          : "Cannot reach backend API. Start EtellyAI.Api on port 5000."
      );
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch(`${API_BASE}/api/admin/logout`, {
      method: "POST",
      credentials: "include"
    }).catch(() => {});
    setIsAuthenticated(false);
    setStats(null);
    setUsers([]);
    setLicenses([]);
    setIssuedKey("");
  }

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !machineId.trim()) {
      setIssueStatus("Error: User Email and Machine ID (HWID) are required.");
      return;
    }
    setIssueStatus("Signing key & saving to MySQL…");
    try {
      const res = await apiFetch<{ licenseId: string; signedKey: string; user: { email: string } }>(
        "/api/admin/licenses/issue",
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim(),
            fullName: fullName.trim(),
            role,
            planTier,
            credits: Number(credits),
            machineId: machineId.trim().toUpperCase(),
            notes: notes.trim() || null
          })
        }
      );
      setIssuedKey(res.signedKey);
      setIssueStatus(`Issued ${res.licenseId} for ${res.user.email}`);
      await loadDashboard();
    } catch (err) {
      setIssueStatus(`Error: ${err instanceof Error ? err.message : "Could not issue key"}`);
    }
  }

  async function handleRevoke(lic: LicenseRow) {
    if (!window.confirm(`Revoke license ${lic.licenseId} for ${lic.email}?`)) return;
    await apiFetch(`/api/admin/licenses/${encodeURIComponent(lic.licenseId)}/revoke`, {
      method: "POST"
    });
    await loadDashboard();
  }

  function copyText(id: string, value: string) {
    navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1200);
  }

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter(
      (u) =>
        !q ||
        u.email.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredLicenses = useMemo(
    () => licenses.filter((l) => statusFilter === "all" || l.status === statusFilter),
    [licenses, statusFilter]
  );

  const fmtDate = (d?: string | null) =>
    d ? new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—";

  // Close avatar menu on outside click or Escape, and handle admin keyboard shortcuts
  useEffect(() => {
    if (!isAuthenticated) return;

    const onClickOutside = (e: MouseEvent) => {
      if (avatarMenuRef.current && !avatarMenuRef.current.contains(e.target as Node)) {
        setAvatarMenuOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAvatarMenuOpen(false);
        setSidebarOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "1") setActiveTab("overview");
      else if (k === "2" || k === "n") setActiveTab("issue");
      else if (k === "3") setActiveTab("users");
      else if (k === "4") setActiveTab("licenses");
      else if (k === "r") loadDashboard();
      else if (k === "b") setSidebarCollapsed((c) => !c);
    };

    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isAuthenticated, loadDashboard]);

  // ---------------------------------------------------------------------------
  // CLEAN ADMIN LOGIN SCREEN
  // ---------------------------------------------------------------------------
  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-2 text-xs text-ink-3">
        Checking session…
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface-2 px-5 py-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center space-y-2">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <BrandMark className="h-8 w-8" />
              <span className="text-xl font-semibold tracking-tight text-ink">EtellyAI</span>
            </Link>
            <p className="text-caption text-ink-2">Sign in to manage users and signed license keys.</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="h-4 w-4 text-brand" />
                Admin Sign In
              </CardTitle>
              <CardDescription>Enter your admin username and password.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                {/* Hidden bot honeypot field (readOnly prevents browser password-manager autofill) */}
                <input
                  type="text"
                  name="etelly_hp_trap"
                  tabIndex={-1}
                  readOnly
                  autoComplete="new-password"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  aria-hidden="true"
                />
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-2">Username</span>
                  <Input
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="admin"
                    className="font-bold text-ink"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-ink-2">Password</span>
                  <Input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="font-bold text-ink"
                  />
                </label>

                {loginError && (
                  <p className="rounded-[8px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {loginError}
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={loggingIn}>
                  {loggingIn ? "Signing in…" : "Sign In"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="text-center">
            <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to EtellyAI Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // CLEAN SHADCN SIDEBAR ADMIN SHELL + TOP-RIGHT AVATAR MENU & SHORTCUTS
  // ---------------------------------------------------------------------------
  const navItems: {
    id: NavSection;
    label: string;
    shortcut: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: "overview", label: "Overview", shortcut: "1", icon: LayoutDashboard },
    { id: "issue", label: "Issue Key", shortcut: "2", icon: PlusCircle },
    { id: "users", label: "Users", shortcut: "3", icon: Users, count: users.length },
    { id: "licenses", label: "Licenses", shortcut: "4", icon: KeyRound, count: licenses.length }
  ];

  const selectTab = (tab: NavSection) => {
    setActiveTab(tab);
    setSidebarOpen(false);
    setAvatarMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-surface-2 text-ink">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Drawer (Collapsible on Desktop + Slide-Over Drawer on Mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 shrink-0 border-r border-white/10 bg-[#2A1650] text-white flex flex-col justify-between p-3.5 transition-all duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } ${sidebarCollapsed ? "w-64 lg:w-[76px]" : "w-64"}`}
      >
        <div className="space-y-5">
          {/* Top-Left Brand + Drawer Collapse Button */}
          <div className={`flex items-center pt-0.5 ${sidebarCollapsed ? "lg:justify-center justify-between px-1" : "justify-between px-1.5"}`}>
            <Link href="/" className="inline-flex items-center gap-2.5 font-semibold text-white min-w-0">
              <BrandMark className="h-7 w-7 shrink-0" />
              <div className={`leading-tight ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                <span className="block text-sm font-semibold tracking-tight text-white">EtellyAI</span>
                <span className="block text-[11px] font-normal text-[#C9B5FF]/80">Admin Console</span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close menu drawer"
              className="lg:hidden rounded-[8px] p-1 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="h-[1px] w-full bg-white/12" />

          {/* Primary Workspace Nav */}
          <div className="space-y-1.5">
            <p className={`px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#C9B5FF]/70 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              Workspace
            </p>
            <nav className="space-y-1" aria-label="Admin navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => selectTab(item.id)}
                    className={`flex w-full items-center rounded-[8px] py-2 text-sm font-medium transition-colors cursor-pointer ${
                      sidebarCollapsed ? "lg:justify-center lg:px-0 justify-between px-3" : "justify-between px-3"
                    } ${
                      active
                        ? "bg-[#C9B5FF] text-[#2A1650] font-semibold shadow-1"
                        : "text-white/80 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className={sidebarCollapsed ? "lg:hidden" : ""}>{item.label}</span>
                    </span>
                    <span className={`inline-flex items-center gap-1.5 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                      {item.count !== undefined && (
                        <span
                          className={`rounded-[6px] px-1.5 py-0.5 text-[11px] font-medium ${
                            active ? "bg-[#2A1650]/15 text-[#2A1650]" : "bg-white/10 text-white/80"
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                      <kbd
                        className={`hidden sm:inline-block rounded-[4px] border px-1 py-0.2 font-mono text-[10px] ${
                          active
                            ? "border-[#2A1650]/25 bg-[#2A1650]/10 text-[#2A1650]"
                            : "border-white/15 bg-white/5 text-white/60"
                        }`}
                      >
                        {item.shortcut}
                      </kbd>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Quick Shortcuts Group */}
          <div className="space-y-1.5">
            <p className={`px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#C9B5FF]/70 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              Shortcuts
            </p>
            <div className="space-y-1">
              <button
                type="button"
                title="Issue New Key (N)"
                onClick={() => selectTab("issue")}
                className={`flex w-full items-center rounded-[8px] py-2 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer ${
                  sidebarCollapsed ? "lg:justify-center lg:px-0 justify-between px-3" : "justify-between px-3"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <PlusCircle className="h-3.5 w-3.5 text-[#C9B5FF] shrink-0" />
                  <span className={sidebarCollapsed ? "lg:hidden" : ""}>Issue New Key</span>
                </span>
                <kbd className={`rounded-[4px] border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/65 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                  N
                </kbd>
              </button>
              <button
                type="button"
                title="Sync MySQL (R)"
                onClick={() => loadDashboard()}
                className={`flex w-full items-center rounded-[8px] py-2 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer ${
                  sidebarCollapsed ? "lg:justify-center lg:px-0 justify-between px-3" : "justify-between px-3"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <RefreshCw className={`h-3.5 w-3.5 text-[#C9B5FF] shrink-0 ${loading ? "animate-spin" : ""}`} />
                  <span className={sidebarCollapsed ? "lg:hidden" : ""}>Sync MySQL</span>
                </span>
                <kbd className={`rounded-[4px] border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/65 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
                  R
                </kbd>
              </button>
              <Link
                href="/"
                title="Public Website"
                className={`flex w-full items-center rounded-[8px] py-2 text-xs font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors ${
                  sidebarCollapsed ? "lg:justify-center lg:px-0 justify-between px-3" : "justify-between px-3"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <ExternalLink className="h-3.5 w-3.5 text-[#C9B5FF] shrink-0" />
                  <span className={sidebarCollapsed ? "lg:hidden" : ""}>Public Website</span>
                </span>
                <ArrowLeft className={`h-3 w-3 text-white/50 ${sidebarCollapsed ? "lg:hidden" : ""}`} />
              </Link>
            </div>
          </div>
        </div>

        {/* Sidebar Footer: Live DB Status + Compact Admin Profile */}
        <div className="space-y-3 pt-4">
          <div
            title={dbConnected ? "MySQL Connected" : "MySQL Offline"}
            className={`flex items-center rounded-[8px] border border-white/12 bg-[#1E0E38] py-2 text-xs ${
              sidebarCollapsed ? "lg:justify-center lg:px-0 justify-between px-3" : "justify-between px-3"
            }`}
          >
            <span className="inline-flex items-center gap-2 text-white/85 font-medium">
              <Database className="h-3.5 w-3.5 text-[#C9B5FF] shrink-0" />
              <span className={sidebarCollapsed ? "lg:hidden" : ""}>
                {dbConnected ? "MySQL Connected" : "MySQL Offline"}
              </span>
            </span>
            <span
              className={`h-2 w-2 rounded-full ${sidebarCollapsed ? "lg:hidden" : ""} ${
                dbConnected ? "bg-[#C9B5FF]" : "bg-red-400"
              }`}
            />
          </div>

          <div className="h-[1px] w-full bg-white/12" />

          <div className={`flex items-center gap-2 px-1 ${sidebarCollapsed ? "lg:justify-center justify-between" : "justify-between"}`}>
            <div className={`flex items-center gap-2.5 min-w-0 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <Avatar className="h-8 w-8 border-white/20">
                <AvatarFallback className="bg-[#C9B5FF] text-[#2A1650]">AD</AvatarFallback>
              </Avatar>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-xs font-semibold text-white">Admin</p>
                <p className="truncate text-[11px] text-[#C9B5FF]/75">Signed in</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-white/15 text-white/75 hover:border-red-400/50 hover:bg-red-500/20 hover:text-red-200 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar with Sidebar Drawer Toggle + Top-Right Admin Avatar Dropdown */}
        <header className="sticky top-0 z-30 h-16 border-b border-line bg-surface/90 backdrop-blur-md px-5 sm:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile Slide-Over Drawer Button */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu drawer"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-[8px] border border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            {/* Desktop Sidebar Drawer Collapse / Expand Button */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar (B)" : "Collapse sidebar (B)"}
              className="hidden lg:flex h-9 w-9 items-center justify-center rounded-[8px] border border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-ink truncate">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button variant="secondary" size="sm" onClick={() => loadDashboard()} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            {activeTab !== "issue" && (
              <Button size="sm" onClick={() => selectTab("issue")}>
                <PlusCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Key</span>
              </Button>
            )}

            <Separator orientation="vertical" className="h-6 hidden sm:block" />

            {/* Top-Right Avatar & Shortcuts / Logout Dropdown */}
            <div className="relative" ref={avatarMenuRef}>
              <button
                type="button"
                onClick={() => setAvatarMenuOpen((v) => !v)}
                aria-expanded={avatarMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-[8px] border border-line bg-surface px-2 py-1.5 hover:bg-surface-2 transition-colors cursor-pointer"
              >
                <div className="relative">
                  <Avatar className="h-7 w-7 border-[#C9B5FF]/50">
                    <AvatarFallback className="text-[11px]">AD</AvatarFallback>
                  </Avatar>
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-[#7B57E0]" />
                </div>
                <span className="hidden sm:inline text-xs font-semibold text-ink">Admin</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-ink-3 transition-transform ${
                    avatarMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {avatarMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-[8px] border border-line bg-surface p-1.5 shadow-2 z-50"
                >
                  <div className="flex items-center gap-2.5 px-2.5 py-2">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>AD</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-xs font-semibold text-ink">Administrator</p>
                      <p className="truncate text-[11px] text-ink-3">admin • Active Session</p>
                    </div>
                  </div>

                  <Separator className="my-1" />

                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
                    <Keyboard className="h-3 w-3" />
                    Quick Shortcuts
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => selectTab("issue")}
                    className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-xs font-medium text-ink hover:bg-surface-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <PlusCircle className="h-3.5 w-3.5 text-brand" />
                      Issue License Key
                    </span>
                    <kbd className="rounded-[4px] border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-ink-3">
                      N
                    </kbd>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAvatarMenuOpen(false);
                      loadDashboard();
                    }}
                    className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-xs font-medium text-ink hover:bg-surface-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <RefreshCw className="h-3.5 w-3.5 text-brand" />
                      Refresh Dashboard
                    </span>
                    <kbd className="rounded-[4px] border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-ink-3">
                      R
                    </kbd>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => selectTab("licenses")}
                    className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-xs font-medium text-ink hover:bg-surface-2 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <KeyRound className="h-3.5 w-3.5 text-ink-2" />
                      All Licenses
                    </span>
                    <kbd className="rounded-[4px] border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-ink-3">
                      4
                    </kbd>
                  </button>

                  <Link
                    href="/"
                    role="menuitem"
                    onClick={() => setAvatarMenuOpen(false)}
                    className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-xs font-medium text-ink hover:bg-surface-2"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ExternalLink className="h-3.5 w-3.5 text-ink-2" />
                      View Public Website
                    </span>
                  </Link>

                  <Separator className="my-1" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAvatarMenuOpen(false);
                      handleLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-7 max-w-6xl w-full space-y-6">
          {/* OVERVIEW VIEW */}
          {activeTab === "overview" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader>
                    <span className="text-eyebrow uppercase text-ink-3">Users</span>
                    <div className="pt-1 text-3xl font-semibold text-ink">{stats?.totalUsers ?? "—"}</div>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader>
                    <span className="text-eyebrow uppercase text-ink-3">Active Keys</span>
                    <div className="pt-1 text-3xl font-semibold text-brand-ink">{stats?.activeLicenses ?? "—"}</div>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader>
                    <span className="text-eyebrow uppercase text-ink-3">Credits Issued</span>
                    <div className="pt-1 text-3xl font-semibold text-ink">
                      {stats ? stats.totalCreditsIssued.toLocaleString() : "—"}
                    </div>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader>
                    <span className="text-eyebrow uppercase text-ink-3">Online Syncs</span>
                    <div className="pt-1 text-3xl font-semibold text-ink">{stats?.totalActivations ?? "—"}</div>
                  </CardHeader>
                </Card>
              </div>

              {adminAnalytics && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card className="bg-[#1B1035] border-[#2A1650] text-white">
                    <CardHeader>
                      <CardTitle className="text-sm text-white flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-[#C9B5FF]" />
                        Platform Usage by Tool (Pie Chart)
                      </CardTitle>
                      <CardDescription className="text-xs text-white/60">
                        Paystack Revenue: ₦{Math.round(adminAnalytics.kpis.totalRevenueNgn).toLocaleString()} · {adminAnalytics.kpis.totalCvs} CVs · {adminAnalytics.kpis.totalSimulations} Simulations
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <UsagePieChart
                        data={adminAnalytics.byFeature.map((f, idx) => ({
                          label: formatFeatureLabel(f.feature),
                          value: f.spent,
                          color: pickSliceColor(idx)
                        }))}
                        emptyLabel="No tool usage recorded yet"
                      />
                    </CardContent>
                  </Card>

                  <Card className="bg-[#1B1035] border-[#2A1650] text-white">
                    <CardHeader>
                      <CardTitle className="text-sm text-white">7-Day Platform Credit Flow</CardTitle>
                      <CardDescription className="text-xs text-white/60">
                        Total Spent: {Math.round(adminAnalytics.kpis.totalSpentCredits).toLocaleString()} cr · Banned Users: {adminAnalytics.kpis.bannedUsers}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <UsageBarGraph
                        data={adminAnalytics.dailyFlow.map((d) => ({
                          label: d.day,
                          primary: d.spent,
                          secondary: d.credited
                        }))}
                        primaryLabel="Spent"
                        secondaryLabel="Credited"
                      />
                    </CardContent>
                  </Card>
                </div>
              )}

              <Card>
                <CardHeader className="flex-row items-center justify-between">
                  <div>
                    <CardTitle>Recent License Keys</CardTitle>
                    <CardDescription>Latest signed keys stored in Laragon MySQL.</CardDescription>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => setActiveTab("licenses")}>
                    View All
                  </Button>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Machine ID</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {licenses.slice(0, 5).map((l) => (
                        <TableRow key={l.licenseId}>
                          <TableCell className="font-medium">{l.email}</TableCell>
                          <TableCell className="capitalize">{l.planTier}</TableCell>
                          <TableCell>{Number(l.creditsAllocated).toLocaleString()}</TableCell>
                          <TableCell className="font-mono text-xs">{l.machineId || "—"}</TableCell>
                          <TableCell>
                            <Badge variant={l.status === "active" ? "success" : l.status === "revoked" ? "destructive" : "warning"}>
                              {l.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                      {licenses.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center text-ink-3 py-8">
                            No keys issued yet. Click <strong>New Key</strong> to create your first license.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          )}

          {/* ISSUE KEY VIEW */}
          {activeTab === "issue" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-brand" />
                  Issue Signed License Key
                </CardTitle>
                <CardDescription>
                  Creates or updates the user in MySQL and signs a tamper-proof key that works offline and online.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <form onSubmit={handleIssue} className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-2">User Email *</span>
                    <Input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="candidate@example.com"
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-2">Full Name</span>
                    <Input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Candidate Name"
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-2">Role</span>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="flex h-10 w-full rounded-[8px] border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-2">Plan Tier</span>
                    <select
                      value={planTier}
                      onChange={(e) => {
                        setPlanTier(e.target.value);
                        setCredits(TIER_CREDITS[e.target.value] ?? 15000);
                      }}
                      className="flex h-10 w-full rounded-[8px] border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                    >
                      <option value="free">Free (1,500 credits)</option>
                      <option value="starter">Starter (15,000 credits)</option>
                      <option value="standard">Standard (25,000 credits)</option>
                      <option value="pro">Pro (50,000 credits)</option>
                    </select>
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-2">Credits</span>
                    <Input
                      type="number"
                      min={100}
                      step={100}
                      value={credits}
                      onChange={(e) => setCredits(Number(e.target.value))}
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-2">Machine ID (HWID) *</span>
                    <Input
                      required
                      value={machineId}
                      onChange={(e) => setMachineId(e.target.value)}
                      placeholder="HWID-XXXX-XXXX"
                    />
                  </label>
                  <label className="space-y-1.5 sm:col-span-2">
                    <span className="text-xs font-medium text-ink-2">Notes</span>
                    <Input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Payment reference"
                    />
                  </label>

                  <div className="sm:col-span-2 flex items-center gap-3 pt-2">
                    <Button type="submit">Generate Signed Key</Button>
                    {issueStatus && <span className="text-caption text-ink-2">{issueStatus}</span>}
                  </div>
                </form>

                {issuedKey && (
                  <div className="rounded-[8px] border border-brand/30 bg-brand-tint p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-caption font-semibold text-brand-ink">Signed License Key</span>
                      <Button size="xs" onClick={() => copyText("issued", issuedKey)}>
                        {copiedId === "issued" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedId === "issued" ? "Copied" : "Copy Key"}
                      </Button>
                    </div>
                    <Textarea readOnly rows={3} value={issuedKey} className="bg-surface" />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* USERS VIEW */}
          {activeTab === "users" && (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle>Users</CardTitle>
                  <CardDescription>Registered accounts and roles in MySQL.</CardDescription>
                </div>
                <Input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search email or name…"
                  className="h-9 w-56 text-xs"
                />
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Keys</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Manage User</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.email}</TableCell>
                        <TableCell>{u.fullName}</TableCell>
                        <TableCell>
                          <Badge variant={u.status === "banned" ? "destructive" : "success"}>
                            {u.status || "active"}
                          </Badge>
                        </TableCell>
                        <TableCell>{u.licenseCount}</TableCell>
                        <TableCell className="text-ink-3">{fmtDate(u.createdAtUtc)}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button variant="secondary" size="xs" onClick={() => openUserFlow(u)} title="Inspect complete end-to-end activity">
                              <Activity className="h-3 w-3 mr-1" /> Flow
                            </Button>
                            <Button
                              variant="secondary"
                              size="xs"
                              onClick={() => {
                                setEmail(u.email);
                                setFullName(u.fullName);
                                setRole(u.role);
                                setActiveTab("issue");
                              }}
                            >
                              Key
                            </Button>
                            <Button
                              variant="secondary"
                              size="xs"
                              onClick={() => handleBanToggle(u)}
                              className={u.status === "banned" ? "text-emerald-700" : "text-amber-700"}
                            >
                              {u.status === "banned" ? <UserCheck className="h-3 w-3 mr-1" /> : <Ban className="h-3 w-3 mr-1" />}
                              {u.status === "banned" ? "Unban" : "Ban"}
                            </Button>
                            <Button
                              variant="secondary"
                              size="xs"
                              onClick={() => handleDeleteUser(u)}
                              className="text-red-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredUsers.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-ink-3 py-8">
                          No users found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>

                {/* END-TO-END USER ACTIVITY FLOW INSPECTOR */}
                {(inspectLoading || inspectFlow) && (
                  <div className="mt-6 rounded-lg border border-[#2A1650] bg-[#1B1035] p-5 text-white space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold flex items-center gap-2">
                          <Activity className="h-4 w-4 text-[#C9B5FF]" />
                          End-to-End User Flow: {inspectFlow?.profile?.email || "Loading…"}
                        </h3>
                        {inspectFlow && (
                          <p className="text-xs text-white/65">
                            Wallet: <strong>{inspectFlow.wallet?.balance} cr</strong> · Lifetime Spent: <strong>{inspectFlow.wallet?.lifetimeSpent} cr</strong> · Status: <strong className="uppercase">{inspectFlow.profile?.status}</strong>
                          </p>
                        )}
                      </div>
                      <Button size="xs" variant="secondary" onClick={() => setInspectFlow(null)}>Close</Button>
                    </div>

                    {inspectFlow && (
                      <div className="grid gap-4 md:grid-cols-3 text-xs">
                        <div className="rounded-lg bg-black/30 border border-white/10 p-3 space-y-1.5">
                          <div className="font-bold text-[#C9B5FF] uppercase text-[10px]">Paystack Payments ({inspectFlow.payments?.length || 0})</div>
                          {(inspectFlow.payments || []).slice(0, 5).map((p: any) => (
                            <div key={p.reference} className="flex justify-between text-white/80">
                              <span className="truncate">{p.planTier} · ₦{Number(p.amountNgn).toLocaleString()}</span>
                              <span className="text-emerald-300">{p.status}</span>
                            </div>
                          ))}
                          {(!inspectFlow.payments || inspectFlow.payments.length === 0) && <div className="text-white/45">No payments yet</div>}
                        </div>

                        <div className="rounded-lg bg-black/30 border border-white/10 p-3 space-y-1.5">
                          <div className="font-bold text-[#C9B5FF] uppercase text-[10px]">Devices &amp; Extensions ({inspectFlow.devices?.length || 0})</div>
                          {(inspectFlow.devices || []).slice(0, 5).map((d: any, idx: number) => (
                            <div key={idx} className="flex justify-between text-white/80">
                              <span className="capitalize">{d.platform.replace("_", " ")}</span>
                              <span className="font-mono text-[10px] text-white/60">{d.deviceId}</span>
                            </div>
                          ))}
                          {(!inspectFlow.devices || inspectFlow.devices.length === 0) && <div className="text-white/45">No active devices</div>}
                        </div>

                        <div className="rounded-lg bg-black/30 border border-white/10 p-3 space-y-1.5">
                          <div className="font-bold text-[#C9B5FF] uppercase text-[10px]">CVs ({inspectFlow.cvs?.length || 0}) &amp; Simulations ({inspectFlow.simulations?.length || 0})</div>
                          {(inspectFlow.cvs || []).slice(0, 3).map((c: any) => (
                            <div key={c.id} className="truncate text-white/80">CV: {c.title} {c.atsScore ? `(ATS ${c.atsScore}%)` : ""}</div>
                          ))}
                          {(inspectFlow.simulations || []).slice(0, 3).map((s: any) => (
                            <div key={s.id} className="truncate text-white/80">Sim: {s.mode} ({s.difficulty}) — {s.overallScore ?? "—"}%</div>
                          ))}
                        </div>
                      </div>
                    )}

                    {inspectFlow?.transactions?.length > 0 && (
                      <div className="rounded-lg bg-black/30 border border-white/10 p-3 max-h-56 overflow-y-auto space-y-1.5 text-xs">
                        <div className="font-bold text-[#C9B5FF] uppercase text-[10px] mb-1">Chronological Credit &amp; Tool Timeline</div>
                        {inspectFlow.transactions.slice(0, 20).map((tx: any) => (
                          <div key={tx.id} className="flex items-center justify-between border-b border-white/5 pb-1">
                            <span>{formatFeatureLabel(tx.feature)}</span>
                            <span className={tx.amount >= 0 ? "text-emerald-300 font-bold" : "text-rose-300 font-bold"}>
                              {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} cr (bal: {tx.balanceAfter})
                            </span>
                            <span className="text-white/50 text-[10px]">{new Date(tx.createdAtUtc).toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* LICENSES VIEW */}
          {activeTab === "licenses" && (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle>Licenses Ledger</CardTitle>
                  <CardDescription>Complete record of all issued keys and online sync activity.</CardDescription>
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-[8px] border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand"
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="revoked">Revoked</option>
                  <option value="expired">Expired</option>
                </select>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Plan / Credits</TableHead>
                      <TableHead>Machine ID</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Sync</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLicenses.map((l) => (
                      <TableRow key={l.licenseId}>
                        <TableCell>
                          <div className="font-medium">{l.email}</div>
                          <div className="font-mono text-[11px] text-ink-3">{l.licenseId}</div>
                        </TableCell>
                        <TableCell>
                          <span className="capitalize">{l.planTier}</span> &bull;{" "}
                          {Number(l.creditsAllocated).toLocaleString()}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{l.machineId || "—"}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              l.status === "active"
                                ? "success"
                                : l.status === "revoked"
                                  ? "destructive"
                                  : "warning"
                            }
                          >
                            {l.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-ink-3">
                          {l.lastSeenUtc ? fmtDate(l.lastSeenUtc) : "Offline"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="secondary"
                              size="xs"
                              onClick={() => copyText(l.licenseId, l.signedKey)}
                            >
                              {copiedId === l.licenseId ? "Copied" : "Copy"}
                            </Button>
                            {l.status === "active" && (
                              <Button variant="destructive" size="xs" onClick={() => handleRevoke(l)}>
                                Revoke
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredLicenses.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-ink-3 py-8">
                          No licenses found.
                        </TableCell>
                      </TableRow>
                    )}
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
