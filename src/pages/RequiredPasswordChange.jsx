import { useState } from "react";
import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import AppButton from "../components/ui/AppButton";
import { useTranslate } from "../useTranslate";
import { completeForcedPasswordChangeService } from "../features/users/services/users.service";
import { useAuth } from "../store/useAuth";

export default function RequiredPasswordChange() {
  const { t, lang } = useTranslate();
  const logout = useAuth((state) => state.logout);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;

    if (password.length < 8 || password.length > 128) {
      setError(t("users.passwordLengthError"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("users.passwordMismatch"));
      return;
    }

    setBusy(true);
    setError("");
    try {
      await completeForcedPasswordChangeService(password);
      setPassword("");
      setConfirmPassword("");
      // Completing the change invalidates every temporary-password session.
      // The user signs in again with the personal password they just created.
      await logout();
    } catch (requestError) {
      console.error("Required password change failed:", requestError);
      if (requestError?.code === "functions/unauthenticated") {
        setError(t("users.passwordChangeSessionExpired"));
      } else if (requestError?.code === "functions/invalid-argument") {
        setError(t("users.passwordLengthError"));
      } else {
        setError(t("users.passwordChangeFailed"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main
      lang={lang}
      dir={lang === "ar" ? "rtl" : "ltr"}
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 20,
        boxSizing: "border-box",
        background: "radial-gradient(circle at 15% 15%, color-mix(in srgb, var(--aps-primary) 12%, transparent), transparent 34%), var(--aps-bg)",
        color: "var(--aps-text)",
        fontFamily: "inherit",
      }}
    >
      <section style={{
        width: "100%",
        maxWidth: 470,
        padding: "clamp(22px, 5vw, 34px)",
        boxSizing: "border-box",
        borderRadius: 22,
        background: "var(--aps-card)",
        border: "1px solid var(--aps-border)",
        boxShadow: "var(--aps-shadow, 0 22px 70px rgba(0,0,0,.10))",
      }}>
        <div style={{
          width: 52,
          height: 52,
          display: "grid",
          placeItems: "center",
          borderRadius: 16,
          marginBottom: 20,
          background: "var(--aps-surface-soft)",
          color: "var(--aps-primary)",
        }}>
          <KeyRound size={24} />
        </div>

        <h1 style={{ margin: "0 0 10px", fontSize: "clamp(21px, 4vw, 27px)", lineHeight: 1.3 }}>
          {t("users.forcePasswordTitle")}
        </h1>
        <p style={{ margin: "0 0 22px", color: "var(--aps-text-secondary)", fontSize: 14, lineHeight: 1.7 }}>
          {t("users.forcePasswordDescription")}
        </p>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 15 }}>
          <label style={fieldLabelStyle}>
            {t("users.newPassword")}
            <div style={passwordWrapStyle}>
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                autoFocus
                style={passwordInputStyle}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                style={visibilityButtonStyle}
                aria-label={showPassword ? t("common.hide") : t("common.show")}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          <label style={fieldLabelStyle}>
            {t("users.confirmPassword")}
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              style={plainInputStyle}
            />
          </label>

          <p style={{ margin: "-6px 0 0", fontSize: 12, color: "var(--aps-text-secondary)" }}>
            {t("users.passwordLengthHint")}
          </p>

          {error ? <div role="alert" style={{ color: "var(--aps-danger)", fontSize: 13 }}>{error}</div> : null}

          <AppButton type="submit" loading={busy} disabled={busy} fullWidth leftIcon={<ShieldCheck size={16} />}>
            {t("users.saveNewPassword")}
          </AppButton>
        </form>

        <button
          type="button"
          onClick={logout}
          disabled={busy}
          style={{
            display: "block",
            margin: "17px auto 0",
            padding: 8,
            border: 0,
            background: "transparent",
            color: "var(--aps-text-secondary)",
            font: "inherit",
            fontSize: 13,
            cursor: busy ? "not-allowed" : "pointer",
          }}
        >
          {t("users.signOutInstead")}
        </button>
      </section>
    </main>
  );
}

const fieldLabelStyle = {
  display: "flex",
  flexDirection: "column",
  gap: 7,
  fontSize: 13,
  fontWeight: 700,
};

const plainInputStyle = {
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

const passwordWrapStyle = {
  display: "flex",
  alignItems: "center",
  border: "1px solid var(--aps-border)",
  borderRadius: 11,
  background: "var(--aps-input, var(--aps-card))",
};

const passwordInputStyle = {
  ...plainInputStyle,
  minWidth: 0,
  flex: 1,
  border: 0,
  background: "transparent",
};

const visibilityButtonStyle = {
  width: 42,
  height: 42,
  display: "grid",
  placeItems: "center",
  border: 0,
  background: "transparent",
  color: "var(--aps-text-secondary)",
  cursor: "pointer",
};
