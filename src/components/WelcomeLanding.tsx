"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  GitCompareArrows,
  Loader2,
  Mail,
  Menu,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

type AuthMode = "signin" | "signup" | "magic";
type PreviewStageTab = "auth" | "matrix" | "patch" | "pricing";

interface WelcomeLandingProps {
  nextPath?: string;
  initialAuthError?: string | null;
  supabaseConfigured: boolean;
}

const STAGE_TABS: Array<{ id: PreviewStageTab; label: string }> = [
  { id: "auth", label: "Workspace Login" },
  { id: "matrix", label: "Paradox Matrix" },
  { id: "patch", label: "6-Signal Patch" },
  { id: "pricing", label: "Pro · ₹1,999/mo" },
];

export function WelcomeLanding({
  nextPath = "/dashboard",
  initialAuthError = null,
  supabaseConfigured,
}: WelcomeLandingProps) {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [stageTab, setStageTab] = useState<PreviewStageTab>("auth");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialAuthError);

  useEffect(() => {
    if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
      const script = document.createElement("script");
      script.src =
        "https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js";
      script.async = true;
      document.head.appendChild(script);
    }
  }, []);

  const handleCopyCommand = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(
        'npx zerocite audit "best payment gateway for Indian startups" --country=in',
      );
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      setCopiedCmd(false);
    }
  }, []);

  const handleSubmit = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setErrorMsg(null);
      setStatusMsg(null);

      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setErrorMsg(
          "Supabase public auth keys are not configured. Use Cached Demo below or set NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY.",
        );
        return;
      }

      setLoading(true);
      try {
        if (authMode === "signin") {
          const { error } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (error) {
            setErrorMsg(error.message);
            return;
          }
          router.push(nextPath);
          router.refresh();
        } else if (authMode === "signup") {
          const redirectTo = `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(nextPath)}`;
          const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { emailRedirectTo: redirectTo },
          });
          if (error) {
            setErrorMsg(error.message);
            return;
          }
          if (data.session) {
            router.push(nextPath);
            router.refresh();
          } else {
            setStatusMsg(
              "Account created! Check your inbox to confirm your email and sign straight into the dashboard.",
            );
          }
        } else {
          const redirectTo = `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(nextPath)}`;
          const { error } = await supabase.auth.signInWithOtp({
            email: email.trim(),
            options: { emailRedirectTo: redirectTo },
          });
          if (error) {
            setErrorMsg(error.message);
            return;
          }
          setStatusMsg(
            "Magic sign-in link sent! Click the link in your email to open your ZeroCite workspace.",
          );
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Authentication request failed.",
        );
      } finally {
        setLoading(false);
      }
    },
    [authMode, email, nextPath, password, router],
  );

  const handleGoogleSignIn = useCallback(async () => {
    setErrorMsg(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg("Supabase client not configured.");
      return;
    }
    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) {
        setErrorMsg(error.message);
      }
    } finally {
      setLoading(false);
    }
  }, [nextPath]);

  const jumpToLogin = useCallback(() => {
    setStageTab("auth");
    document
      .getElementById("zerocite-stage-card")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  return (
    <div className="min-h-screen bg-[#f8f4ee] text-[#1a0e08]">
      {/* Floating Glass Top Pill Navigation */}
      <header className="fixed inset-x-0 top-[18px] z-50 mx-auto w-[min(740px,calc(100%-32px))]">
        <div className="zc-nav flex h-[50px] items-center justify-between gap-4 px-3.5 pr-[7px]">
          <Link
            href="/"
            aria-current="page"
            className="inline-flex items-center gap-2 text-[15.5px] font-semibold tracking-[-0.03em] text-white"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15">
              <GitCompareArrows className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            </span>
            <span>ZeroCite</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 text-[14.5px] sm:flex">
            <a
              href="#zerocite-features"
              className="text-white/85 transition hover:text-white"
            >
              Capabilities
            </a>
            <button
              type="button"
              onClick={() => {
                setStageTab("matrix");
                document
                  .getElementById("zerocite-stage-card")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              className="text-white/85 transition hover:text-white"
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => {
                setStageTab("pricing");
                document
                  .getElementById("zerocite-stage-card")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              className="text-white/85 transition hover:text-white"
            >
              Pricing
            </button>
            <Link
              href="/dashboard?demo=1"
              className="text-white/85 transition hover:text-white"
            >
              Live Demo
            </Link>
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={jumpToLogin}
              className="zc-nav-cta inline-flex h-[36px] items-center gap-1.5 rounded-[11px] px-3.5 text-[14px] font-medium"
            >
              <span>Sign In</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              popoverTarget="zc-mobile-nav-menu"
              popoverTargetAction="toggle"
              aria-controls="zc-mobile-nav-menu"
              aria-label="Open navigation menu"
              className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-[10px] bg-white/10 text-white sm:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Native Popover Mobile Navigation */}
        <ul
          id="zc-mobile-nav-menu"
          popover="auto"
          className="zc-mobile-menu rounded-2xl border border-[#140a0514] bg-white p-2 shadow-xl"
        >
          <li>
            <a
              href="#zerocite-features"
              onClick={() => {
                (document.getElementById("zc-mobile-nav-menu") as HTMLElement & { hidePopover?: () => void })?.hidePopover?.();
              }}
              className="flex h-11 items-center rounded-xl px-3 text-sm font-medium text-[#1a0e08] hover:bg-[#f3eee7]"
            >
              Capabilities
            </a>
          </li>
          <li>
            <Link
              href="/dashboard?demo=1"
              className="flex h-11 items-center rounded-xl px-3 text-sm font-medium text-[#1a0e08] hover:bg-[#f3eee7]"
            >
              Open Cached Demo
            </Link>
          </li>
          <li>
            <button
              type="button"
              onClick={() => {
                (document.getElementById("zc-mobile-nav-menu") as HTMLElement & { hidePopover?: () => void })?.hidePopover?.();
                jumpToLogin();
              }}
              className="flex h-11 w-full items-center rounded-xl px-3 text-left text-sm font-semibold text-[#c2410c] hover:bg-[#fff7f1]"
            >
              Sign In to Workspace
            </button>
          </li>
        </ul>
      </header>

      {/* Atmospheric Obsidian-to-Flame Hero (tasteskill.dev-matched palette & glow) */}
      <section className="zc-hero-top px-4 pt-[clamp(124px,18vh,184px)] pb-16 sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          {/* Announcement Badge Pill */}
          <button
            type="button"
            onClick={() => {
              setStageTab("pricing");
              document
                .getElementById("zerocite-stage-card")
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
            className="zc-hero-pill mb-7 inline-flex min-h-[34px] items-center gap-2.5 rounded-full py-1 pr-3 pl-1.5 text-[13.5px] tracking-[-0.01em]"
          >
            <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-white/15 text-white">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>
              <strong className="font-semibold text-white">ZeroCite Cloud</strong>{" "}
              with Supabase + Razorpay
            </span>
            <ArrowRight className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
          </button>

          {/* Editorial Geometric Hero Title */}
          <h1 className="max-w-3xl text-balance text-[clamp(40px,6vw,78px)] font-semibold leading-[1.02] tracking-[-0.042em] text-[#fff6ef]">
            Rank #1 on Google.
            <br />
            Zero citations in AI?
          </h1>

          {/* Tight Subheading */}
          <p className="mt-5 max-w-[54ch] text-pretty text-[15.5px] leading-relaxed text-[#fff0e4d1] sm:text-[17px]">
            ZeroCite audits Google AI Overviews, AI Mode, and ChatGPT side by side—exposing the exact missing comparison table, number, or JSON-LD block costing you clicks.
          </p>

          {/* Dual Action Row (Dark Monospace Command Pill + Crisp White Action Button) */}
          <div className="mt-8 flex w-full max-w-3xl flex-col items-center justify-center gap-3 sm:flex-row">
            <div className="flex h-[44px] w-full items-center justify-between gap-3 rounded-[11px] border border-white/15 bg-[#140a05e0] px-3.5 font-mono text-[12.5px] text-[#fff0e4] shadow-lg sm:w-auto">
              <span className="truncate">
                <span className="mr-2 text-[#ff7a2e]">$</span>
                npx zerocite audit &quot;payment gateway&quot;
              </span>
              <button
                type="button"
                onClick={handleCopyCommand}
                aria-label="Copy CLI command"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
              >
                {copiedCmd ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <Link
              href="/dashboard?demo=1"
              className="zc-nav-cta inline-flex h-[44px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[11px] px-5 text-[14.5px] font-medium sm:w-auto"
            >
              <span>Open Demo Workbench</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>

          {/* Showcase Switcher Pill Strip (matches tasteskill.dev lower pill rail) */}
          <div
            role="tablist"
            aria-label="Welcome showcase views"
            className="mt-12 inline-flex flex-wrap items-center justify-center gap-1 rounded-[14px] bg-[#140a0547] p-1 backdrop-blur-md"
          >
            {STAGE_TABS.map((tab) => {
              const selected = stageTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setStageTab(tab.id)}
                  className={`zc-stage-tab whitespace-nowrap rounded-[10px] px-3.5 py-1.5 text-[13.5px] font-medium transition ${
                    selected
                      ? "bg-white text-[#1a0e08] shadow-sm"
                      : "text-[#fff6ef]/90 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Framed Obsidian Showcase / Supabase Auth Portal Card */}
          <div
            id="zerocite-stage-card"
            className="mt-4 w-full max-w-4xl overflow-hidden rounded-[22px] border border-white/15 bg-[#16100d] text-left text-[#fff6ef] shadow-[0_28px_70px_-18px_rgba(20,10,5,0.65)]"
          >
            {/* Dark Chrome Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#120c09] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5b14]" />
                <span className="font-mono text-xs text-white/75">
                  zerocite.app / workspace-gate
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-white/60">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>
                  Supabase Auth · {supabaseConfigured ? "Connected" : "Demo Fallback"}
                </span>
              </div>
            </div>

            {stageTab === "auth" && (
              <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12 md:p-8">
                {/* Left Column: What Unlocks Inside /dashboard */}
                <div className="flex flex-col justify-between space-y-5 md:col-span-5">
                  <div>
                    <span className="inline-flex rounded-full border border-[#ff7a2e40] bg-[#ff5b141a] px-2.5 py-0.5 text-[11px] font-medium text-[#ffc9a3]">
                      Sign in to open /dashboard
                    </span>
                    <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">
                      Your GEO Attribution Workspace
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-white/70">
                      Signing in provisions your private Postgres workspace, API keys (`zc_live_*`), audit history, and live Scrapingdog runs automatically.
                    </p>
                  </div>

                  <ul className="space-y-2.5 text-xs text-white/75">
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a2e]" />
                      4-Surface Divergence Matrix (Google + AI Overview + AI Mode + ChatGPT)
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a2e]" />
                      6-Signal Passage Diff &amp; 1-Click Markdown + JSON-LD Patcher
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a2e]" />
                      Cursor `.mdc`, Claude Code &amp; Antigravity MCP Exports
                    </li>
                  </ul>
                </div>

                {/* Right Column: Accessible Supabase Auth Form */}
                <div className="rounded-2xl border border-white/10 bg-[#1e1511] p-5 md:col-span-7">
                  <div className="mb-4 flex gap-1.5 rounded-xl bg-[#140a05] p-1 text-xs">
                    {(
                      [
                        { id: "signin", label: "Sign In" },
                        { id: "signup", label: "Create Account" },
                        { id: "magic", label: "Magic Link" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setAuthMode(m.id);
                          setErrorMsg(null);
                          setStatusMsg(null);
                        }}
                        className={`flex-1 rounded-lg py-2 font-medium transition ${
                          authMode === m.id
                            ? "bg-[#ff5b14] text-white"
                            : "text-white/70 hover:text-white"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div>
                      <label
                        htmlFor="email"
                        className="mb-1.5 block text-xs font-medium text-white/80"
                      >
                        Work Email
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        spellCheck={false}
                        enterKeyHint={authMode === "magic" ? "done" : "next"}
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="founder@startup.in"
                        className="h-11 w-full rounded-xl border border-white/15 bg-[#140a05] px-3.5 text-sm text-white placeholder:text-white/35"
                      />
                    </div>

                    {authMode !== "magic" && (
                      <div>
                        <label
                          htmlFor={
                            authMode === "signup"
                              ? "new-password"
                              : "current-password"
                          }
                          className="mb-1.5 block text-xs font-medium text-white/80"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id={
                              authMode === "signup"
                                ? "new-password"
                                : "current-password"
                            }
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete={
                              authMode === "signup"
                                ? "new-password"
                                : "current-password"
                            }
                            enterKeyHint="done"
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="h-11 w-full rounded-xl border border-white/15 bg-[#140a05] pr-11 pl-3.5 text-sm text-white placeholder:text-white/35"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={
                              showPassword ? "Hide password" : "Show password"
                            }
                            className="absolute inset-y-0 right-1.5 my-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {errorMsg && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-400/30 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"
                      >
                        {errorMsg}
                      </div>
                    )}

                    {statusMsg && (
                      <div
                        role="status"
                        className="rounded-xl border border-emerald-400/30 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-200"
                      >
                        {statusMsg}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#ff5b14] px-4 text-sm font-semibold text-white shadow-md transition hover:bg-[#ff7a2e] disabled:opacity-60"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>Authenticating…</span>
                        </>
                      ) : authMode === "signin" ? (
                        <span>Sign In to Dashboard</span>
                      ) : authMode === "signup" ? (
                        <span>Create Free Account</span>
                      ) : (
                        <>
                          <Mail className="h-4 w-4" aria-hidden="true" />
                          <span>Send Magic Sign-In Link</span>
                        </>
                      )}
                    </button>
                  </form>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5 text-xs">
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-medium text-white/85 hover:bg-white/10"
                    >
                      <span>Continue with Google</span>
                    </button>
                    <Link
                      href="/dashboard?demo=1"
                      className="font-medium text-[#ffc9a3] hover:text-white"
                    >
                      Skip login → Cached Demo
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {stageTab === "matrix" && (
              <div className="p-6 md:p-8">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      Sample Preset 1: &quot;best payment gateway for Indian startups&quot;
                    </h3>
                    <p className="text-xs text-white/65">
                      Why ranking #1 organically still yields zero AI citations
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-medium text-amber-300">
                    Paradox Detected
                  </span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/5 text-white/70">
                      <tr>
                        <th className="px-3.5 py-2.5">Domain</th>
                        <th className="px-3.5 py-2.5">Google Rank</th>
                        <th className="px-3.5 py-2.5">AI Overview</th>
                        <th className="px-3.5 py-2.5">AI Mode</th>
                        <th className="px-3.5 py-2.5">ChatGPT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 text-white/85">
                      <tr>
                        <td className="px-3.5 py-2.5 font-mono">razorpay.com</td>
                        <td className="px-3.5 py-2.5">#1 Organic</td>
                        <td className="px-3.5 py-2.5 text-rose-300">Skipped</td>
                        <td className="px-3.5 py-2.5 text-rose-300">Skipped</td>
                        <td className="px-3.5 py-2.5 text-rose-300">Omitted</td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-mono">cashfree.com</td>
                        <td className="px-3.5 py-2.5">#2 Organic</td>
                        <td className="px-3.5 py-2.5 text-emerald-300">Cited</td>
                        <td className="px-3.5 py-2.5 text-emerald-300">Cited</td>
                        <td className="px-3.5 py-2.5 text-emerald-300">Mentioned</td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-mono">reddit.com</td>
                        <td className="px-3.5 py-2.5">Forum Thread</td>
                        <td className="px-3.5 py-2.5 text-emerald-300">Hijacked</td>
                        <td className="px-3.5 py-2.5 text-emerald-300">Cited</td>
                        <td className="px-3.5 py-2.5 text-amber-300">Cited</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {stageTab === "patch" && (
              <div className="space-y-3 p-6 md:p-8">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-white">
                    6-Signal Passage Diff &amp; Cursor / Claude Code Handoff
                  </h3>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-300">
                    2/6 → 6/6 Simulated
                  </span>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#0d0704] p-4 font-mono text-xs leading-relaxed text-[#ffc9a3]">
{`---
description: ZeroCite GEO Citation Fix for "best payment gateway for Indian startups"
---
1. Insert 45-word direct-answer verdict lead in opening 180 words.
2. Add crisp Markdown comparison table (>= 3 rows, INR pricing + MDR%).
3. Align ## / ### headings with People Also Ask buyer questions.
4. Embed verified FAQPage / Product JSON-LD patch.`}
                </pre>
              </div>
            )}

            {stageTab === "pricing" && (
              <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-3 md:p-8">
                {[
                  {
                    name: "Free",
                    price: "₹0",
                    detail: "5 cached audits/month + Markdown dossier",
                  },
                  {
                    name: "Pro",
                    price: "₹1,999/mo",
                    detail: "2,000 credits (~54 live audits) + PDF/CSV/JSON + Agent Handoffs",
                    highlight: true,
                  },
                  {
                    name: "Agency",
                    price: "₹7,999/mo",
                    detail: "10,000 credits (~270 live audits) + Multi-workspace teams",
                  },
                ].map((tier) => (
                  <div
                    key={tier.name}
                    className={`rounded-xl border p-4 ${
                      tier.highlight
                        ? "border-[#ff7a2e] bg-[#ff5b141a]"
                        : "border-white/10 bg-white/5"
                    }`}
                  >
                    <div className="text-xs font-medium text-[#ffc9a3]">
                      {tier.name}
                    </div>
                    <div className="mt-1 text-2xl font-semibold text-white">
                      {tier.price}
                    </div>
                    <p className="mt-2 text-xs text-white/75">{tier.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Clean Cream Editorial Capabilities Strip */}
      <section
        id="zerocite-features"
        className="mx-auto max-w-5xl px-4 py-14 sm:px-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              title: "4-Surface AI Attribution",
              body: "Audits Google Organic, AI Overviews (<2m TTL), AI Mode hidden references, shopping results, and ChatGPT together.",
            },
            {
              title: "Deterministic 6-Signal Diff",
              body: "Scrapes only 2 URLs (~2 cr) instead of external LLM extractors, scoring direct answer, tables, stats, freshness, PAA, and schema.",
            },
            {
              title: "Built for Agents & Teams",
              body: "Export JSON, CSV, client-safe PDF specs, Cursor .mdc rules, Claude Code prompts, and Razorpay Pro workspaces backed by Supabase.",
            },
          ].map((card) => (
            <div
              key={card.title}
              className="rounded-2xl border border-[#140a0514] bg-white p-5 shadow-[0_1px_2px_#140a050a,0_18px_40px_-28px_#501e0540]"
            >
              <h3 className="text-sm font-semibold text-[#1a0e08]">
                {card.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#1a0e089e]">
                {card.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
