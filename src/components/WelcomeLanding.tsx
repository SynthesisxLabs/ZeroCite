"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  GitCompareArrows,
  Loader2,
  Mail,
  Menu,
  ShieldCheck,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

type AuthMode = "signin" | "signup" | "magic";

interface WelcomeLandingProps {
  nextPath?: string;
  initialAuthError?: string | null;
  supabaseConfigured: boolean;
}

export function WelcomeLanding({
  nextPath = "/dashboard",
  initialAuthError = null,
  supabaseConfigured,
}: WelcomeLandingProps) {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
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

  const handleSubmit = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setErrorMsg(null);
      setStatusMsg(null);

      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setErrorMsg(
          "Supabase public auth keys are not configured. Open the Workbench in demo mode or check your environment config.",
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
              "Account created! Check your inbox to confirm your email and sign straight into your workspace.",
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

  return (
    <div className="zc-hero-top min-h-screen text-[#fff6ef]">
      {/* Floating Glass Header Pill */}
      <header className="fixed inset-x-0 top-[18px] z-50 mx-auto w-[min(740px,calc(100%-32px))]">
        <div className="zc-nav flex h-[50px] items-center justify-between gap-4 px-3.5 pr-[7px]">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[15.5px] font-semibold tracking-[-0.03em] text-white"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15">
              <GitCompareArrows className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            </span>
            <span>ZeroCite</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 text-[14.5px] sm:flex">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-white/85 transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Home</span>
            </Link>
            <Link
              href="/audit"
              className="text-white/85 transition hover:text-white"
            >
              Workbench
            </Link>
          </nav>

          <div className="flex items-center gap-1.5">
            <Link
              href="/audit"
              className="zc-nav-cta inline-flex h-[36px] items-center gap-1.5 whitespace-nowrap rounded-[11px] px-3.5 text-[14px] font-medium"
            >
              <span>Open Demo</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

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
            <Link
              href="/"
              className="flex h-11 items-center rounded-xl px-3 text-sm font-medium text-[#1a0e08] hover:bg-[#f3eee7]"
            >
              Home
            </Link>
          </li>
          <li>
            <Link
              href="/audit"
              className="flex h-11 items-center rounded-xl px-3 text-sm font-medium text-[#1a0e08] hover:bg-[#f3eee7]"
            >
              Open Workbench (Demo)
            </Link>
          </li>
        </ul>
      </header>

      {/* Focused Above-the-Fold Obsidian Auth Card */}
      <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center px-4 pt-24 pb-12 sm:px-6">
        <div
          id="zerocite-auth-card"
          className="w-full overflow-hidden rounded-[22px] border border-white/15 bg-[#16100d] text-left text-[#fff6ef] shadow-[0_28px_70px_-18px_rgba(20,10,5,0.65)]"
        >
          {/* Dark Chrome Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#120c09] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5b14]" />
              <span className="font-mono text-xs text-white/75">
                zerocite.app / login → {nextPath}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-white/60">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>
                Supabase Auth · {supabaseConfigured ? "Connected" : "Demo Fallback"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12 md:p-8">
            {/* Left Column: Workspace Benefits */}
            <div className="flex flex-col justify-between space-y-5 md:col-span-5">
              <div>
                <span className="inline-flex rounded-full border border-[#ff7a2e40] bg-[#ff5b141a] px-2.5 py-0.5 text-[11px] font-medium text-[#ffc9a3]">
                  Workspace Sign In
                </span>
                <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
                  Sign in to ZeroCite Cloud
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-white/70">
                  Access your private Supabase Postgres workspace, API keys (
                  <code className="text-[#ffc9a3]">zc_live_*</code>), audit history, and live Scrapingdog runs.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-white/75">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a2e]" />
                  5 free cached GEO audits/month included
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a2e]" />
                  Pro (₹1,999/mo) &amp; Agency (₹7,999/mo) Razorpay billing
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a2e]" />
                  Saved workspace monitors &amp; PDF/JSON/Agent exports
                </li>
              </ul>

              <div className="pt-1">
                <Link
                  href="/audit"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#ffc9a3] hover:text-white"
                >
                  <span>Or jump straight into Cached Workbench →</span>
                </Link>
              </div>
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
                        placeholder={
                          authMode === "signup"
                            ? "Minimum 6 characters"
                            : "Enter your password"
                        }
                        className="h-11 w-full rounded-xl border border-white/15 bg-[#140a05] pr-11 pl-3.5 text-sm text-white placeholder:text-white/35"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute inset-y-0 right-1.5 flex items-center px-2 text-white/60 hover:text-white"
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
                    className="rounded-xl border border-rose-400/30 bg-rose-950/60 px-3 py-2 text-xs text-rose-200"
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
                    <span>Sign In to Workspace</span>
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
                  href="/audit?demo=1"
                  className="font-medium text-[#ffc9a3] hover:text-white"
                >
                  Open Workbench Demo →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
