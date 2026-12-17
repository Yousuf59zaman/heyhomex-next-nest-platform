"use client";

import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Megaphone,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type { RoleSlug } from "@/types/auth";

export type AccessView = "signin" | "signup" | "forgot" | "reviewer";

type CitizenRole = "KAMAINA" | "MILITARY" | "INVESTOR";
type SignupStep = "email" | "code" | "profile";
type ResetStep = "email" | "code" | "password" | "done";

interface ApiPayload<T = undefined> {
  status: boolean;
  message?: string | string[];
  data?: T;
}

interface ProviderState {
  google: { enabled: boolean; label: string };
  apple: { enabled: boolean; label: string };
  facebook: { enabled: boolean; label: string };
}

const citizenRoles: Array<{
  role: CitizenRole;
  title: string;
  description: string;
}> = [
  {
    role: "KAMAINA",
    title: "Kama'aina",
    description: "Homes, local insights, and lifestyle fit",
  },
  {
    role: "MILITARY",
    title: "Military",
    description: "Relocation-focused property discovery",
  },
  {
    role: "INVESTOR",
    title: "Investor",
    description: "Property opportunities and market workflows",
  },
];

const signInRoles: Array<{ role: RoleSlug | ""; label: string }> = [
  { role: "", label: "My default workspace" },
  { role: "KAMAINA", label: "Kama'aina" },
  { role: "MILITARY", label: "Military" },
  { role: "INVESTOR", label: "Investor" },
  { role: "AGENT", label: "Agent" },
  { role: "ADVERTISER", label: "Advertiser" },
];

const reviewerRoles: Array<{
  role: RoleSlug;
  title: string;
  description: string;
  icon: typeof UserRound;
}> = [
  {
    role: "KAMAINA",
    title: "Kama'aina",
    description: "Explore homes, saved listings, media, and local insights.",
    icon: UserRound,
  },
  {
    role: "MILITARY",
    title: "Military",
    description: "Browse relocation-focused homes and community resources.",
    icon: ShieldCheck,
  },
  {
    role: "INVESTOR",
    title: "Investor",
    description: "Review property opportunities and investment workflows.",
    icon: Building2,
  },
  {
    role: "AGENT",
    title: "Agent",
    description: "Manage leads, appointments, and property listings.",
    icon: Building2,
  },
  {
    role: "ADVERTISER",
    title: "Advertiser",
    description: "Manage campaigns, placements, and performance.",
    icon: Megaphone,
  },
  {
    role: "ADMIN",
    title: "Admin",
    description: "Review CMS, users, listings, and platform analytics.",
    icon: ShieldCheck,
  },
];

const inputClass =
  "mt-2 min-h-12 w-full rounded-xl border border-[#dce3e9] bg-white px-4 text-sm text-[#26323c] outline-none transition placeholder:text-[#9aa6b0] focus:border-[#ff6666] focus:ring-4 focus:ring-[#ff6666]/10";

