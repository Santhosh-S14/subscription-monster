"use client";

import { useState } from "react";
import { ArrowRight, Loader2, LockKeyhole } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

export function PasswordForm() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);
    setError("");
    const { error: authError } = await createClient().auth.updateUser({ password });
    setLoading(false);
    if (authError) setError(authError.message);
    else window.location.assign("/subscriptions");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f3ee] p-6">
      <div className="w-full max-w-md">
        <BrandMark />
        <div className="mt-8 rounded-3xl border border-[#deddd5] bg-white p-6 shadow-[0_20px_60px_rgba(32,43,37,0.08)] sm:p-8">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#829083]">
            Account security
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-[-0.05em] text-[#17231d]">
            Choose your password
          </h1>
          <p className="mt-3 text-sm font-medium leading-6 text-[#747b75]">
            You only need to do this once. Your session will remain active on this device.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <PasswordField
              label="New password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
            />
            <PasswordField
              label="Confirm password"
              value={confirmation}
              onChange={setConfirmation}
              autoComplete="new-password"
            />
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
              Save password
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-bold text-[#56615a]">{label}</span>
      <div className="relative">
        <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#929993]" />
        <input
          type="password"
          required
          minLength={8}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          placeholder="At least 8 characters"
          className="input input-with-icon h-12"
        />
      </div>
    </label>
  );
}
