import { useEffect, useState } from "react";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  verifyBeforeUpdateEmail,
  reload,
} from "firebase/auth";
import { CheckCircle2, Mail, RefreshCw, ShieldCheck } from "lucide-react";
import AppButton from "../components/ui/AppButton";
import { auth } from "../firebaseAuth";
import { useTranslate } from "../useTranslate";
import { useAuth } from "../store/useAuth";
import { completePendingUserEmailChangeService } from "../features/users/services/users.service";

const normalizeEmail = (value) => String(value || "").trim().toLowerCase();

export default function RequiredEmailChange() {
  const { t, lang } = useTranslate();
  const user = useAuth((state) => state.user);
  const logout = useAuth((state) => state.logout);
  const pendingEmail = normalizeEmail(user?.pendingEmail);
  const [password, setPassword] = useState("");
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const completeIfVerified = async (showPendingMessage = true) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !pendingEmail) return false;

    await reload(currentUser);
    if (normalizeEmail(currentUser.email) !== pendingEmail || currentUser.emailVerified !== true) {
      if (showPendingMessage) setError(t("users.emailChangeNotVerified"));
      return false;
    }

    await currentUser.getIdToken(true);
    await completePendingUserEmailChangeService();
    setNotice(t("users.emailChangeComplete"));
    await logout();
    return true;
  };

  useEffect(() => {
    let cancelled = false;
    const checkOnEntry = async () => {
      if (!pendingEmail || !auth.currentUser) return;
      setChecking(true);
      try {
        await completeIfVerified(false);
      } catch (requestError) {
        if (!cancelled) {
          console.error("Pending email change completion failed:", requestError);
          setError(t("users.emailChangeCompleteFailed"));
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    };
    checkOnEntry();
    return () => { cancelled = true; };
    // This screen is remounted after Auth profile state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingEmail]);

  const handleSendVerification = async (event) => {
    event.preventDefault();
    if (busy || !pendingEmail) return;

    const currentUser = auth.currentUser;
    if (!currentUser?.email) {
      await logout();
      return;
    }
    if (requiresPassword && !password) {
      setError(t("users.emailChangePasswordRequired"));
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (password) {
        const credential = EmailAuthProvider.credential(currentUser.email, password);
        await reauthenticateWithCredential(currentUser, credential);
        await currentUser.getIdToken(true);
      }
      await verifyBeforeUpdateEmail(currentUser, pendingEmail);
      setPassword("");
      setRequiresPassword(false);
      setVerificationSent(true);
      setNotice(t("users.emailChangeVerificationSent"));
    } catch (requestError) {
      console.error("Email verification request failed:", requestError);
      if (requestError?.code === "auth/requires-recent-login") {
        setRequiresPassword(true);
        setError(t("users.emailChangePasswordRequired"));
      } else if (["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials"].includes(requestError?.code)) {
        setRequiresPassword(true);
        setError(t("users.emailChangeWrongPassword"));
      } else if (requestError?.code === "auth/email-already-in-use") {
        setError(t("users.emailChangeAlreadyUsed"));
      } else if (requestError?.code === "auth/too-many-requests") {
        setError(t("users.emailChangeTooManyRequests"));
      } else if (requestError?.code === "auth/network-request-failed") {
        setError(t("users.emailChangeNetworkError"));
      } else {
        setError(t("users.emailChangeSendFailed"));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerification = async () => {
    if (checking || busy) return;
    setChecking(true);
    setError("");
    try {
      const completed = await completeIfVerified(true);
      if (completed) return;
    } catch (requestError) {
      console.error("Email verification check failed:", requestError);
      setError(requestError?.code === "functions/failed-precondition"
        ? t("users.emailChangeNotVerified")
        : t("users.emailChangeCompleteFailed"));
    } finally {
      setChecking(false);
    }
  };

  const currentEmail = auth.currentUser?.email || user?.email || "";

  return (
    <main
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
      style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, boxSizing: "border-box", background: "radial-gradient(circle at 15% 15%, color-mix(in srgb, var(--aps-primary) 12%, transparent), transparent 34%), var(--aps-bg)", color: "var(--aps-text)", fontFamily: "inherit" }}
    >
      <section style={{ width: "100%", maxWidth: 480, padding: "clamp(22px, 5vw, 34px)", boxSizing: "border-box", borderRadius: 22, background: "var(--aps-card)", border: "1px solid var(--aps-border)", boxShadow: "var(--aps-shadow, 0 22px 70px rgba(0,0,0,.10))" }}>
        <div style={{ width: 52, height: 52, display: "grid", placeItems: "center", borderRadius: 16, marginBottom: 20, background: "var(--aps-surface-soft)", color: "var(--aps-primary)" }}>
          <Mail size={24} />
        </div>
        <h1 style={{ margin: "0 0 10px", fontSize: "clamp(21px, 4vw, 27px)", lineHeight: 1.3 }}>{t("users.emailChangeRequiredTitle")}</h1>
        <p style={{ margin: "0 0 18px", color: "var(--aps-text-secondary)", fontSize: 14, lineHeight: 1.7 }}>{t("users.emailChangeRequiredDescription")}</p>

        <div style={{ display: "grid", gap: 9, padding: 13, borderRadius: 12, background: "var(--aps-surface-soft)", fontSize: 13, lineHeight: 1.6, marginBottom: 18 }}>
          <div><b>{t("users.currentEmail")}:</b> <span dir="ltr">{currentEmail}</span></div>
          <div><b>{t("users.newEmail")}:</b> <span dir="ltr">{pendingEmail}</span></div>
        </div>

        {checking ? <p role="status" style={{ color: "var(--aps-text-secondary)", fontSize: 13 }}>{t("common.loading")}</p> : null}
        {notice ? <div role="status" style={{ display: "flex", gap: 9, alignItems: "flex-start", padding: 12, borderRadius: 11, background: "var(--aps-surface-soft)", color: "var(--aps-success, var(--aps-primary))", fontSize: 13, lineHeight: 1.6, marginBottom: 14 }}><CheckCircle2 size={17} />{notice}</div> : null}
        {error ? <div role="alert" style={{ color: "var(--aps-danger)", fontSize: 13, lineHeight: 1.6, marginBottom: 14 }}>{error}</div> : null}

        {!verificationSent ? (
          <form onSubmit={handleSendVerification} style={{ display: "flex", flexDirection: "column", gap: 13 }}>
            {requiresPassword ? (
              <label style={{ display: "flex", flexDirection: "column", gap: 7, fontSize: 13, fontWeight: 700 }}>
                {t("users.currentPassword")}
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required style={inputStyle} />
              </label>
            ) : null}
            <p style={{ margin: 0, color: "var(--aps-text-secondary)", fontSize: 12, lineHeight: 1.6 }}>
              {requiresPassword
                ? t("users.emailChangePasswordHint")
                : (lang === "ar"
                  ? "تم تأكيد كلمة المرور في الخطوة السابقة. اضغط لإرسال رابط التحقق إلى بريدك الجديد."
                  : "Your password was confirmed in the previous step. Send the verification link to your new inbox.")}
            </p>
            <AppButton type="submit" loading={busy} disabled={busy || checking} fullWidth leftIcon={<ShieldCheck size={16} />}>
              {t("users.sendEmailVerification")}
            </AppButton>
          </form>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <p style={{ margin: 0, color: "var(--aps-text-secondary)", fontSize: 13, lineHeight: 1.7 }}>{t("users.emailChangeCheckInbox")}</p>
            <AppButton onClick={handleCheckVerification} loading={checking} disabled={checking || busy} fullWidth leftIcon={<RefreshCw size={16} />}>
              {t("users.checkEmailVerification")}
            </AppButton>
            <button type="button" onClick={() => setVerificationSent(false)} disabled={busy || checking} style={{ border: 0, background: "transparent", color: "var(--aps-primary)", padding: 8, font: "inherit", fontSize: 13, cursor: "pointer" }}>
              {t("users.resendEmailVerification")}
            </button>
          </div>
        )}

        <button type="button" onClick={logout} disabled={busy || checking} style={{ display: "block", margin: "17px auto 0", padding: 8, border: 0, background: "transparent", color: "var(--aps-text-secondary)", font: "inherit", fontSize: 13, cursor: "pointer" }}>
          {t("users.signOutInstead")}
        </button>
      </section>
    </main>
  );
}

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 13px",
  borderRadius: 11,
  border: "1px solid var(--aps-border)",
  background: "var(--aps-input, var(--aps-card))",
  color: "var(--aps-text)",
  font: "inherit",
  fontSize: 14,
};