export function ReviewerAccessModal({
  open,
  onClose,
  initialRole,
  initialView = "signin",
}: {
  open: boolean;
  onClose: () => void;
  initialRole?: RoleSlug;
  initialView?: AccessView;
}) {
  const router = useRouter();
  const [view, setView] = useState<AccessView>(initialView);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingRole, setLoadingRole] = useState<RoleSlug | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [providers, setProviders] = useState<ProviderState | null>(null);

  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [signInRole, setSignInRole] = useState<RoleSlug | "">(initialRole ?? "");

  const [signupStep, setSignupStep] = useState<SignupStep>("email");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupCode, setSignupCode] = useState("");
  const [registrationToken, setRegistrationToken] = useState("");
  const [signupRole, setSignupRole] = useState<CitizenRole>(
    citizenRoleOf(initialRole ?? ""),
  );
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [profession, setProfession] = useState("");
  const [phone, setPhone] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupPasswordConfirmation, setSignupPasswordConfirmation] = useState("");
  const [reviewerCode, setReviewerCode] = useState("");

  const [resetStep, setResetStep] = useState<ResetStep>("email");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirmation, setResetConfirmation] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    void fetch("/api/backend/auth/social/providers", { cache: "no-store" })
      .then(async (response) => {
        const payload = (await response.json()) as ApiPayload<ProviderState>;
        if (response.ok && payload.data && active) setProviders(payload.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open]);

  const orderedReviewerRoles = useMemo(
    () =>
      initialRole
        ? [
            ...reviewerRoles.filter(({ role }) => role === initialRole),
            ...reviewerRoles.filter(({ role }) => role !== initialRole),
          ]
        : reviewerRoles,
    [initialRole],
  );

  if (!open) return null;

  const clearFeedback = () => {
    setError("");
    setMessage("");
  };

  const changeView = (next: AccessView) => {
    clearFeedback();
    setShowPassword(false);
    setView(next);
  };

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const payload = await requestJson<{ redirect: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: signInEmail,
          password: signInPassword,
          ...(signInRole ? { role: signInRole } : {}),
        }),
      });
      if (!payload.data) throw new Error("Sign in response was incomplete.");
      router.push(payload.data.redirect);
      router.refresh();
    } catch (reason) {
      setError(errorMessage(reason, "Sign in failed."));
      setBusy(false);
    }
  };

  const requestSignupCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const payload = await requestJson<{ expires_in: number; reviewer_code?: string }>(
        "/api/backend/auth/register/request",
        { method: "POST", body: JSON.stringify({ email: signupEmail }) },
      );
      setReviewerCode(payload.data?.reviewer_code ?? "");
      setMessage("We sent a six-digit verification code to your email.");
      setSignupStep("code");
    } catch (reason) {
      setError(errorMessage(reason, "Verification code could not be sent."));
    } finally {
      setBusy(false);
    }
  };

  const verifySignupCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const payload = await requestJson<{ registration_token: string }>(
        "/api/backend/auth/register/verify",
        {
          method: "POST",
          body: JSON.stringify({ email: signupEmail, code: signupCode }),
        },
      );
      if (!payload.data?.registration_token) {
        throw new Error("Verification response was incomplete.");
      }
      setRegistrationToken(payload.data.registration_token);
      setMessage("Email verified. Complete your member profile.");
      setSignupStep("profile");
    } catch (reason) {
      setError(errorMessage(reason, "Verification code was not accepted."));
    } finally {
      setBusy(false);
    }
  };

  const register = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    if (signupPassword !== signupPasswordConfirmation) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const payload = await requestJson<{ redirect: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          registration_token: registrationToken,
          first_name: firstName,
          last_name: lastName,
          password: signupPassword,
          role: signupRole,
          ...(profession.trim() ? { profession } : {}),
          ...(phone.trim() ? { phone } : {}),
        }),
      });
      if (!payload.data) throw new Error("Registration response was incomplete.");
      router.push(payload.data.redirect);
      router.refresh();
    } catch (reason) {
      setError(errorMessage(reason, "Account could not be created."));
      setBusy(false);
    }
  };

  const requestResetCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const payload = await requestJson<{ expires_in: number; reviewer_code?: string }>(
        "/api/backend/auth/password/forgot",
        { method: "POST", body: JSON.stringify({ email: resetEmail }) },
      );
      setReviewerCode(payload.data?.reviewer_code ?? "");
      setMessage("If the account is eligible, a verification code has been sent.");
      setResetStep("code");
    } catch (reason) {
      setError(errorMessage(reason, "Password reset could not be started."));
    } finally {
      setBusy(false);
    }
  };

  const verifyResetCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    setBusy(true);
    try {
      const payload = await requestJson<{ reset_token: string }>(
        "/api/backend/auth/password/verify",
        {
          method: "POST",
          body: JSON.stringify({ email: resetEmail, code: resetCode }),
        },
      );
      if (!payload.data?.reset_token) {
        throw new Error("Verification response was incomplete.");
      }
      setResetToken(payload.data.reset_token);
      setMessage("Code accepted. Choose a new password.");
      setResetStep("password");
    } catch (reason) {
      setError(errorMessage(reason, "Verification code was not accepted."));
    } finally {
      setBusy(false);
    }
  };

  const completeReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearFeedback();
    if (resetPassword !== resetConfirmation) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await requestJson("/api/backend/auth/password/reset", {
        method: "POST",
        body: JSON.stringify({ reset_token: resetToken, password: resetPassword }),
      });
      setResetStep("done");
      setMessage("Your password is updated. You can sign in now.");
    } catch (reason) {
      setError(errorMessage(reason, "Password could not be updated."));
    } finally {
      setBusy(false);
    }
  };

  const reviewerLogin = async (role: RoleSlug) => {
    setLoadingRole(role);
    clearFeedback();
    try {
      const payload = await requestJson<{ redirect: string }>("/api/auth/reviewer", {
        method: "POST",
        body: JSON.stringify({ role }),
      });
      if (!payload.data) throw new Error("Reviewer response was incomplete.");
      router.push(payload.data.redirect);
      router.refresh();
    } catch (reason) {
      setError(errorMessage(reason, "Reviewer access is unavailable."));
      setLoadingRole(null);
    }
  };

  const googleSignIn = async () => {
    clearFeedback();
    setBusy(true);
    try {
      const role = view === "signup" ? signupRole : citizenRoleOf(signInRole);
      const payload = await requestJson<{ authorization_url: string }>(
        `/api/backend/auth/google/url?role=${role}`,
      );
      if (!payload.data?.authorization_url) {
        throw new Error("Google authorization response was incomplete.");
      }
      window.location.assign(payload.data.authorization_url);
    } catch (reason) {
      setError(errorMessage(reason, "Google sign-in is unavailable."));
      setBusy(false);
    }
  };

  const title =
    view === "signin"
      ? "Welcome back"
      : view === "signup"
        ? "Create your HeyHomex account"
        : view === "forgot"
          ? "Reset your password"
          : "Choose a reviewer workspace";

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-[#081018]/75 px-3 py-4 backdrop-blur-sm sm:px-4 sm:py-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="access-modal-title"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="my-auto w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="grid lg:grid-cols-[0.78fr_1.22fr]">
          <aside className="hidden bg-[radial-gradient(circle_at_top,#35485a,transparent_48%),#121a22] p-8 text-white lg:flex lg:flex-col">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#ff6666] shadow-lg shadow-[#ff6666]/25">
              <Sparkles className="size-6" />
            </span>
            <p className="mt-8 text-xs font-bold uppercase tracking-[0.24em] text-white/45">
              Homex Hawaii
            </p>
            <h2 className="mt-3 text-3xl font-bold leading-tight">
              A better way to discover your place in Hawaii.
            </h2>
            <p className="mt-4 text-sm leading-6 text-white/60">
              Secure member access, role-aware workspaces, personalized property discovery,
              and local lifestyle insights in one platform.
            </p>
            <div className="mt-auto space-y-3 pt-10 text-sm text-white/70">
              {[
                "Verified email registration",
                "Personalized onboarding",
                "Protected role-based workspaces",
              ].map((item) => (
                <p key={item} className="flex items-center gap-3">
                  <span className="grid size-6 place-items-center rounded-full bg-white/10">
                    <Check className="size-3.5" />
                  </span>
                  {item}
                </p>
              ))}
            </div>
          </aside>

          <section className="max-h-[calc(100vh-2rem)] overflow-y-auto p-5 sm:p-8 lg:max-h-[calc(100vh-4rem)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#7c8994]">
                  {view === "reviewer" ? "Portfolio access" : "Secure account access"}
                </p>
                <h2 id="access-modal-title" className="mt-2 text-2xl font-bold text-[#121a22]">
                  {title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 rounded-full border border-[#dbe2e8] p-2 text-[#566573] hover:bg-[#f2f5f7]"
                aria-label="Close account access"
              >
                <X className="size-5" />
              </button>
            </div>

            {view !== "forgot" ? (
              <div className="mt-6 grid grid-cols-3 rounded-xl bg-[#f1f4f6] p-1 text-sm font-bold">
                {([
                  ["signin", "Sign in"],
                  ["signup", "Sign up"],
                  ["reviewer", "Reviewer"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => changeView(value)}
                    className={`rounded-lg px-2 py-2.5 transition ${
                      view === value ? "bg-white text-[#121a22] shadow-sm" : "text-[#71808c]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}

            {view === "signin" ? (
              <form onSubmit={signIn} className="mt-6 space-y-4">
                {initialRole === "AGENT" || initialRole === "ADVERTISER" ? (
                  <PanelNotice role={initialRole} />
                ) : null}
                <Field label="Email address">
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 mt-1 size-4 -translate-y-1/2 text-[#8c99a4]" />
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={signInEmail}
                      onChange={(event) => setSignInEmail(event.target.value)}
                      className={`${inputClass} pl-11`}
                      placeholder="you@example.com"
                    />
                  </div>
                </Field>
                <Field label="Password">
                  <PasswordInput
                    value={signInPassword}
                    onChange={setSignInPassword}
                    visible={showPassword}
                    onToggle={() => setShowPassword((current) => !current)}
                    autoComplete="current-password"
                  />
                </Field>
                <label className="block text-sm font-semibold text-[#344653]">
                  Open workspace
                  <select
                    value={signInRole}
                    onChange={(event) => setSignInRole(event.target.value as RoleSlug | "")}
                    className={inputClass}
                  >
                    {signInRoles.map(({ role, label }) => (
                      <option key={role || "default"} value={role}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => changeView("forgot")}
                    className="text-sm font-bold text-[#db5151] hover:text-[#b63a3a]"
                  >
                    Forgot password?
                  </button>
                </div>
                <Feedback error={error} message={message} reviewerCode={reviewerCode} />
                <PrimaryButton busy={busy} label="Sign in securely" />
                <SocialAccess
                  providers={providers}
                  busy={busy}
                  onGoogle={() => void googleSignIn()}
                />
              </form>
            ) : null}

            {view === "signup" ? (
              <div className="mt-6">
                <StepHeader
                  current={signupStep === "email" ? 1 : signupStep === "code" ? 2 : 3}
                  labels={["Email", "Verify", "Profile"]}
                />
                {signupStep === "email" ? (
                  <form onSubmit={requestSignupCode} className="mt-6 space-y-4">
                    <RoleChoices value={signupRole} onChange={setSignupRole} />
                    <Field label="Email address">
                      <input
                        type="email"
                        autoComplete="email"
                        required
                        value={signupEmail}
                        onChange={(event) => setSignupEmail(event.target.value)}
                        className={inputClass}
                        placeholder="you@example.com"
                      />
                    </Field>
                    <p className="rounded-xl bg-[#f5f7f9] px-4 py-3 text-xs leading-5 text-[#6d7b87]">
                      Agent and advertiser accounts are provisioned after business verification.
                      Use the relevant panel sign-in or contact the platform team.
                    </p>
                    <Feedback error={error} message={message} reviewerCode={reviewerCode} />
                    <PrimaryButton busy={busy} label="Send verification code" />
                    <SocialAccess
                      providers={providers}
                      busy={busy}
                      onGoogle={() => void googleSignIn()}
                    />
                  </form>
                ) : null}
                {signupStep === "code" ? (
                  <form onSubmit={verifySignupCode} className="mt-6 space-y-4">
                    <BackButton
                      label="Change email"
                      onClick={() => {
                        clearFeedback();
                        setSignupStep("email");
                      }}
                    />
                    <p className="text-sm leading-6 text-[#6b7985]">
                      Enter the code sent to <strong className="text-[#26323c]">{signupEmail}</strong>.
                    </p>
                    <CodeInput value={signupCode} onChange={setSignupCode} />
                    <Feedback error={error} message={message} reviewerCode={reviewerCode} />
                    <PrimaryButton busy={busy} label="Verify email" />
                  </form>
                ) : null}
                {signupStep === "profile" ? (
                  <form onSubmit={register} className="mt-6 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="First name">
                        <input
                          autoComplete="given-name"
                          required
                          maxLength={80}
                          value={firstName}
                          onChange={(event) => setFirstName(event.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Last name">
                        <input
                          autoComplete="family-name"
                          required
                          maxLength={80}
                          value={lastName}
                          onChange={(event) => setLastName(event.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Profession (optional)">
                        <input
                          autoComplete="organization-title"
                          maxLength={120}
                          value={profession}
                          onChange={(event) => setProfession(event.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Phone (optional)">
                        <input
                          type="tel"
                          autoComplete="tel"
                          maxLength={30}
                          value={phone}
                          onChange={(event) => setPhone(event.target.value)}
                          className={inputClass}
                        />
                      </Field>
                    </div>
                    <Field label="Password">
                      <PasswordInput
                        value={signupPassword}
                        onChange={setSignupPassword}
                        visible={showPassword}
                        onToggle={() => setShowPassword((current) => !current)}
                        autoComplete="new-password"
                      />
                    </Field>
                    <Field label="Confirm password">
                      <PasswordInput
                        value={signupPasswordConfirmation}
                        onChange={setSignupPasswordConfirmation}
                        visible={showPassword}
                        onToggle={() => setShowPassword((current) => !current)}
                        autoComplete="new-password"
                      />
                    </Field>
                    <p className="text-xs leading-5 text-[#7a8792]">
                      Use at least 8 characters with uppercase, lowercase, a number, and a special character.
                    </p>
                    <Feedback error={error} message={message} reviewerCode="" />
                    <PrimaryButton busy={busy} label="Create account" />
                  </form>
                ) : null}
              </div>
            ) : null}

            {view === "forgot" ? (
              <div className="mt-6">
                <BackButton label="Back to sign in" onClick={() => changeView("signin")} />
                <StepHeader
                  current={resetStep === "email" ? 1 : resetStep === "code" ? 2 : resetStep === "password" ? 3 : 4}
                  labels={["Account", "Verify", "Reset", "Done"]}
                />
                {resetStep === "email" ? (
                  <form onSubmit={requestResetCode} className="mt-6 space-y-4">
                    <Field label="Account email">
                      <input
                        type="email"
                        autoComplete="email"
                        required
                        value={resetEmail}
                        onChange={(event) => setResetEmail(event.target.value)}
                        className={inputClass}
                        placeholder="you@example.com"
                      />
                    </Field>
                    <Feedback error={error} message={message} reviewerCode={reviewerCode} />
                    <PrimaryButton busy={busy} label="Send reset code" />
                  </form>
                ) : null}
                {resetStep === "code" ? (
                  <form onSubmit={verifyResetCode} className="mt-6 space-y-4">
                    <p className="text-sm leading-6 text-[#6b7985]">
                      Enter the verification code for <strong>{resetEmail}</strong>.
                    </p>
                    <CodeInput value={resetCode} onChange={setResetCode} />
                    <Feedback error={error} message={message} reviewerCode={reviewerCode} />
                    <PrimaryButton busy={busy} label="Verify reset code" />
                  </form>
                ) : null}
                {resetStep === "password" ? (
                  <form onSubmit={completeReset} className="mt-6 space-y-4">
                    <Field label="New password">
                      <PasswordInput
                        value={resetPassword}
                        onChange={setResetPassword}
                        visible={showPassword}
                        onToggle={() => setShowPassword((current) => !current)}
                        autoComplete="new-password"
                      />
                    </Field>
                    <Field label="Confirm new password">
                      <PasswordInput
                        value={resetConfirmation}
                        onChange={setResetConfirmation}
                        visible={showPassword}
                        onToggle={() => setShowPassword((current) => !current)}
                        autoComplete="new-password"
                      />
                    </Field>
                    <Feedback error={error} message={message} reviewerCode="" />
                    <PrimaryButton busy={busy} label="Update password" />
                  </form>
                ) : null}
                {resetStep === "done" ? (
                  <div className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                    <span className="mx-auto grid size-12 place-items-center rounded-full bg-emerald-600 text-white">
                      <Check className="size-6" />
                    </span>
                    <h3 className="mt-4 text-lg font-bold text-emerald-950">Password updated</h3>
                    <p className="mt-2 text-sm text-emerald-800">Your new password is ready to use.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSignInEmail(resetEmail);
                        changeView("signin");
                      }}
                      className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#121a22] px-5 py-3 text-sm font-bold text-white"
                    >
                      Continue to sign in <ArrowRight className="size-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {view === "reviewer" ? (
              <div className="mt-6">
                <p className="text-sm leading-6 text-[#617081]">
                  Open a seeded PostgreSQL workspace with a real role-protected session. No credentials are required.
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {orderedReviewerRoles.map(({ role, title: roleTitle, description, icon: Icon }) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => void reviewerLogin(role)}
                      disabled={loadingRole !== null}
                      className="group flex min-h-28 items-start gap-4 rounded-2xl border border-[#dce3e9] p-4 text-left transition hover:-translate-y-0.5 hover:border-[#8195a8] hover:shadow-lg disabled:cursor-wait disabled:opacity-60"
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#121a22] text-white">
                        {loadingRole === role ? <LoaderCircle className="size-5 animate-spin" /> : <Icon className="size-5" />}
                      </span>
                      <span>
                        <span className="block font-bold text-[#121a22]">
                          {loadingRole === role ? "Opening…" : roleTitle}
                        </span>
                        <span className="mt-1 block text-sm leading-5 text-[#6a7886]">{description}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <Feedback error={error} message={message} reviewerCode="" />
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-semibold text-[#344653]">
      {label}
      {children}
    </label>
  );
}

function PasswordInput({
  value,
  onChange,
  visible,
  onToggle,
  autoComplete,
}: {
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  autoComplete: string;
}) {
  return (
    <div className="relative">
      <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 mt-1 size-4 -translate-y-1/2 text-[#8c99a4]" />
      <input
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        required
        minLength={8}
        maxLength={128}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClass} px-11`}
        placeholder="••••••••"
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-3 top-1/2 mt-1 -translate-y-1/2 rounded-lg p-2 text-[#7d8a95] hover:bg-[#f0f3f5]"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function CodeInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm font-semibold text-[#344653]">
      Six-digit code
      <div className="relative">
        <KeyRound className="pointer-events-none absolute left-4 top-1/2 mt-1 size-4 -translate-y-1/2 text-[#8c99a4]" />
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          minLength={6}
          maxLength={6}
          pattern="[0-9]{6}"
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
          className={`${inputClass} pl-11 text-lg font-bold tracking-[0.3em]`}
          placeholder="000000"
        />
      </div>
    </label>
  );
}

function RoleChoices({
  value,
  onChange,
}: {
  value: CitizenRole;
  onChange: (role: CitizenRole) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-[#344653]">I am joining as</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {citizenRoles.map(({ role, title, description }) => (
          <label
            key={role}
            className={`cursor-pointer rounded-xl border p-3 transition ${
              value === role ? "border-[#ff6666] bg-[#fff4f4]" : "border-[#dce3e9] hover:border-[#aab6c0]"
            }`}
          >
            <input
              type="radio"
              name="signup-role"
              value={role}
              checked={value === role}
              onChange={() => onChange(role)}
              className="sr-only"
            />
            <span className="block text-sm font-bold text-[#26323c]">{title}</span>
            <span className="mt-1 block text-xs leading-4 text-[#74818c]">{description}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function StepHeader({ current, labels }: { current: number; labels: string[] }) {
  return (
    <div className="mt-5 flex items-center" aria-label={`Step ${current} of ${labels.length}`}>
      {labels.map((label, index) => {
        const number = index + 1;
        const reached = number <= current;
        return (
          <div key={label} className="flex min-w-0 flex-1 items-center last:flex-none">
            <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${reached ? "bg-[#121a22] text-white" : "bg-[#edf1f4] text-[#8b98a3]"}`}>
              {number < current ? <Check className="size-3.5" /> : number}
            </span>
            <span className="ml-2 hidden text-xs font-bold text-[#64727e] sm:block">{label}</span>
            {number < labels.length ? <span className={`mx-2 h-px flex-1 ${number < current ? "bg-[#121a22]" : "bg-[#dce3e9]"}`} /> : null}
          </div>
        );
      })}
    </div>
  );
}

function PrimaryButton({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#121a22] px-5 text-sm font-bold text-white transition hover:bg-[#263542] disabled:cursor-wait disabled:opacity-60"
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
      {busy ? "Please wait…" : label}
    </button>
  );
}

function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-2 text-sm font-bold text-[#5f6e7a] hover:text-[#121a22]">
      <ArrowLeft className="size-4" /> {label}
    </button>
  );
}

function Feedback({
  error,
  message,
  reviewerCode,
}: {
  error: string;
  message: string;
  reviewerCode: string;
}) {
  return (
    <>
      {message ? <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{message}</p> : null}
      {reviewerCode ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span className="font-bold">Local reviewer code:</span>{" "}
          <code className="rounded bg-white px-2 py-1 font-bold tracking-widest">{reviewerCode}</code>
        </p>
      ) : null}
      {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p> : null}
    </>
  );
}

function SocialAccess({
  providers,
  busy,
  onGoogle,
}: {
  providers: ProviderState | null;
  busy: boolean;
  onGoogle: () => void;
}) {
  return (
    <div>
      <div className="my-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-[#9aa5ae]">
        <span className="h-px flex-1 bg-[#e4e9ed]" /> or continue with <span className="h-px flex-1 bg-[#e4e9ed]" />
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <button
          type="button"
          disabled={!providers?.google.enabled || busy}
          onClick={onGoogle}
          className="rounded-xl border border-[#dce3e9] px-3 py-3 text-sm font-bold text-[#344653] hover:bg-[#f6f8f9] disabled:cursor-not-allowed disabled:opacity-45"
          title={providers?.google.enabled ? undefined : "Google sign-in is not configured in this environment"}
        >
          Google
        </button>
        <button type="button" disabled className="rounded-xl border border-[#dce3e9] px-3 py-3 text-sm font-bold text-[#344653] opacity-45">Apple</button>
        <button type="button" disabled className="rounded-xl border border-[#dce3e9] px-3 py-3 text-sm font-bold text-[#344653] opacity-45">Facebook</button>
      </div>
      {!providers?.google.enabled ? <p className="mt-2 text-center text-xs text-[#8a96a0]">Social providers are disabled in this local reviewer environment.</p> : null}
    </div>
  );
}

function PanelNotice({ role }: { role: "AGENT" | "ADVERTISER" }) {
  return (
    <p className="rounded-xl border border-[#dce4ea] bg-[#f6f8fa] px-4 py-3 text-sm leading-5 text-[#566674]">
      <strong className="text-[#26323c]">{role === "AGENT" ? "Agent" : "Advertiser"} panel:</strong>{" "}
      sign in with an account provisioned by the platform team, or use Reviewer access to explore the complete workspace.
    </p>
  );
}

async function requestJson<T = undefined>(url: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = (await response.json()) as ApiPayload<T>;
  if (!response.ok || !payload.status) {
    throw new Error(messageOf(payload.message) || "The request could not be completed.");
  }
  return payload;
}

function messageOf(value?: string | string[]) {
  return Array.isArray(value) ? value.join(" ") : value;
}

function errorMessage(reason: unknown, fallback: string) {
  return reason instanceof Error ? reason.message : fallback;
}

function citizenRoleOf(role: RoleSlug | ""): CitizenRole {
  return role === "MILITARY" || role === "INVESTOR" ? role : "KAMAINA";
}
