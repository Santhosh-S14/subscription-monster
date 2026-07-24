"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import styles from "./login.module.css";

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
        ? "Sign in to your calendar"
        : "Email yourself a sign-in link";

  return (
    <main className={styles.shell}>
      <section className={styles.visual}>
        <div className={styles.visualGrain} aria-hidden="true" />
        <Link href="/" className={styles.brandLink} aria-label="Subscription Monster home">
          <BrandMark inverse />
        </Link>

        <div className={styles.visualCopy}>
          <p>Your month is waiting.</p>
          <h1>Pick up where your charges left off.</h1>
          <span>
            One private calendar for every recurring payment—nothing else to
            connect.
          </span>
        </div>

        <div className={styles.quietOrbit} aria-hidden="true">
          <div className={`${styles.authSlip} ${styles.authSlipOne}`}>
            <i>N</i>
            <span><b>Netflix</b><small>Jul 08</small></span>
            <strong>$22.99</strong>
          </div>
          <div className={`${styles.authSlip} ${styles.authSlipTwo}`}>
            <i>A</i>
            <span><b>Adobe CC</b><small>Jul 17</small></span>
            <strong>$29.99</strong>
          </div>
          <div className={styles.authTotal}>
            <small>July</small>
            <b>$147</b>
            <span>8 subscriptions</span>
          </div>
        </div>

        <div className={styles.privacyNote}>
          <ShieldCheck aria-hidden="true" />
          <span><b>Private by design</b>No bank connection required</span>
        </div>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.formWrap}>
          <div className={styles.formTop}>
            <Link href="/" className={styles.backLink}>
              <ArrowLeft aria-hidden="true" /> Back home
            </Link>
            <ThemeToggle />
          </div>

          <div className={styles.formHeading}>
            <p>Subscription Monster</p>
            <h2>{title}</h2>
            <span>
              {confirmation === "magic"
                ? `A secure sign-in link is on its way to ${email}.`
                : confirmation === "recovery"
                  ? `A password setup link is on its way to ${email}.`
                  : confirmation === "signup"
                    ? `Confirm ${email} to finish creating your account.`
                    : action === "sign-up"
                      ? "Set up your private subscription calendar."
                      : mode === "password"
                        ? "Use the details you chose when you created your account."
                        : "Use a one-time link if you would rather skip your password."}
            </span>
          </div>

          {confirmation ? (
            <div className={styles.confirmation}>
              <CheckCircle2 aria-hidden="true" />
              <p>
                {confirmation === "magic"
                  ? "Open the link to sign in. You will stay signed in on this device until you sign out."
                  : confirmation === "recovery"
                    ? "Open the link once to choose a password for future visits."
                    : "Open the confirmation email once, then return here and sign in."}
              </p>
              <button type="button" onClick={() => setConfirmation(null)}>
                Back to sign in
              </button>
            </div>
          ) : configured ? (
            <>
              {action === "sign-in" && (
                <div className={styles.modeSwitch} aria-label="Sign-in method">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("password");
                      setError("");
                    }}
                    className={mode === "password" ? styles.modeActive : undefined}
                  >
                    <KeyRound aria-hidden="true" /> Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("magic");
                      setError("");
                    }}
                    className={mode === "magic" ? styles.modeActive : undefined}
                  >
                    <Mail aria-hidden="true" /> Magic link
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className={styles.form}>
                <label>
                  <span>Email address</span>
                  <div className={styles.inputWrap}>
                    <Mail aria-hidden="true" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      className="input input-with-icon"
                    />
                  </div>
                </label>

                {(mode === "password" || action === "sign-up") && (
                  <label>
                    <span>Password</span>
                    <div className={styles.inputWrap}>
                      <LockKeyhole aria-hidden="true" />
                      <input
                        type="password"
                        required
                        minLength={8}
                        autoComplete={
                          action === "sign-up" ? "new-password" : "current-password"
                        }
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder={
                          action === "sign-up" ? "At least 8 characters" : "Your password"
                        }
                        className="input input-with-icon"
                      />
                    </div>
                  </label>
                )}

                {mode === "password" && action === "sign-in" && (
                  <button
                    type="button"
                    onClick={handlePasswordRecovery}
                    disabled={loading}
                    className={styles.forgot}
                  >
                    Forgot or need a password?
                  </button>
                )}

                {error && <p className={styles.error}>{error}</p>}

                <Button type="submit" className={styles.submit} disabled={loading}>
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

              <p className={styles.accountSwitch}>
                {action === "sign-in"
                  ? "New to Subscription Monster?"
                  : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAction((current) =>
                      current === "sign-in" ? "sign-up" : "sign-in",
                    );
                    setMode("password");
                    setError("");
                  }}
                >
                  {action === "sign-in" ? "Create an account" : "Sign in"}
                </button>
              </p>
            </>
          ) : (
            <div className={styles.demoCard}>
              <p>Supabase setup is still needed.</p>
              <span>
                Add the two public project values shown in <code>.env.example</code>,
                then restart the app to enable login and cloud sync.
              </span>
              <Link href="/subscriptions">
                Explore the working demo <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          )}

          <p className={styles.securityLine}>
            Secure authentication by Supabase. Password sessions persist on
            this device; magic links remain available as a fallback.
          </p>
        </div>
      </section>
    </main>
  );
}
