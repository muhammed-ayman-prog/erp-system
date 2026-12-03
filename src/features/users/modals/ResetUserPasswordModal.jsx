import { useEffect, useState } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import AppModal from "../../../components/ui/AppModal";
import AppButton from "../../../components/ui/AppButton";

export default function ResetUserPasswordModal({
  user,
  onClose,
  t,
  isMobile,
  handleResetPassword,
}) {
  const [mode, setMode] = useState("temporary");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    setMode("temporary");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setBusy(false);
    setError("");
    setResult(null);
    setCopied(false);
  }, [userId]);

  const handleClose = () => {
    if (busy) return;
    setPassword("");
    setConfirmPassword("");
    setResult(null);
    setError("");
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!user || busy || result) return;

    if (mode === "manual") {
      if (password.length < 8 || password.length > 128) {
        setError(t("users.passwordLengthError"));
        return;
      }
      if (password !== confirmPassword) {
        setError(t("users.passwordMismatch"));
        return;
      }
    }

    setBusy(true);
    setError("");
    try {
      const response = await handleResetPassword({
        uid: user.id,
        mode,
        ...(mode === "manual" ? { password } : {}),
      });
      setResult({
        temporaryPassword: response?.temporaryPassword || "",
      });
      setPassword("");
      setConfirmPassword("");
    } catch (requestError) {
      console.error("User password reset failed:", requestError);
      setError(t("users.passwordResetFailed"));
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(result.temporaryPassword);
      setCopied(true);
    } catch (copyError) {
      console.error("Could not copy temporary password:", copyError);
      setError(t("users.passwordCopyFailed"));
    }
  };

  return (
    <AppModal open={Boolean(user)} onClose={handleClose} width="520px">
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 18 }}>
        <div style={{
          width: 42,
          height: 42,
          borderRadius: 13,
          display: "grid",
          placeItems: "center",
          color: "var(--aps-primary)",
          background: "var(--aps-surface-soft)",
          flexShrink: 0,
        }}>
          <KeyRound size={20} />
        </div>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: "0 0 5px", fontSize: 18 }}>{t("users.resetPassword")}</h3>
          <div style={{ color: "var(--aps-text-secondary)", fontSize: 13, overflowWrap: "anywhere" }}>
            {user?.name} · {user?.email}
          </div>
        </div>
      </div>

      {result ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            padding: 13,
            borderRadius: 12,
            background: "var(--aps-surface-soft)",
          }}>
            <ShieldCheck size={19} color="var(--aps-primary)" />
            <div style={{ fontSize: 13, lineHeight: 1.6 }}>{t("users.passwordResetSuccess")}</div>
          </div>

          {result.temporaryPassword ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 700 }}>{t("users.temporaryPassword")}</label>
              <div style={{ display: "flex", flexDirection: isMobile ? "column" : "row", gap: 8, alignItems: "stretch" }}>
                <input
                  value={result.temporaryPassword}
                  readOnly
                  dir="ltr"
                  onFocus={(event) => event.target.select()}
                  style={{
                    minWidth: 0,
                    flex: 1,
                    padding: "11px 12px",
                    borderRadius: 10,
                    border: "1px solid var(--aps-border)",
                    background: "var(--aps-surface-soft)",
                    color: "var(--aps-text)",
                    fontFamily: "monospace",
                    fontSize: 14,
                  }}
                />
                <AppButton
                  variant="secondary"
                  onClick={handleCopy}
                  leftIcon={copied ? <Check size={15} /> : <Copy size={15} />}
                  style={{ flexShrink: 0, width: isMobile ? "100%" : "auto" }}
                >
                  {copied ? t("users.copied") : t("users.copyPassword")}
                </AppButton>
              </div>
              <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6, color: "var(--aps-text-secondary)" }}>
                {t("users.temporaryPasswordNotice")}
              </p>
              {error ? <div role="alert" style={{ color: "var(--aps-danger)", fontSize: 13 }}>{error}</div> : null}
            </div>
          ) : null}

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <AppButton onClick={handleClose}>{t("common.done")}</AppButton>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8 }}>
            <button
              type="button"
              onClick={() => { setMode("temporary"); setError(""); }}
              style={mode === "temporary" ? selectedModeStyle : modeStyle}
            >
              <KeyRound size={16} />
              <span>{t("users.generateTemporaryPassword")}</span>
            </button>
            <button
              type="button"
              onClick={() => { setMode("manual"); setError(""); }}
              style={mode === "manual" ? selectedModeStyle : modeStyle}
            >
              <Eye size={16} />
              <span>{t("users.setPasswordManually")}</span>
            </button>
          </div>

          {mode === "temporary" ? (
            <div style={{ padding: 13, borderRadius: 12, background: "var(--aps-surface-soft)", color: "var(--aps-text-secondary)", fontSize: 13, lineHeight: 1.6 }}>
              {t("users.temporaryPasswordDescription")}
            </div>
          ) : (
            <>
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
                    style={passwordInputStyle}
                  />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} style={visibilityButtonStyle} aria-label={showPassword ? t("common.hide") : t("common.show")}>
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
              <p style={{ margin: "-4px 0 0", fontSize: 12, color: "var(--aps-text-secondary)" }}>
                {t("users.passwordLengthHint")}
              </p>
            </>
          )}

          {error ? <div role="alert" style={{ color: "var(--aps-danger)", fontSize: 13 }}>{error}</div> : null}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
            <AppButton variant="secondary" onClick={handleClose} disabled={busy}>{t("common.cancel")}</AppButton>
            <AppButton type="submit" loading={busy} disabled={busy} leftIcon={<KeyRound size={15} />}>
              {t("users.confirmReset")}
            </AppButton>
          </div>
        </form>
      )}
    </AppModal>
  );
}

const modeStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  minHeight: 48,
  padding: "10px 12px",
  borderRadius: 11,
  border: "1px solid var(--aps-border)",
  background: "var(--aps-card)",
  color: "var(--aps-text-secondary)",
  cursor: "pointer",
  font: "inherit",
  fontSize: 13,
  fontWeight: 700,
};

const selectedModeStyle = {
  ...modeStyle,
  border: "1px solid var(--aps-primary)",
  background: "var(--aps-surface-soft)",
  color: "var(--aps-primary)",
};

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
  padding: "11px 12px",
  borderRadius: 10,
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
  borderRadius: 10,
  background: "var(--aps-input, var(--aps-card))",
};

const passwordInputStyle = {
  ...plainInputStyle,
  border: 0,
  background: "transparent",
  flex: 1,
  minWidth: 0,
};

const visibilityButtonStyle = {
  display: "grid",
  placeItems: "center",
  width: 40,
  height: 40,
  border: 0,
  background: "transparent",
  color: "var(--aps-text-secondary)",
  cursor: "pointer",
};
