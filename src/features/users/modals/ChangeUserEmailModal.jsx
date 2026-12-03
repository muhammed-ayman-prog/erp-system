import { useEffect, useState } from "react";
import { Check, Mail, ShieldCheck } from "lucide-react";
import AppModal from "../../../components/ui/AppModal";
import AppButton from "../../../components/ui/AppButton";

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

export default function ChangeUserEmailModal({ user, onClose, t, handleRequestEmailChange }) {
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    setNewEmail("");
    setBusy(false);
    setError("");
    setSubmitted(false);
  }, [userId]);

  const handleClose = () => {
    if (busy) return;
    setNewEmail("");
    setError("");
    setSubmitted(false);
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!user || busy || submitted) return;

    const normalizedEmail = newEmail.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setError(t("users.emailChangeInvalid"));
      return;
    }
    if (normalizedEmail.endsWith("@aps.com")) {
      setError(t("users.emailChangeRealInboxRequired"));
      return;
    }
    if (normalizedEmail === String(user.email || "").trim().toLowerCase()) {
      setError(t("users.emailChangeSameAddress"));
      return;
    }

    setBusy(true);
    setError("");
    try {
      await handleRequestEmailChange({ uid: user.id, newEmail: normalizedEmail });
      setSubmitted(true);
    } catch (requestError) {
      console.error("User email change request failed:", requestError);
      if (requestError?.code === "functions/already-exists") {
        setError(t("users.emailChangeAlreadyUsed"));
      } else if (requestError?.code === "functions/invalid-argument") {
        setError(t("users.emailChangeInvalid"));
      } else {
        setError(t("users.emailChangeRequestFailed"));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppModal open={Boolean(user)} onClose={handleClose} width="520px">
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 18 }}>
        <div style={{ width: 42, height: 42, borderRadius: 13, display: "grid", placeItems: "center", color: "var(--aps-primary)", background: "var(--aps-surface-soft)", flexShrink: 0 }}>
          <Mail size={20} />
        </div>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: "0 0 5px", fontSize: 18 }}>{t("users.changeEmail")}</h3>
          <div style={{ color: "var(--aps-text-secondary)", fontSize: 13, overflowWrap: "anywhere" }}>
            {user?.name} · {user?.email}
          </div>
        </div>
      </div>

      {submitted ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 13, borderRadius: 12, background: "var(--aps-surface-soft)" }}>
            <ShieldCheck size={19} color="var(--aps-primary)" />
            <div style={{ fontSize: 13, lineHeight: 1.7 }}>{t("users.emailChangeRequestSent")}</div>
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.6 }}>
            <b>{t("users.pendingEmail")}:</b> <span dir="ltr">{newEmail.trim().toLowerCase()}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <AppButton onClick={handleClose} leftIcon={<Check size={15} />}>{t("common.done")}</AppButton>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ padding: 13, borderRadius: 12, background: "var(--aps-surface-soft)", color: "var(--aps-text-secondary)", fontSize: 13, lineHeight: 1.7 }}>
            {t("users.emailChangeRequestDescription")}
          </div>
          <label style={{ display: "flex", flexDirection: "column", gap: 7, fontSize: 13, fontWeight: 700 }}>
            {t("users.newEmail")}
            <input
              type="email"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              autoComplete="email"
              maxLength={254}
              required
              dir="ltr"
              placeholder="name@gmail.com"
              style={{ width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 10, border: "1px solid var(--aps-border)", background: "var(--aps-input, var(--aps-card))", color: "var(--aps-text)", font: "inherit", fontSize: 14 }}
            />
          </label>
          {error ? <div role="alert" style={{ color: "var(--aps-danger)", fontSize: 13 }}>{error}</div> : null}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
            <AppButton variant="secondary" onClick={handleClose} disabled={busy}>{t("common.cancel")}</AppButton>
            <AppButton type="submit" loading={busy} disabled={busy} leftIcon={<Mail size={15} />}>{t("users.requestEmailChange")}</AppButton>
          </div>
        </form>
      )}
    </AppModal>
  );
}
