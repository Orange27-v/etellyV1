"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Users
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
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

  // Filters
  const [userSearch, setUserSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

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
      const [s, u, l] = await Promise.all([
        apiFetch<Stats>("/api/admin/stats"),
        apiFetch<UserRow[]>("/api/admin/users"),
        apiFetch<LicenseRow[]>("/api/admin/licenses")
      ]);
      setStats(s);
      setUsers(u);
      setLicenses(l);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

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
                  <span className="text-xs font-medium text-ink-2">Username</span>
                  <Input
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="admin"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-ink-2">Password</span>
                  <Input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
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
  // CLEAN SIDEBAR ADMIN SHELL
  // ---------------------------------------------------------------------------
  const navItems: { id: NavSection; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "issue", label: "Issue Key", icon: PlusCircle },
    { id: "users", label: "Users", icon: Users, count: users.length },
    { id: "licenses", label: "Licenses", icon: KeyRound, count: licenses.length }
  ];

  return (
    <div className="min-h-screen flex bg-surface-2 text-ink">
      {/* Left Sidebar */}
      <aside className="w-60 shrink-0 border-r border-line bg-surface flex flex-col justify-between p-4">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <Link href="/" className="inline-flex items-center gap-2.5 font-semibold text-ink">
              <BrandMark className="h-6 w-6" />
              <span className="text-base tracking-tight">EtellyAI</span>
            </Link>
            <Badge variant="success">Admin</Badge>
          </div>

          <nav className="space-y-1" aria-label="Admin navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-[8px] px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-ink text-white"
                      : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.count !== undefined && (
                    <span className={`text-xs ${active ? "text-zinc-300" : "text-ink-3"}`}>{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-line pt-4">
          <div className="flex items-center gap-2 px-2 py-1 text-xs text-ink-3">
            <Database className="h-3.5 w-3.5 text-brand" />
            <span>{dbConnected ? "MySQL Connected" : "MySQL Offline"}</span>
          </div>
          <Link href="/" className="block">
            <Button variant="ghost" size="sm" className="w-full justify-start">
              <ArrowLeft className="h-3.5 w-3.5" />
              View Website
            </Button>
          </Link>
          <Button variant="ghost" size="sm" className="w-full justify-start text-ink-2 hover:bg-surface-2 hover:text-ink" onClick={handleLogout}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-15 border-b border-line bg-surface px-7 flex items-center justify-between">
          <h1 className="text-base font-semibold text-ink capitalize">
            {navItems.find((n) => n.id === activeTab)?.label}
          </h1>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => loadDashboard()} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {activeTab !== "issue" && (
              <Button size="sm" onClick={() => setActiveTab("issue")}>
                <PlusCircle className="h-3.5 w-3.5" />
                New Key
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 p-7 max-w-5xl w-full space-y-6">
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
                      <TableHead>Role</TableHead>
                      <TableHead>Keys</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.email}</TableCell>
                        <TableCell>{u.fullName}</TableCell>
                        <TableCell>
                          <Badge variant={u.role === "admin" ? "warning" : "success"}>{u.role}</Badge>
                        </TableCell>
                        <TableCell>{u.licenseCount}</TableCell>
                        <TableCell className="text-ink-3">{fmtDate(u.createdAtUtc)}</TableCell>
                        <TableCell>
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
                            Issue Key
                          </Button>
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
