"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

export function LoginForm() {
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!configured) return;
    setLoading(true);
    setError("");
    const { error: authError } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setLoading(false);
    if (authError) setError(authError.message);
    else setSent(true);
  }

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
            {sent ? "Check your inbox" : "Sign in without a password"}
          </h2>
          <p className="mt-3 text-sm font-medium leading-6 text-[#747b75]">
            {sent
              ? `We sent a secure sign-in link to ${email}.`
              : "Enter your email and we’ll send you a secure magic link."}
          </p>

          {sent ? (
            <div className="mt-8 rounded-2xl border border-[#cfe3b2] bg-[#f1f9e6] p-5">
              <CheckCircle2 className="size-8 text-[#5c8b3d]" />
              <p className="mt-3 text-sm font-bold text-[#3d5734]">
                The link expires soon. You can close this tab after opening it.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-4 text-xs font-extrabold text-[#4e7438] underline underline-offset-4"
              >
                Use a different email
              </button>
            </div>
          ) : configured ? (
            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-[#56615a]">
                  Email address
                </span>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#929993]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="input h-12 pl-11"
                  />
                </div>
              </label>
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
                Send magic link
              </Button>
            </form>
          ) : (
            <div className="mt-8 rounded-2xl border border-[#e1dfd6] bg-white p-5 shadow-[0_16px_40px_rgba(32,43,37,0.06)]">
              <p className="text-sm font-bold text-[#344039]">Supabase setup is still needed.</p>
              <p className="mt-2 text-sm leading-6 text-[#737b75]">
                Add the two public project values shown in <code>.env.example</code>, then restart the app to enable magic-link login and cloud sync.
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
            Magic-link authentication by Supabase. No password to remember, and your data stays scoped to your account.
          </p>
        </div>
      </section>
    </main>
  );
}
