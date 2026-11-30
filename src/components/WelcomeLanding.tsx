"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Menu,
} from "lucide-react";
import { ZeroCiteMark } from "@/components/ui/zerocite-mark";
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
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#140a05]/60 ring-1 ring-white/15">
              <ZeroCiteMark className="h-4 w-4" />
            </span>
            <span className="zerocite-gradient-text">ZeroCite</span>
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

      {/* Focused Landing-Aligned Auth Card */}
      <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-4 pt-28 pb-16 sm:px-6">
        <div
          id="zerocite-auth-card"
          className="w-full rounded-[28px] bg-white p-6 text-left text-[#1a0e08] shadow-[0_24px_60px_-24px_rgba(20,10,5,0.24)] ring-1 ring-[#1a0e08]/8 sm:p-10"
        >
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-10">
            {/* Left Column: ZeroCite Cloud Overview */}
            <div className="flex flex-col justify-between space-y-6 md:col-span-5">
              <div>
                <p className="font-mono text-xs text-[#7a2306]">
                  <span className="zerocite-gradient-text font-semibold">ZeroCite</span> Cloud · {supabaseConfigured ? "Connected" : "Demo Mode"}
                </p>
                <h1 className="mt-2.5 text-3xl font-semibold tracking-[-0.04em] text-[#1a0e08] sm:text-[36px] sm:leading-[1.08]">
                  Sign in to <span className="zerocite-gradient-text">ZeroCite</span> Cloud
                </h1>
                <p className="mt-3 text-[15px] leading-relaxed text-[#57443a]">
                  Save audit history, manage{" "}
                  <code className="rounded bg-[#f8f4ee] px-1.5 py-0.5 font-mono text-xs text-[#1a0e08]">
                    zc_live_*
                  </code>{" "}
                  API keys, and run live Scrapingdog captures across all four
                  surfaces.
                </p>
              </div>

              <div className="space-y-2.5 border-t border-[#1a0e08]/10 pt-5 text-sm text-[#57443a]">
                <p>5 free cached GEO audits/month included</p>
                <p>Pro (₹1,999/mo) &amp; Agency (₹7,999/mo) plans</p>
                <p>Saved workspace monitors &amp; Markdown / JSON-LD exports</p>
              </div>

              <div>
                <Link
                  href="/audit"
                  className="ts-btn ts-btn-light h-11 px-4 text-[14.5px]"
                >
                  <span>Open GEO Workbench</span>
                  <ArrowRight className="arrow h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Right Column: Accessible Supabase Auth Form */}
            <div className="rounded-[20px] border border-[#1a0e08]/8 bg-[#f8f4ee] p-5 sm:p-6 md:col-span-7">
              <div className="mb-5 flex gap-1 rounded-xl bg-[#ede5da] p-1 text-xs">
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
                        ? "bg-white text-[#1a0e08] shadow-xs"
                        : "text-[#57443a] hover:text-[#1a0e08]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="email"
                    className="mb-1.5 block text-xs font-medium text-[#1a0e08]"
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
                    className="zc-input h-11 w-full rounded-xl border border-[#1a0e08]/12 bg-white px-3.5 text-sm text-[#1a0e08] placeholder:text-[#8c7a70] focus:border-[#c2410c] focus:ring-2 focus:ring-[#c2410c]/25 focus:outline-none"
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
                      className="mb-1.5 block text-xs font-medium text-[#1a0e08]"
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
                        className="zc-input h-11 w-full rounded-xl border border-[#1a0e08]/12 bg-white pr-11 pl-3.5 text-sm text-[#1a0e08] placeholder:text-[#8c7a70] focus:border-[#c2410c] focus:ring-2 focus:ring-[#c2410c]/25 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute inset-y-0 right-1.5 flex items-center px-2 text-[#57443a] hover:text-[#1a0e08]"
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
                    className="rounded-xl border border-rose-500/25 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                  >
                    {errorMsg}
                  </div>
                )}

                {statusMsg && (
                  <div
                    role="status"
                    className="rounded-xl border border-emerald-600/25 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
                  >
                    {statusMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="ts-btn ts-btn-dark h-11 w-full justify-center disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Authenticating…</span>
                    </>
                  ) : authMode === "signin" ? (
                    <>
                      <span>Sign In to Workspace</span>
                      <ArrowRight className="arrow h-4 w-4" aria-hidden="true" />
                    </>
                  ) : authMode === "signup" ? (
                    <>
                      <span>Create Free Account</span>
                      <ArrowRight className="arrow h-4 w-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <Mail className="h-4 w-4" aria-hidden="true" />
                      <span>Send Magic Sign-In Link</span>
                    </>
                  )}
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#1a0e08]/10 pt-4">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="ts-btn ts-btn-light h-10 px-4 text-[13.5px]"
                >
                  <span>Continue with Google</span>
                </button>
                <Link
                  href="/audit?demo=1"
                  className="text-[13.5px] font-medium text-[#7a2306] underline-offset-4 hover:underline"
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
