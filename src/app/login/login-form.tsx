"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

type AuthMode = "password" | "magic";
type AuthAction = "sign-in" | "sign-up";
type ConfirmationKind = "magic" | "signup" | "recovery";

export function LoginForm() {
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<AuthMode>("password");
  const [action, setAction] = useState<AuthAction>("sign-in");
  const [loading, setLoading] = useState(false);
  const [confirmation, setConfirmation] = useState<ConfirmationKind | null>(null);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!configured) return;
    setLoading(true);
    setError("");
    const supabase = createClient();

    if (mode === "magic") {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      setLoading(false);
      if (authError) setError(authError.message);
      else setConfirmation("magic");
      return;
    }

    if (action === "sign-up") {
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      setLoading(false);
      if (authError) setError(authError.message);
      else if (data.session) window.location.assign("/subscriptions");
      else setConfirmation("signup");
      return;
    }

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (authError) setError(authError.message);
    else window.location.assign("/subscriptions");
  }

  async function handlePasswordRecovery() {
    if (!email) {
      setError("Enter your email address first.");
      return;
    }
    setLoading(true);
    setError("");
    const { error: authError } = await createClient().auth.resetPasswordForEmail(
      email,
      {
        redirectTo: `${window.location.origin}/auth/callback?next=/update-password`,
      },
    );
    setLoading(false);
    if (authError) setError(authError.message);
    else setConfirmation("recovery");
  }

  const title = confirmation
    ? "Check your inbox"
    : action === "sign-up"
      ? "Create your account"
      : mode === "password"
        ? "Welcome back"
        : "Get a one-time sign-in link";

  return (
    <main className="grid min-h-screen bg-[#f4f3ee] lg:grid-cols-[1.05fr_0.95fr]">
      <section className="flex min-h-[44vh] flex-col justify-between overflow-hidden bg-[#18392c] p-7 text-white sm:p-10 lg:min-h-screen lg:p-14">
        <BrandMark inverse />
        <div className="relative z-10 my-14 max-w-xl lg:my-0">
          <span className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.15em] text-[#d8f7aa]">
            Your budget&apos;s new best friend
          </span>
          <h1 className="mt-6 text-5xl font-black leading-[0.98] tracking-[-0.065em] sm:text-6xl lg:text-7xl">
            Recurring charges,
            <span className="block text-[#b9e86f]">finally tamed.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base font-medium leading-7 text-white/65 sm:text-lg">
            Keep every subscription, renewal, and monthly total in one calm place—without connecting a bank account.
          </p>
        </div>
        <div className="hidden grid-cols-3 gap-3 lg:grid">
          {["Calendar clarity", "CAD by default", "Private by design"].map(
            (item, index) => (
              <div key={item} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-black text-[#b9e86f]">0{index + 1}</p>
                <p className="mt-2 text-sm font-bold text-white/80">{item}</p>
              </div>
            ),
          )}
        </div>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#829083]">
            Welcome to Subscription Monster
          </p>
          <h2 className="mt-3 text-3xl font-black tracking-[-0.05em] text-[#17231d] sm:text-4xl">
            {title}
          </h2>
          <p className="mt-3 text-sm font-medium leading-6 text-[#747b75]">
            {confirmation === "magic"
              ? `We sent a secure sign-in link to ${email}.`
              : confirmation === "recovery"
                ? `We sent a password setup link to ${email}.`
              : confirmation === "signup"
                ? `Confirm ${email} to finish creating your account.`
                : action === "sign-up"
                  ? "Create one account, then stay signed in on this device."
                  : mode === "password"
                    ? "Use your email and password. Your session stays active between visits."
                    : "Use a magic link when you do not want to enter your password."}
          </p>

          {confirmation ? (
            <div className="mt-8 rounded-2xl border border-[#cfe3b2] bg-[#f1f9e6] p-5">
              <CheckCircle2 className="size-8 text-[#5c8b3d]" />
              <p className="mt-3 text-sm font-bold text-[#3d5734]">
                {confirmation === "magic"
                  ? "Open the link to sign in. You will remain signed in on this device until you sign out."
                  : confirmation === "recovery"
                    ? "Open the link once to choose a password. Future sign-ins will use that password instead of a magic link."
                  : "Open the confirmation email once, then return here and sign in with your password."}
              </p>
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="mt-4 text-xs font-extrabold text-[#4e7438] underline underline-offset-4"
              >
                Back to sign in
              </button>
            </div>
          ) : configured ? (
            <>
              {action === "sign-in" && (
                <div className="mt-7 grid grid-cols-2 rounded-xl border border-[#deddd5] bg-[#ebeae4] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("password");
                      setError("");
                    }}
                    className={`flex h-9 items-center justify-center gap-2 rounded-lg text-xs font-extrabold transition ${
                      mode === "password"
                        ? "bg-white text-[#18392c] shadow-sm"
                        : "text-[#777f79]"
                    }`}
                  >
                    <KeyRound className="size-3.5" /> Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("magic");
                      setError("");
                    }}
                    className={`flex h-9 items-center justify-center gap-2 rounded-lg text-xs font-extrabold transition ${
                      mode === "magic"
                        ? "bg-white text-[#18392c] shadow-sm"
                        : "text-[#777f79]"
                    }`}
                  >
                    <Mail className="size-3.5" /> Magic link
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <label className="block">
                  <span className="mb-2 block text-xs font-bold text-[#56615a]">
                    Email address
                  </span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#929993]" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      className="input input-with-icon h-12"
                    />
                  </div>
                </label>

                {(mode === "password" || action === "sign-up") && (
                  <label className="block">
                    <span className="mb-2 block text-xs font-bold text-[#56615a]">
                      Password
                    </span>
                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#929993]" />
                      <input
                        type="password"
                        required
                        minLength={8}
                        autoComplete={action === "sign-up" ? "new-password" : "current-password"}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder={action === "sign-up" ? "At least 8 characters" : "Your password"}
                        className="input input-with-icon h-12"
                      />
                    </div>
                  </label>
                )}

                {mode === "password" && action === "sign-in" && (
                  <div className="-mt-1 text-right">
                    <button
                      type="button"
                      onClick={handlePasswordRecovery}
                      disabled={loading}
                      className="text-xs font-extrabold text-[#416c55] underline underline-offset-4 disabled:opacity-50"
                    >
                      Forgot or need a password?
                    </button>
                  </div>
                )}

                {error && (
                  <p className="rounded-xl bg-[#fff0ed] px-4 py-3 text-sm font-semibold text-[#a84436]">
                    {error}
                  </p>
                )}
                <Button type="submit" className="h-12 w-full" disabled={loading}>
                  {loading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ArrowRight className="size-4" />
                  )}
                  {action === "sign-up"
                    ? "Create account"
                    : mode === "magic"
                      ? "Send magic link"
                      : "Sign in"}
                </Button>
              </form>

              <p className="mt-5 text-center text-xs font-semibold text-[#7b827c]">
                {action === "sign-in" ? "New to Subscription Monster?" : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAction((current) => (current === "sign-in" ? "sign-up" : "sign-in"));
                    setMode("password");
                    setError("");
                  }}
                  className="font-extrabold text-[#315f49] underline underline-offset-4"
                >
                  {action === "sign-in" ? "Create an account" : "Sign in"}
                </button>
              </p>
            </>
          ) : (
            <div className="mt-8 rounded-2xl border border-[#e1dfd6] bg-white p-5 shadow-[0_16px_40px_rgba(32,43,37,0.06)]">
              <p className="text-sm font-bold text-[#344039]">Supabase setup is still needed.</p>
              <p className="mt-2 text-sm leading-6 text-[#737b75]">
                Add the two public project values shown in <code>.env.example</code>, then restart the app to enable account login and cloud sync.
              </p>
              <a
                href="/subscriptions"
                className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#18392c] px-4 text-sm font-bold text-white"
              >
                Explore the working demo <ArrowRight className="size-4" />
              </a>
            </div>
          )}

          <p className="mt-8 text-center text-[11px] font-semibold leading-5 text-[#979c97]">
            Secure authentication by Supabase. Password sessions persist on this device; magic links remain available as a fallback.
          </p>
        </div>
      </section>
    </main>
  );
}
