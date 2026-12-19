import AsyncActionForm from "../components/ui/AsyncActionForm";
import AsyncActionButton from "../components/ui/AsyncActionButton";
import { useEffect, useMemo, useRef, useState } from "react";
import { auth } from "../firebaseAuth";
import { db } from "../firebaseDb";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  Mail,
  MonitorCog,
  RefreshCw,
  Save,
  Settings2,
  Shield,
  ShieldCheck,
  Sparkles,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { useAuth } from "../store/useAuth";
import { useTranslate } from "../useTranslate";
import { theme } from "../theme";
import { requestUserEmailChangeService } from "../features/users/services/users.service";

const SUPER_ADMIN_UID = "w9o5o3PnKHfXAZzzuNlbNLhbxEg2";

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "U";
  return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase();
};

const getRoleLabel = (role, isArabic) => {
  const roles = {
    owner: isArabic ? "مالك النظام" : "Owner",
    admin: isArabic ? "مدير" : "Admin",
    supervisor: isArabic ? "مشرف" : "Supervisor",
    sales: isArabic ? "مبيعات" : "Sales",
    manager: isArabic ? "مدير فرع" : "Branch Manager",
    branch_manager: isArabic ? "مدير فرع" : "Branch Manager",
    employee: isArabic ? "موظف" : "Employee",
  };
  return roles[role] || role || (isArabic ? "مستخدم" : "User");
};

export default function Settings() {
  const { user, updateUser } = useAuth();
  const { lang, t } = useTranslate();
  const isArabic = lang === "ar";
  const isSuperAdmin = user?.uid === SUPER_ADMIN_UID;

  const [activeSection, setActiveSection] = useState("overview");
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [savingName, setSavingName] = useState(false);

  const [newEmail, setNewEmail] = useState("");
  const [emailChangePassword, setEmailChangePassword] = useState("");
  const [requestingEmailChange, setRequestingEmailChange] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [notice, setNotice] = useState(null);
  const noticeTimerRef = useRef(null);

  useEffect(() => {
    setName(user?.name || "");
  }, [user?.name]);

  useEffect(() => () => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
  }, []);

  const branchesLabel = useMemo(() => {
    if (user?.role === "owner") return isArabic ? "كل الفروع" : "All branches";
    const ids = Array.isArray(user?.branchIds) ? user.branchIds : [];
    return ids.length ? ids.join("، ") : isArabic ? "غير محدد" : "Not assigned";
  }, [user?.branchIds, user?.role, isArabic]);

  const appVersion = import.meta.env.VITE_APP_VERSION || "—";
  const pendingEmail = typeof user?.pendingEmail === "string" ? user.pendingEmail.trim() : "";

  const text = (ar, en) => (isArabic ? ar : en);

  const showNotice = (type, message) => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setNotice({ type, message });
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 4500);
  };

  const handleSaveName = async () => {
    const trimmedName = name.trim();

    if (!trimmedName) {
      showNotice("error", text("اكتب الاسم الأول", "Please enter your name"));
      return;
    }

    if (!user?.uid) {
      showNotice("error", text("انتهت الجلسة. سجل الدخول مرة أخرى", "Your session expired. Please sign in again"));
      return;
    }

    if (trimmedName === (user?.name || "")) {
      setEditingName(false);
      return;
    }

    try {
      setSavingName(true);
      await updateDoc(doc(db, "users", user.uid), { name: trimmedName });
      updateUser({ name: trimmedName });
      setName(trimmedName);
      setEditingName(false);
      showNotice("success", text("تم تحديث الاسم بنجاح", "Your name has been updated"));
    } catch (error) {
      console.error("Settings: update name failed", error);
      showNotice("error", text("تعذر تحديث الاسم. حاول مرة أخرى", "Could not update your name. Please try again"));
    } finally {
      setSavingName(false);
    }
  };

  const handleRequestEmailChange = async (event) => {
    event?.preventDefault();
    if (requestingEmailChange) return;

    const normalizedEmail = String(newEmail || "").trim().toLowerCase();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail);
    if (!validEmail) {
      showNotice("error", t("users.emailChangeInvalid"));
      return;
    }
    if (normalizedEmail.endsWith("@aps.com")) {
      showNotice("error", t("users.emailChangeRealInboxRequired"));
      return;
    }
    if (normalizedEmail === String(user?.email || "").trim().toLowerCase()) {
      showNotice("error", t("users.emailChangeSameAddress"));
      return;
    }
    const currentUser = auth.currentUser;
    if (!user?.uid || !currentUser || currentUser.uid !== user.uid || !currentUser.email) {
      showNotice("error", text("\u0627\u0646\u062a\u0647\u062a \u0627\u0644\u062c\u0644\u0633\u0629. \u0633\u062c\u0644 \u0627\u0644\u062f\u062e\u0648\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649", "Your session expired. Please sign in again"));
      return;
    }
    if (!emailChangePassword) {
      showNotice("error", t("users.emailChangePasswordRequired"));
      return;
    }

    try {
      setRequestingEmailChange(true);
      const credential = EmailAuthProvider.credential(currentUser.email, emailChangePassword);
      await reauthenticateWithCredential(currentUser, credential);
      await currentUser.getIdToken(true);

      const branchId = (Array.isArray(user?.branchIds)
        ? user.branchIds.find((id) => typeof id === "string" && id.trim())
        : "") || user?.branchId || "";
      await requestUserEmailChangeService({
        uid: user.uid,
        newEmail: normalizedEmail,
        branchId,
      });
      setEmailChangePassword("");
      // The request is stored only after successful reauthentication. The next
      // screen can send the verification link using this fresh auth session.
      updateUser({ pendingEmail: normalizedEmail });
    } catch (error) {
      console.error("Settings: email change request failed", error);
      let message = t("users.emailChangeRequestFailed");
      if (["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials"].includes(error?.code)) {
        message = t("users.emailChangeWrongPassword");
      } else if (error?.code === "functions/already-exists") {
        message = t("users.emailChangeAlreadyUsed");
      } else if (error?.code === "functions/invalid-argument") {
        message = t("users.emailChangeInvalid");
      } else if (error?.code === "functions/failed-precondition") {
        message = t("users.emailChangeSameAddress");
      } else if (error?.code === "functions/unauthenticated") {
        message = text("\u0627\u0646\u062a\u0647\u062a \u0627\u0644\u062c\u0644\u0633\u0629. \u0633\u062c\u0644 \u0627\u0644\u062f\u062e\u0648\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649", "Your session expired. Please sign in again");
      }
      showNotice("error", message);
    } finally {
      setRequestingEmailChange(false);
    }
  };
  const handleChangePassword = async (event) => {
    event?.preventDefault();
    const currentUser = auth.currentUser;

    if (!currentUser) {
      showNotice("error", text("سجل الدخول مرة أخرى", "Please sign in again"));
      return;
    }

    if (!currentPassword || !newPassword || !confirmPassword) {
      showNotice("error", text("اكمل كل حقول كلمة المرور", "Complete all password fields"));
      return;
    }

    if (newPassword.length < 6) {
      showNotice("error", text("كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف", "The new password must be at least 6 characters"));
      return;
    }

    if (newPassword !== confirmPassword) {
      showNotice("error", text("كلمتا المرور الجديدتان غير متطابقتين", "The new passwords do not match"));
      return;
    }

    if (currentPassword === newPassword) {
      showNotice("error", text("اختر كلمة مرور مختلفة عن الحالية", "Choose a password different from your current one"));
      return;
    }

    try {
      setChangingPassword(true);
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showNotice("success", text("تم تغيير كلمة المرور بنجاح", "Your password has been changed successfully"));
    } catch (error) {
      console.error("Settings: change password failed", error);
      const errorCode = error?.code;
      let message = text(
        "تعذر تغيير كلمة المرور. تأكد من كلمة المرور الحالية وحاول مرة أخرى",
        "Could not change the password. Check your current password and try again"
      );
      if (errorCode === "auth/too-many-requests") {
        message = text("محاولات كثيرة. حاول مرة أخرى لاحقًا", "Too many attempts. Please try again later");
      } else if (errorCode === "auth/weak-password") {
        message = text("كلمة المرور ضعيفة. استخدم كلمة مرور أقوى", "The password is too weak. Choose a stronger password");
      }
      showNotice("error", message);
    } finally {
      setChangingPassword(false);
    }
  };

  const sections = [
    { id: "overview", label: text("نظرة عامة", "Overview"), description: text("ملخص الحساب والنظام", "Account and system summary"), icon: MonitorCog },
    { id: "profile", label: text("الحساب الشخصي", "My Account"), description: text("بياناتك الشخصية", "Your personal information"), icon: UserRound },
    { id: "security", label: text("الأمان", "Security"), description: text("كلمة المرور وحماية الحساب", "Password and account protection"), icon: ShieldCheck },
    ...(isSuperAdmin ? [{ id: "system", label: text("إدارة النظام", "System Management"), description: text("معلومات النسخة ونطاق الوصول", "Application version and access scope"), icon: Settings2 }] : []),
  ];

  const activeSectionInfo = sections.find((section) => section.id === activeSection) || sections[0];
  const ActiveIcon = activeSectionInfo.icon;

  const panelStyle = {
    background: theme.colors.card || "var(--aps-surface)",
    border: `1px solid ${theme.colors.border || "var(--aps-surface-soft)"}`,
    borderRadius: 22,
    boxShadow: "0 8px 28px color-mix(in srgb, var(--aps-brand-800) 4.5%, transparent)",
  };

  const inputStyle = {
    width: "100%",
    minHeight: 48,
    boxSizing: "border-box",
    border: `1px solid ${theme.colors.border || "var(--aps-surface-soft)"}`,
    borderRadius: 12,
    padding: "0 14px",
    background: "var(--aps-surface)",
    color: theme.colors.text || "var(--aps-brand-800)",
    outline: "none",
    fontSize: 14,
    fontFamily: "inherit",
  };



  const renderOverview = () => (
    <div className="aps-settings-stack">
      <div className="aps-settings-welcome">
        <div className="aps-settings-welcome-copy">
          <span className="aps-settings-eyebrow">{text("مساحة العمل", "WORKSPACE")}</span>
          <h2>{text(`أهلاً ${user?.name || "بك"}`, `Welcome${user?.name ? `, ${user.name}` : ""}`)}</h2>
          <p>{text("إدارة حسابك وإعدادات الوصول والأمان من مكان واحد.", "Manage your account, access details and security in one place.")}</p>
        </div>
        <div className="aps-settings-welcome-icon"><Sparkles size={28} /></div>
      </div>

      <div className="aps-settings-overview-grid">
        <div className="aps-settings-info-card">
          <div className="aps-settings-info-icon blue"><UserRound size={19} /></div>
          <div className="aps-settings-info-label">{text("اسم المستخدم", "Account name")}</div>
          <div className="aps-settings-info-value">{user?.name || "—"}</div>
          <button className="aps-settings-text-action" onClick={() => setActiveSection("profile")}>
            {text("تعديل الحساب", "Edit account")} <ChevronLeft size={15} />
          </button>
        </div>
        <div className="aps-settings-info-card">
          <div className="aps-settings-info-icon violet"><ShieldCheck size={19} /></div>
          <div className="aps-settings-info-label">{text("مستوى الصلاحية", "Access role")}</div>
          <div className="aps-settings-info-value">{getRoleLabel(user?.role, isArabic)}</div>
          <span className="aps-settings-muted-note">{text("حسب صلاحيات حسابك", "Based on your account permissions")}</span>
        </div>
        <div className="aps-settings-info-card">
          <div className="aps-settings-info-icon teal"><Building2 size={19} /></div>
          <div className="aps-settings-info-label">{text("نطاق الفروع", "Branch access")}</div>
          <div className="aps-settings-info-value aps-settings-wrap">{branchesLabel}</div>
          <span className="aps-settings-muted-note">{text("الفروع المتاحة لحسابك", "Branches available to your account")}</span>
        </div>
      </div>

      <div className="aps-settings-panel-inner" style={panelStyle}>
        <div className="aps-settings-panel-heading">
          <div>
            <h3>{text("إعدادات الحساب", "Account settings")}</h3>
            <p>{text("اختصارات للوصول إلى الإعدادات المهمة.", "Quick access to the settings that matter.")}</p>
          </div>
          <Settings2 size={21} color="var(--aps-brand-600)" />
        </div>
        <div className="aps-settings-link-list">
          <button className="aps-settings-link-row" onClick={() => setActiveSection("profile")}>
            <span className="aps-settings-link-icon blue"><UserRound size={18} /></span>
            <span className="aps-settings-link-copy"><strong>{text("البيانات الشخصية", "Personal details")}</strong><small>{text("تحديث الاسم ومراجعة بيانات الحساب", "Update your name and review account details")}</small></span>
            <ChevronRight size={18} className="aps-settings-row-chevron" />
          </button>
          <button className="aps-settings-link-row" onClick={() => setActiveSection("security")}>
            <span className="aps-settings-link-icon green"><LockKeyhole size={18} /></span>
            <span className="aps-settings-link-copy"><strong>{text("كلمة المرور والأمان", "Password and security")}</strong><small>{text("تغيير كلمة المرور باستخدام التحقق من الهوية", "Change your password after identity verification")}</small></span>
            <ChevronRight size={18} className="aps-settings-row-chevron" />
          </button>
          {isSuperAdmin && (
            <button className="aps-settings-link-row" onClick={() => setActiveSection("system")}>
              <span className="aps-settings-link-icon orange"><MonitorCog size={18} /></span>
              <span className="aps-settings-link-copy"><strong>{text("إدارة النظام", "System management")}</strong><small>{text("معلومات الإصدار وأدوات الصيانة الحساسة", "Version information and restricted maintenance tools")}</small></span>
              <ChevronRight size={18} className="aps-settings-row-chevron" />
            </button>
          )}
        </div>
      </div>

      <div className="aps-settings-security-tip">
        <div className="aps-settings-tip-icon"><Shield size={19} /></div>
        <div>
          <strong>{text("حافظ على أمان حسابك", "Keep your account secure")}</strong>
          <p>{text("استخدم كلمة مرور قوية ولا تشارك بيانات تسجيل الدخول مع أي شخص.", "Use a strong password and never share your sign-in credentials.")}</p>
        </div>
      </div>
    </div>
  );

  const renderProfile = () => (
    <div className="aps-settings-stack">
      <div className="aps-settings-profile-banner">
        <div className="aps-settings-avatar-large">{getInitials(user?.name)}</div>
        <div className="aps-settings-profile-banner-copy">
          <h3>{user?.name || text("مستخدم النظام", "System user")}</h3>
          <p>{user?.email || "—"}</p>
          <span className="aps-settings-role-pill"><BadgeCheck size={13} /> {getRoleLabel(user?.role, isArabic)}</span>
        </div>
      </div>

      <div className="aps-settings-panel-inner" style={panelStyle}>
        <div className="aps-settings-panel-heading">
          <div>
            <h3>{text("المعلومات الشخصية", "Personal information")}</h3>
            <p>{text("\u064a\u0645\u0643\u0646\u0643 \u062a\u0639\u062f\u064a\u0644 \u0627\u0633\u0645 \u0627\u0644\u0639\u0631\u0636 \u0648\u0637\u0644\u0628 \u062a\u063a\u064a\u064a\u0631 \u0628\u0631\u064a\u062f \u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062f\u062e\u0648\u0644 \u0645\u0639 \u0627\u0644\u062a\u062d\u0642\u0642 \u0645\u0646 \u0645\u0644\u0643\u064a\u062a\u0647.", "Update your display name or request a verified change to your sign-in email.")}</p>
          </div>
          <UserRound size={21} color="var(--aps-brand-600)" />
        </div>

        <div className="aps-settings-field-group">
          <div className="aps-settings-field-group-heading">
            <strong>{text("بيانات قابلة للتعديل", "Editable information")}</strong>
            <span>{text("يمكنك تحديث اسم العرض الخاص بك.", "You can update the name shown across the system.")}</span>
          </div>
          <div className="aps-settings-form-grid">
            <div className="aps-settings-field aps-settings-field-full">
              <label>{text("الاسم", "Display name")}</label>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={!editingName || savingName}
                autoComplete="name"
                placeholder={text("اكتب اسمك", "Enter your name")}
                style={inputStyle}
              />
            </div>
          </div>
        </div>

        <div className="aps-settings-field-group aps-settings-locked-group">
          <div className="aps-settings-field-group-heading">
            <strong>{text("بيانات للعرض فقط", "Read-only information")}</strong>
            <span>{text("تُدار هذه البيانات من خلال صلاحيات إدارة المستخدمين.", "These details are managed through user administration permissions.")}</span>
          </div>
          <div className="aps-settings-form-grid">
            <div className="aps-settings-field">
              <label>{text("البريد الإلكتروني", "Email address")}</label>
              <div className="aps-settings-readonly"><Mail size={16} /><span dir="ltr">{user?.email || "—"}</span><LockKeyhole size={14} /></div>
            </div>
            <div className="aps-settings-field">
              <label>{text("الصلاحية", "Role")}</label>
              <div className="aps-settings-readonly"><ShieldCheck size={16} /><span>{getRoleLabel(user?.role, isArabic)}</span><LockKeyhole size={14} /></div>
            </div>
            <div className="aps-settings-field aps-settings-field-full">
              <label>{text("الفروع المتاحة", "Branch access")}</label>
              <div className="aps-settings-readonly"><Building2 size={16} /><span>{branchesLabel}</span><LockKeyhole size={14} /></div>
            </div>
          </div>
        </div>

        <div className="aps-settings-form-actions">
          {editingName ? (
            <>
              <button className="aps-settings-button secondary" onClick={() => { setName(user?.name || ""); setEditingName(false); }} disabled={savingName}>
                <X size={16} /> {text("إلغاء", "Cancel")}
              </button>
              <AsyncActionButton className="aps-settings-button primary" onClick={handleSaveName} disabled={savingName}>
                {savingName ? <RefreshCw size={16} className="aps-settings-spin" /> : <Save size={16} />}
                {savingName ? text("جارٍ الحفظ...", "Saving...") : text("حفظ التغييرات", "Save changes")}
              </AsyncActionButton>
            </>
          ) : (
            <button className="aps-settings-button primary" onClick={() => setEditingName(true)}>
              <UserRound size={16} /> {text("تعديل الاسم", "Edit name")}
            </button>
          )}
        </div>
      </div>

      <div className="aps-settings-panel-inner" style={panelStyle}>
        <div className="aps-settings-panel-heading">
          <div>
            <h3>{t("users.changeEmail")}</h3>
            <p>{t("users.emailChangeRequestDescription")}</p>
          </div>
          <Mail size={21} color="var(--aps-brand-600)" />
        </div>

        <div className="aps-settings-email-steps" aria-label={text("خطوات تغيير البريد الإلكتروني", "Email change steps")}>
          <div className="aps-settings-email-step">
            <span>1</span>
            <div><strong>{text("تأكيد الهوية", "Confirm identity")}</strong><small>{text("أدخل كلمة المرور الحالية", "Enter your current password")}</small></div>
          </div>
          <div className="aps-settings-email-step">
            <span>2</span>
            <div><strong>{text("التحقق من البريد", "Verify the new email")}</strong><small>{text("أكمل التحقق من صندوق البريد الجديد", "Complete verification from the new inbox")}</small></div>
          </div>
          <div className="aps-settings-email-step">
            <span>3</span>
            <div><strong>{text("تحديث الحساب", "Update account")}</strong><small>{text("يتغير بريد الدخول بعد اكتمال التحقق", "Your sign-in email changes after verification")}</small></div>
          </div>
        </div>

        {pendingEmail && (
          <div className="aps-settings-email-status" role="status" aria-live="polite">
            <span className="aps-settings-email-status-icon"><Mail size={19} /></span>
            <div className="aps-settings-email-status-copy">
              <div className="aps-settings-email-status-heading">
                <strong>{text("طلب تغيير البريد مسجل", "Email change request recorded")}</strong>
                <span>{text("بانتظار التحقق", "Verification pending")}</span>
              </div>
              <p>{text("أكمل التحقق من البريد الجديد. سيظل بريدك الحالي مستخدمًا لتسجيل الدخول حتى اكتمال التحقق.", "Complete verification for the new address. Your current email remains your sign-in email until verification is complete.")}</p>
              <b dir="ltr">{pendingEmail}</b>
            </div>
          </div>
        )}

        <form onSubmit={handleRequestEmailChange} className="aps-settings-email-form">
          <div className="aps-settings-field">
            <label>{t("users.currentEmail")}</label>
            <div className="aps-settings-readonly"><Mail size={16} /><span dir="ltr">{user?.email || "\u2014"}</span><LockKeyhole size={14} /></div>
          </div>
          <div className="aps-settings-field">
            <label>{t("users.newEmail")}</label>
            <input
              type="email"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              autoComplete="email"
              maxLength={254}
              required
              dir="ltr"
              placeholder="name@gmail.com"
              disabled={requestingEmailChange}
              style={inputStyle}
            />
          </div>
          <div className="aps-settings-field">
            <label>{t("users.currentPassword")}</label>
            <input
              type="password"
              value={emailChangePassword}
              onChange={(event) => setEmailChangePassword(event.target.value)}
              autoComplete="current-password"
              required
              disabled={requestingEmailChange}
              style={inputStyle}
            />
          </div>
          <p className="aps-settings-email-help">
            {text("تأكيد كلمة المرور الحالية يحمي الطلب من التغييرات غير المصرح بها. لن يتغير بريد تسجيل الدخول قبل اكتمال التحقق من البريد الجديد.", "Confirming your current password protects this request from unauthorized changes. Your sign-in email will not change until the new address is verified.")}
          </p>
          <div className="aps-settings-form-actions aps-settings-email-actions">
            <button type="submit" className="aps-settings-button primary" disabled={requestingEmailChange || !newEmail.trim() || !emailChangePassword}>
              {requestingEmailChange ? <RefreshCw size={16} className="aps-settings-spin" /> : <Mail size={16} />}
              {requestingEmailChange ? text("\u062c\u0627\u0631\u064d \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0637\u0644\u0628...", "Submitting request...") : t("users.requestEmailChange")}
            </button>
          </div>
        </form>
      </div>
      <div className="aps-settings-readonly-note">
        <LockKeyhole size={17} />
        <span>{text("\u0627\u0644\u0635\u0644\u0627\u062d\u064a\u0627\u062a \u0648\u0627\u0644\u0641\u0631\u0648\u0639 \u0644\u0644\u0639\u0631\u0636 \u0641\u0642\u0637. \u0644\u0627 \u064a\u062a\u063a\u064a\u0631 \u0628\u0631\u064a\u062f \u0627\u0644\u062f\u062e\u0648\u0644 \u0625\u0644\u0627 \u0628\u0639\u062f \u062a\u0623\u0643\u064a\u062f \u0645\u0644\u0643\u064a\u0629 \u0627\u0644\u0628\u0631\u064a\u062f \u0627\u0644\u062c\u062f\u064a\u062f.", "Role and branch access are read-only. Your sign-in email changes only after the new address is verified.")}</span>
      </div>
    </div>
  );

  const renderSecurity = () => (
    <div className="aps-settings-stack">
      <div className="aps-settings-security-banner">
        <div className="aps-settings-security-banner-icon"><Fingerprint size={27} /></div>
        <div>
          <h3>{text("حماية حسابك", "Protect your account")}</h3>
          <p>{text("تغيير كلمة المرور يتطلب تأكيد كلمة المرور الحالية أولاً.", "Changing your password requires verification with your current password.")}</p>
        </div>
      </div>

      <div className="aps-settings-panel-inner" style={panelStyle}>
        <div className="aps-settings-panel-heading">
          <div>
            <h3>{text("تغيير كلمة المرور", "Change password")}</h3>
            <p>{text("اختر كلمة مرور جديدة يصعب تخمينها.", "Choose a new password that is difficult to guess.")}</p>
          </div>
          <KeyRound size={21} color="var(--aps-brand-600)" />
        </div>

        <AsyncActionForm onSubmit={handleChangePassword}>
          <div className="aps-settings-password-fields">
            <PasswordField
              label={text("كلمة المرور الحالية", "Current password")}
              placeholder={text("أدخل كلمة المرور الحالية", "Enter current password")}
              autoComplete="current-password"
              value={currentPassword}
              onChange={setCurrentPassword}
              visible={showCurrentPassword}
              onToggle={() => setShowCurrentPassword((value) => !value)}
              inputStyle={inputStyle}
              text={text}
            />
            <PasswordField
              label={text("كلمة المرور الجديدة", "New password")}
              placeholder={text("6 أحرف على الأقل", "At least 6 characters")}
              autoComplete="new-password"
              value={newPassword}
              onChange={setNewPassword}
              visible={showNewPassword}
              onToggle={() => setShowNewPassword((value) => !value)}
              inputStyle={inputStyle}
              text={text}
            />
            <PasswordField
              label={text("تأكيد كلمة المرور الجديدة", "Confirm new password")}
              placeholder={text("أعد كتابة كلمة المرور الجديدة", "Re-enter the new password")}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword((value) => !value)}
              inputStyle={inputStyle}
              text={text}
            />
          </div>

          <div className="aps-settings-password-hints">
            <div><CheckCircle2 size={15} color={newPassword.length >= 6 ? "var(--aps-success)" : "var(--aps-brand-600)"} /> {text("6 أحرف على الأقل", "At least 6 characters")}</div>
            <div><CheckCircle2 size={15} color={confirmPassword && newPassword === confirmPassword ? "var(--aps-success)" : "var(--aps-brand-600)"} /> {text("تأكيد كلمة المرور مطابق", "Password confirmation matches")}</div>
          </div>

          <div className="aps-settings-form-actions">
            <button type="submit" className="aps-settings-button primary" disabled={changingPassword}>
              {changingPassword ? <RefreshCw size={16} className="aps-settings-spin" /> : <LockKeyhole size={16} />}
              {changingPassword ? text("جارٍ تحديث كلمة المرور...", "Updating password...") : text("تحديث كلمة المرور", "Update password")}
            </button>
          </div>
        </AsyncActionForm>
      </div>

      <div className="aps-settings-readonly-note">
        <ShieldCheck size={17} />
        <span>{text("يتم التحقق من كلمة المرور الحالية من خلال Firebase قبل حفظ كلمة المرور الجديدة.", "Firebase verifies your current password before saving the new one.")}</span>
      </div>
    </div>
  );

  const renderSystem = () => (
    <div className="aps-settings-stack">
      <div className="aps-settings-panel-inner" style={panelStyle}>
        <div className="aps-settings-panel-heading">
          <div>
            <h3>{text("معلومات النظام", "System information")}</h3>
            <p>{text("بيانات تعريفية عن نسخة التطبيق الحالية ونطاق الوصول.", "Details about the current application build and access scope.")}</p>
          </div>
          <MonitorCog size={21} color="var(--aps-text-muted)" />
        </div>
        <div className="aps-settings-system-grid">
          <div className="aps-settings-system-item">
            <span className="aps-settings-system-icon"><Sparkles size={18} /></span>
            <div><small>{text("اسم النظام", "Application")}</small><strong>{text("نظام A Perfume Story", "A Perfume Story ERP")}</strong></div>
          </div>
          <div className="aps-settings-system-item">
            <span className="aps-settings-system-icon"><Activity size={18} /></span>
            <div><small>{text("إصدار التطبيق", "Application version")}</small><strong>{text("الإصدار APS", "APS v")}{appVersion}</strong></div>
          </div>
          <div className="aps-settings-system-item">
            <span className="aps-settings-system-icon"><UsersRound size={18} /></span>
            <div><small>{text("المستخدم الحالي", "Current user")}</small><strong>{user?.name || user?.email || "—"}</strong></div>
          </div>
          <div className="aps-settings-system-item">
            <span className="aps-settings-system-icon"><Building2 size={18} /></span>
            <div><small>{text("نطاق الوصول", "Access scope")}</small><strong>{branchesLabel}</strong></div>
          </div>
        </div>
      </div>

      <div className="aps-settings-readonly-note">
        <Shield size={17} />
        <span>{text("تعرض هذه الصفحة معلومات النظام فقط. إدارة البيانات التشغيلية تتم من خلال الصفحات المخصصة لها.", "This area is read-only. Operational data is managed through its dedicated workflows.")}</span>
      </div>
    </div>
  );

  return (
    <div className="aps-settings-page" dir={isArabic ? "rtl" : "ltr"}>
      <style>{`
        .aps-settings-page { width:100%; max-width:1440px; margin:0 auto; padding:4px 0 36px; color:${theme.colors.text || "var(--aps-brand-800)"}; }
        .aps-settings-page * { box-sizing:border-box; }
        .aps-settings-topbar { display:flex; align-items:flex-end; justify-content:space-between; gap:16px; margin-bottom:24px; }
        .aps-settings-title-wrap { display:flex; align-items:center; gap:13px; }
        .aps-settings-title-icon { width:48px; height:48px; border-radius:15px; display:flex; align-items:center; justify-content:center; background:var(--aps-surface); color:var(--aps-brand-600); }
        .aps-settings-topbar h1 { margin:0; font-size:clamp(24px,3vw,31px); font-weight:850; letter-spacing:-.6px; }
        .aps-settings-topbar p { margin:6px 0 0; color:${theme.colors.textSecondary || "var(--aps-brand-600)"}; font-size:13px; }
        .aps-settings-version { display:inline-flex; align-items:center; gap:7px; padding:8px 12px; border:1px solid var(--aps-surface-soft); border-radius:999px; color:var(--aps-brand-600); background:var(--aps-surface); font-size:11px; font-weight:800; direction:ltr; }
        .aps-settings-layout { display:grid; grid-template-columns:260px minmax(0,1fr); gap:20px; align-items:start; }
        .aps-settings-sidebar { padding:14px; position:sticky; top:18px; }
        .aps-settings-sidebar-user { display:flex; align-items:center; gap:11px; padding:10px 8px 18px; margin-bottom:10px; border-bottom:1px solid var(--aps-surface-soft); min-width:0; }
        .aps-settings-avatar { width:43px; height:43px; flex:0 0 43px; border-radius:14px; display:flex; align-items:center; justify-content:center; color:var(--aps-brand-600); background:linear-gradient(145deg,var(--aps-surface-soft),var(--aps-surface)); font-size:14px; font-weight:900; }
        .aps-settings-sidebar-user-copy { min-width:0; }
        .aps-settings-sidebar-user-copy strong { display:block; font-size:13px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
        .aps-settings-sidebar-user-copy span { display:block; color:var(--aps-brand-600); font-size:11px; margin-top:4px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
        .aps-settings-nav-label { padding:8px 10px; color:var(--aps-brand-600); font-size:10px; font-weight:850; letter-spacing:.8px; }
        .aps-settings-nav { display:flex; flex-direction:column; gap:5px; }
        .aps-settings-nav-item { appearance:none; border:1px solid transparent; background:transparent; width:100%; display:flex; gap:11px; align-items:center; padding:11px 10px; border-radius:12px; cursor:pointer; text-align:start; color:var(--aps-brand-600); transition:all .18s ease; font-family:inherit; }
        .aps-settings-nav-item:hover { background:var(--aps-surface); }
        .aps-settings-nav-item.active { background:var(--aps-surface); border-color:var(--aps-surface-soft); color:var(--aps-brand-600); }
        .aps-settings-nav-icon { width:34px; height:34px; flex:0 0 34px; border-radius:10px; display:flex; align-items:center; justify-content:center; background:var(--aps-surface-soft); color:var(--aps-brand-600); }
        .aps-settings-nav-item.active .aps-settings-nav-icon { background:var(--aps-surface-soft); color:var(--aps-brand-600); }
        .aps-settings-nav-copy { flex:1; min-width:0; }
        .aps-settings-nav-copy strong { display:block; font-size:12px; font-weight:800; }
        .aps-settings-nav-copy small { display:block; color:var(--aps-brand-600); font-size:10px; margin-top:3px; line-height:1.4; }
        .aps-settings-nav-arrow { opacity:.55; }
        .aps-settings-sidebar-foot { display:flex; align-items:center; gap:8px; color:var(--aps-brand-600); font-size:10px; padding:17px 9px 5px; margin-top:12px; border-top:1px solid var(--aps-surface-soft); }
        .aps-settings-content { min-width:0; }
        .aps-settings-content-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:2px 2px 16px; }
        .aps-settings-content-heading-left { display:flex; align-items:center; gap:11px; min-width:0; }
        .aps-settings-content-heading-icon { width:39px; height:39px; flex:0 0 39px; border-radius:12px; display:flex; align-items:center; justify-content:center; color:var(--aps-brand-600); background:var(--aps-surface); }
        .aps-settings-content-heading h2 { margin:0; font-size:18px; font-weight:850; }
        .aps-settings-content-heading p { margin:4px 0 0; color:var(--aps-brand-600); font-size:11px; }
        .aps-settings-stack { display:flex; flex-direction:column; gap:16px; }
        .aps-settings-welcome { position:relative; overflow:hidden; padding:25px 27px; min-height:156px; border-radius:22px; display:flex; justify-content:space-between; align-items:center; gap:15px; background:linear-gradient(120deg,var(--aps-brand-800) 0%,var(--aps-brand-600) 58%,var(--aps-brand-600) 100%); color:var(--aps-surface); }
        .aps-settings-welcome:after { content:""; position:absolute; width:230px; height:230px; border-radius:50%; border:1px solid color-mix(in srgb, var(--aps-surface) 15%, transparent); inset-inline-end:-65px; top:-105px; box-shadow:0 0 0 25px color-mix(in srgb, var(--aps-surface) 3.5%, transparent),0 0 0 52px color-mix(in srgb, var(--aps-surface) 2.5%, transparent); }
        .aps-settings-welcome-copy { position:relative; z-index:1; }
        .aps-settings-eyebrow { font-size:9px; font-weight:900; letter-spacing:1.7px; color:var(--aps-brand-100); }
        .aps-settings-welcome h2 { margin:10px 0 7px; font-size:25px; font-weight:900; }
        .aps-settings-welcome p { margin:0; color:var(--aps-surface-soft); font-size:12px; line-height:1.7; }
        .aps-settings-welcome-icon { position:relative; z-index:1; width:58px; height:58px; flex:0 0 58px; display:flex; align-items:center; justify-content:center; border-radius:18px; background:color-mix(in srgb, var(--aps-surface) 13%, transparent); border:1px solid color-mix(in srgb, var(--aps-surface) 20%, transparent); }
        .aps-settings-overview-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; }
        .aps-settings-info-card { min-width:0; padding:16px; border-radius:18px; border:1px solid ${theme.colors.border || "var(--aps-surface-soft)"}; background:${theme.colors.card || "var(--aps-surface)"}; box-shadow:0 4px 15px color-mix(in srgb, var(--aps-brand-800) 2.5%, transparent); }
        .aps-settings-info-icon { width:36px; height:36px; border-radius:11px; display:flex; align-items:center; justify-content:center; margin-bottom:13px; }
        .aps-settings-info-icon.blue { background:var(--aps-surface); color:var(--aps-brand-600); } .aps-settings-info-icon.violet { background:var(--aps-surface); color:var(--aps-brand-600); } .aps-settings-info-icon.teal { background:var(--aps-surface); color:var(--aps-brand-800); }
        .aps-settings-info-label { color:var(--aps-brand-600); font-size:11px; margin-bottom:6px; }
        .aps-settings-info-value { font-size:16px; font-weight:850; overflow-wrap:anywhere; min-height:22px; }
        .aps-settings-info-value.aps-settings-wrap { font-size:13px; }
        .aps-settings-muted-note { display:block; margin-top:7px; font-size:10px; color:var(--aps-brand-600); }
        .aps-settings-text-action { display:inline-flex; align-items:center; gap:4px; padding:0; margin-top:10px; border:0; background:transparent; color:var(--aps-brand-600); font-size:11px; font-weight:800; cursor:pointer; font-family:inherit; }
        .aps-settings-panel-inner { padding:21px; }
        .aps-settings-panel-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:15px; padding-bottom:17px; margin-bottom:18px; border-bottom:1px solid var(--aps-surface-soft); }
        .aps-settings-panel-heading h3 { margin:0; font-size:15px; font-weight:850; }
        .aps-settings-panel-heading p { margin:5px 0 0; color:var(--aps-brand-600); font-size:11px; line-height:1.65; }
        .aps-settings-link-list { display:flex; flex-direction:column; }
        .aps-settings-link-row { width:100%; display:flex; align-items:center; gap:12px; padding:12px 2px; border:0; border-bottom:1px solid var(--aps-surface-soft); background:transparent; cursor:pointer; text-align:start; font-family:inherit; }
        .aps-settings-link-row:last-child { border-bottom:0; }
        .aps-settings-link-icon { width:38px; height:38px; flex:0 0 38px; display:flex; align-items:center; justify-content:center; border-radius:12px; }
        .aps-settings-link-icon.blue { background:var(--aps-surface); color:var(--aps-brand-600); } .aps-settings-link-icon.green { background:var(--aps-surface-soft); color:var(--aps-success); } .aps-settings-link-icon.orange { background:var(--aps-surface-soft); color:var(--aps-brand-500); }
        .aps-settings-link-copy { flex:1; min-width:0; }
        .aps-settings-link-copy strong { display:block; color:var(--aps-brand-800); font-size:12px; font-weight:800; }
        .aps-settings-link-copy small { display:block; color:var(--aps-brand-600); font-size:10px; margin-top:4px; line-height:1.5; }
        .aps-settings-row-chevron { color:var(--aps-brand-600); }
        .aps-settings-security-tip,.aps-settings-readonly-note { display:flex; align-items:flex-start; gap:11px; padding:14px 16px; border:1px solid var(--aps-surface-soft); border-radius:15px; background:var(--aps-surface); color:var(--aps-brand-600); }
        .aps-settings-tip-icon { width:32px; height:32px; flex:0 0 32px; display:flex; align-items:center; justify-content:center; border-radius:10px; background:var(--aps-surface-soft); }
        .aps-settings-security-tip strong { display:block; font-size:12px; }
        .aps-settings-security-tip p { margin:4px 0 0; color:var(--aps-brand-600); font-size:11px; line-height:1.6; }
        .aps-settings-profile-banner { display:flex; align-items:center; gap:16px; padding:20px; border:1px solid var(--aps-surface-soft); border-radius:20px; background:linear-gradient(110deg,var(--aps-surface),var(--aps-surface)); }
        .aps-settings-avatar-large { width:66px; height:66px; flex:0 0 66px; border-radius:20px; display:flex; align-items:center; justify-content:center; background:linear-gradient(145deg,var(--aps-brand-600),var(--aps-brand-600)); color:var(--aps-surface); font-size:21px; font-weight:900; box-shadow:0 8px 18px color-mix(in srgb, var(--aps-brand-600) 18%, transparent); }
        .aps-settings-profile-banner-copy { min-width:0; }
        .aps-settings-profile-banner h3 { margin:0; font-size:17px; font-weight:900; overflow-wrap:anywhere; }
        .aps-settings-profile-banner p { margin:5px 0 8px; color:var(--aps-brand-600); font-size:12px; overflow-wrap:anywhere; }
        .aps-settings-role-pill { display:inline-flex; align-items:center; gap:5px; padding:4px 9px; border-radius:999px; background:var(--aps-surface-soft); color:var(--aps-brand-600); font-size:10px; font-weight:800; }
        .aps-settings-form-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
        .aps-settings-field { min-width:0; }
        .aps-settings-field-full { grid-column:1/-1; }
        .aps-settings-field label,.aps-settings-password-field label { display:block; margin-bottom:8px; color:var(--aps-brand-600); font-size:11px; font-weight:800; }
        .aps-settings-readonly { width:100%; min-height:48px; display:flex; align-items:center; gap:9px; padding:0 13px; border:1px solid var(--aps-surface-soft); border-radius:12px; background:var(--aps-surface); color:var(--aps-brand-600); font-size:12px; }
        .aps-settings-readonly span { flex:1; min-width:0; overflow-wrap:anywhere; }
        .aps-settings-form-actions { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:9px; margin-top:20px; }
        .aps-settings-button { min-height:43px; padding:0 15px; display:inline-flex; align-items:center; justify-content:center; gap:8px; border:1px solid transparent; border-radius:11px; font-family:inherit; font-size:12px; font-weight:800; cursor:pointer; transition:all .18s ease; }
        .aps-settings-button:disabled { opacity:.55; cursor:not-allowed; }
        .aps-settings-button.primary { color:var(--aps-surface); background:linear-gradient(135deg,var(--aps-brand-600),var(--aps-brand-600)); box-shadow:0 5px 12px color-mix(in srgb, var(--aps-brand-600) 13%, transparent); }
        .aps-settings-button.secondary { color:var(--aps-brand-600); background:var(--aps-surface); border-color:var(--aps-surface-soft); }
        .aps-settings-button.danger { color:var(--aps-surface); background:var(--aps-danger); }
        .aps-settings-readonly-note { align-items:center; color:var(--aps-brand-600); background:var(--aps-surface); border-color:var(--aps-surface-soft); font-size:11px; line-height:1.65; }
        .aps-settings-readonly-note svg { flex:0 0 auto; color:var(--aps-brand-600); }
        .aps-settings-security-banner { display:flex; align-items:center; gap:14px; padding:18px 20px; border-radius:18px; background:linear-gradient(110deg,var(--aps-surface-soft),var(--aps-surface)); border:1px solid var(--aps-olive-soft); }
        .aps-settings-security-banner-icon { width:47px; height:47px; flex:0 0 47px; border-radius:15px; background:var(--aps-olive-soft); color:var(--aps-success); display:flex; align-items:center; justify-content:center; }
        .aps-settings-security-banner h3 { margin:0; font-size:14px; font-weight:850; color:var(--aps-success); }
        .aps-settings-security-banner p { margin:5px 0 0; font-size:11px; color:var(--aps-success); line-height:1.6; }
        .aps-settings-password-fields { display:flex; flex-direction:column; gap:15px; max-width:620px; }
        .aps-settings-password-input-wrap { position:relative; }
        .aps-settings-password-input-wrap input { padding-inline-end:48px !important; }
        .aps-settings-eye-button { position:absolute; top:50%; inset-inline-end:7px; transform:translateY(-50%); width:34px; height:34px; display:flex; align-items:center; justify-content:center; border:0; border-radius:9px; background:transparent; color:var(--aps-brand-600); cursor:pointer; }
        .aps-settings-password-hints { display:flex; flex-wrap:wrap; gap:15px; margin-top:16px; color:var(--aps-brand-600); font-size:10px; }
        .aps-settings-password-hints div { display:flex; align-items:center; gap:6px; }
        .aps-settings-system-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:11px; }
        .aps-settings-system-item { min-width:0; display:flex; align-items:center; gap:11px; padding:14px; border:1px solid var(--aps-surface-soft); border-radius:14px; background:var(--aps-surface); }
        .aps-settings-system-icon { width:36px; height:36px; flex:0 0 36px; display:flex; align-items:center; justify-content:center; border-radius:11px; background:var(--aps-surface); color:var(--aps-brand-600); }
        .aps-settings-system-item small { display:block; margin-bottom:4px; color:var(--aps-brand-600); font-size:10px; }
        .aps-settings-system-item strong { display:block; color:var(--aps-brand-800); font-size:11px; overflow-wrap:anywhere; }
        .aps-settings-notice { position:fixed; z-index:9999; inset-inline-end:24px; bottom:24px; max-width:min(420px,calc(100vw - 32px)); display:flex; align-items:center; gap:10px; padding:13px 16px; border-radius:13px; box-shadow:0 12px 35px color-mix(in srgb, var(--aps-brand-800) 16%, transparent); font-size:12px; font-weight:750; animation:apsNoticeIn .2s ease; }
        .aps-settings-notice.success { color:var(--aps-success); background:var(--aps-surface); border:1px solid var(--aps-olive-soft); }
        .aps-settings-notice.error { color:var(--aps-danger); background:var(--aps-surface); border:1px solid var(--aps-danger-soft); }
        .aps-settings-notice.info { color:var(--aps-brand-600); background:var(--aps-surface); border:1px solid var(--aps-brand-100); }
        .aps-settings-spin { animation:apsSpin 1s linear infinite; }
        @keyframes apsSpin { to { transform:rotate(360deg); } }
        @keyframes apsNoticeIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        @media (max-width: 900px) { .aps-settings-layout { grid-template-columns:220px minmax(0,1fr); gap:14px; } .aps-settings-sidebar { padding:10px; } .aps-settings-overview-grid { grid-template-columns:1fr 1fr; } .aps-settings-overview-grid > :last-child { grid-column:1/-1; } }
        @media (max-width: 390px) { .aps-settings-overview-grid { grid-template-columns:1fr; } .aps-settings-overview-grid > :last-child { grid-column:auto; } .aps-settings-title-wrap { gap:9px; } .aps-settings-topbar h1 { font-size:23px; } }

        /* Header account summary */
        .aps-settings-topbar-meta { display:flex; align-items:center; justify-content:flex-end; gap:10px; min-width:0; }
        .aps-settings-header-account { display:flex; align-items:center; gap:9px; min-width:0; padding:7px 10px; border:1px solid var(--aps-surface-soft); border-radius:15px; background:var(--aps-surface); }
        .aps-settings-header-avatar { width:35px; height:35px; flex:0 0 35px; display:flex; align-items:center; justify-content:center; border-radius:11px; background:var(--aps-surface-soft); color:var(--aps-brand-700); font-size:12px; font-weight:900; }
        .aps-settings-header-account-copy { display:flex; flex-direction:column; min-width:0; max-width:170px; gap:3px; }
        .aps-settings-header-account-copy strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--aps-brand-800); font-size:11px; }
        .aps-settings-header-account-copy span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--aps-brand-600); font-size:10px; }
        .aps-settings-header-account .aps-settings-role-pill { white-space:nowrap; }
        .aps-settings-page { min-width:0; max-width:100%; overflow-x:clip; }
        .aps-settings-page button,.aps-settings-page input { max-width:100%; }
        .aps-settings-layout > *, .aps-settings-content, .aps-settings-stack, .aps-settings-panel-inner { min-width:0; }
        .aps-settings-field-group { display:flex; flex-direction:column; gap:13px; }
        .aps-settings-locked-group { margin-top:22px; padding-top:19px; border-top:1px solid var(--aps-surface-soft); }
        .aps-settings-field-group-heading { display:flex; flex-direction:column; gap:4px; }
        .aps-settings-field-group-heading strong { color:var(--aps-brand-800); font-size:12px; font-weight:850; }
        .aps-settings-field-group-heading span { color:var(--aps-brand-600); font-size:10px; line-height:1.6; }
        .aps-settings-email-form { display:flex; flex-direction:column; gap:13px; min-width:0; }
        .aps-settings-email-help { margin:0; padding:11px 13px; border-radius:11px; background:var(--aps-surface); color:var(--aps-brand-600); font-size:11px; line-height:1.75; }
        .aps-settings-email-steps { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:9px; margin:0 0 16px; }
        .aps-settings-email-step { display:flex; align-items:flex-start; gap:9px; min-width:0; padding:12px; border:1px solid var(--aps-surface-soft); border-radius:13px; background:var(--aps-surface); }
        .aps-settings-email-step > span { width:25px; height:25px; flex:0 0 25px; display:flex; align-items:center; justify-content:center; border-radius:8px; background:var(--aps-surface-soft); color:var(--aps-brand-700); font-size:10px; font-weight:900; }
        .aps-settings-email-step strong { display:block; color:var(--aps-brand-800); font-size:10px; line-height:1.5; }
        .aps-settings-email-step small { display:block; margin-top:3px; color:var(--aps-brand-600); font-size:9px; line-height:1.5; }
        .aps-settings-email-status { display:flex; align-items:flex-start; gap:12px; min-width:0; margin-bottom:15px; padding:14px; border:1px solid var(--aps-olive-soft); border-radius:14px; background:var(--aps-surface); }
        .aps-settings-email-status-icon { width:37px; height:37px; flex:0 0 37px; display:flex; align-items:center; justify-content:center; border-radius:11px; background:var(--aps-olive-soft); color:var(--aps-success); }
        .aps-settings-email-status-copy { min-width:0; flex:1; }
        .aps-settings-email-status-heading { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
        .aps-settings-email-status-heading strong { color:var(--aps-brand-800); font-size:12px; }
        .aps-settings-email-status-heading span { padding:3px 8px; border-radius:999px; background:var(--aps-olive-soft); color:var(--aps-success); font-size:9px; font-weight:850; }
        .aps-settings-email-status-copy p { margin:6px 0; color:var(--aps-brand-600); font-size:10px; line-height:1.65; }
        .aps-settings-email-status-copy b { display:block; color:var(--aps-brand-800); font-size:11px; overflow-wrap:anywhere; }
        .aps-settings-email-actions { margin-top:3px; }
        .aps-settings-nav-item:focus-visible,.aps-settings-button:focus-visible,.aps-settings-eye-button:focus-visible,.aps-settings-link-row:focus-visible,.aps-settings-text-action:focus-visible { outline:3px solid color-mix(in srgb,var(--aps-brand-500) 35%,transparent); outline-offset:2px; }
        .aps-settings-page[dir="rtl"] .aps-settings-nav-arrow,.aps-settings-page[dir="rtl"] .aps-settings-row-chevron { transform:scaleX(-1); }
        .aps-settings-page[dir="rtl"] .aps-settings-text-action svg { transform:scaleX(-1); }
        .aps-settings-page input:focus-visible { border-color:var(--aps-brand-500) !important; box-shadow:0 0 0 3px color-mix(in srgb,var(--aps-brand-500) 12%,transparent); }

        @media (max-width: 1100px) {
          .aps-settings-layout { grid-template-columns:232px minmax(0,1fr); gap:15px; }
          .aps-settings-header-account-copy { max-width:130px; }
        }
        @media (max-width: 820px) {
          .aps-settings-topbar { align-items:flex-start; flex-direction:column; margin-bottom:17px; }
          .aps-settings-topbar-meta { width:100%; justify-content:space-between; }
          .aps-settings-header-account { flex:1; }
          .aps-settings-layout { grid-template-columns:minmax(0,1fr); gap:14px; }
          .aps-settings-sidebar { position:static; top:auto; padding:13px; }
          .aps-settings-sidebar-user { padding:2px 3px 12px; margin-bottom:8px; }
          .aps-settings-nav { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
          .aps-settings-nav-item { min-height:58px; padding:9px; gap:8px; border-color:var(--aps-surface-soft); background:var(--aps-surface); }
          .aps-settings-nav-copy small,.aps-settings-nav-arrow { display:none; }
          .aps-settings-nav-copy strong { font-size:11px; line-height:1.4; }
          .aps-settings-nav-icon { width:31px; height:31px; flex-basis:31px; }
          .aps-settings-sidebar-foot { display:none; }
          .aps-settings-content-heading { margin-bottom:12px; }
          .aps-settings-overview-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }
          .aps-settings-overview-grid > :last-child { grid-column:auto; }
        }
        @media (max-width: 600px) {
          .aps-settings-page { padding-top:0; padding-bottom:24px; }
          .aps-settings-topbar { gap:12px; }
          .aps-settings-title-icon { width:42px; height:42px; flex-basis:42px; border-radius:13px; }
          .aps-settings-topbar h1 { font-size:24px; }
          .aps-settings-topbar p { max-width:42ch; font-size:11px; line-height:1.6; }
          .aps-settings-topbar-meta { align-items:stretch; gap:8px; }
          .aps-settings-header-account { padding:7px 8px; }
          .aps-settings-header-account-copy { max-width:none; }
          .aps-settings-header-account .aps-settings-role-pill { display:none; }
          .aps-settings-version { justify-content:center; padding:7px 9px; font-size:9px; white-space:nowrap; }
          .aps-settings-overview-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; }
          .aps-settings-overview-grid > :last-child { grid-column:1/-1; }
          .aps-settings-info-card { padding:13px; border-radius:15px; }
          .aps-settings-info-value { font-size:14px; }
          .aps-settings-welcome { min-height:132px; padding:19px; border-radius:18px; }
          .aps-settings-welcome h2 { font-size:21px; }
          .aps-settings-welcome p { max-width:38ch; font-size:11px; }
          .aps-settings-welcome-icon { width:46px; height:46px; flex-basis:46px; border-radius:14px; }
          .aps-settings-panel-inner { padding:16px; border-radius:17px !important; }
          .aps-settings-panel-heading { gap:10px; padding-bottom:13px; margin-bottom:14px; }
          .aps-settings-panel-heading h3 { font-size:14px; }
          .aps-settings-panel-heading p { font-size:10px; }
          .aps-settings-profile-banner { padding:15px; border-radius:17px; }
          .aps-settings-avatar-large { width:55px; height:55px; flex-basis:55px; border-radius:16px; font-size:18px; }
          .aps-settings-form-grid { grid-template-columns:minmax(0,1fr); gap:13px; }
          .aps-settings-field-full { grid-column:auto; }
          .aps-settings-readonly { min-height:46px; padding-inline:11px; }
          .aps-settings-form-actions { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:8px; }
          .aps-settings-form-actions .aps-settings-button { width:100%; min-height:47px; padding-inline:10px; }
          .aps-settings-email-steps { grid-template-columns:1fr; gap:7px; }
          .aps-settings-email-step { align-items:center; padding:9px 11px; }
          .aps-settings-email-step small { margin-top:1px; }
          .aps-settings-password-hints { gap:10px; font-size:9px; }
          .aps-settings-system-grid { grid-template-columns:minmax(0,1fr); }
          .aps-settings-notice { inset-inline:12px; bottom:12px; max-width:none; width:auto; padding:12px 13px; }
        }
        @media (max-width: 380px) {
          .aps-settings-title-wrap { align-items:flex-start; }
          .aps-settings-topbar-meta { flex-direction:column; }
          .aps-settings-version { align-self:flex-start; }
          .aps-settings-overview-grid { grid-template-columns:minmax(0,1fr); }
          .aps-settings-overview-grid > :last-child { grid-column:auto; }
          .aps-settings-info-card { display:grid; grid-template-columns:36px minmax(0,1fr); column-gap:10px; align-items:center; }
          .aps-settings-info-icon { grid-row:span 3; margin:0; }
          .aps-settings-info-label,.aps-settings-info-value,.aps-settings-muted-note,.aps-settings-text-action { grid-column:2; }
          .aps-settings-info-label { margin:0; }
          .aps-settings-profile-banner { align-items:flex-start; }
          .aps-settings-content-heading h2 { font-size:16px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .aps-settings-page *, .aps-settings-page *::before, .aps-settings-page *::after { scroll-behavior:auto !important; animation-duration:.01ms !important; animation-iteration-count:1 !important; transition-duration:.01ms !important; }
        }
      `}</style>

      <div className="aps-settings-topbar">
        <div className="aps-settings-title-wrap">
          <div className="aps-settings-title-icon"><Settings2 size={23} /></div>
          <div>
            <h1>{text("الإعدادات", "Settings")}</h1>
            <p>{text("إدارة حسابك وإعدادات نظام A Perfume Story", "Manage your A Perfume Story account and system settings")}</p>
          </div>
        </div>
        <div className="aps-settings-topbar-meta">
          <div className="aps-settings-header-account">
            <div className="aps-settings-header-avatar">{getInitials(user?.name)}</div>
            <div className="aps-settings-header-account-copy">
              <strong>{user?.name || text("مستخدم النظام", "System user")}</strong>
              <span dir="ltr">{user?.email || "—"}</span>
            </div>
            <span className="aps-settings-role-pill"><BadgeCheck size={13} /> {getRoleLabel(user?.role, isArabic)}</span>
          </div>
          <div className="aps-settings-version"><Sparkles size={13} /> {text("الإصدار APS", "APS v")}{appVersion}</div>
        </div>
      </div>

      <div className="aps-settings-layout">
        <aside className="aps-settings-sidebar" style={panelStyle}>
          <div className="aps-settings-sidebar-user">
            <div className="aps-settings-avatar">{getInitials(user?.name)}</div>
            <div className="aps-settings-sidebar-user-copy">
              <strong>{user?.name || text("مستخدم النظام", "System user")}</strong>
              <span>{user?.email || "—"}</span>
            </div>
          </div>
          <div className="aps-settings-nav-label">{text("الإعدادات", "SETTINGS")}</div>
          <nav className="aps-settings-nav" aria-label={text("أقسام الإعدادات", "Settings sections")}>
            {sections.map((section) => {
              const Icon = section.icon;
              const isActive = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  className={`aps-settings-nav-item${isActive ? " active" : ""}`}
                  onClick={() => setActiveSection(section.id)}
                  aria-current={isActive ? "page" : undefined}
                >
                  <span className="aps-settings-nav-icon"><Icon size={17} /></span>
                  <span className="aps-settings-nav-copy"><strong>{section.label}</strong><small>{section.description}</small></span>
                  <ChevronRight size={15} className="aps-settings-nav-arrow" />
                </button>
              );
            })}
          </nav>
          <div className="aps-settings-sidebar-foot"><ShieldCheck size={14} /> {text("إعدادات آمنة حسب صلاحياتك", "Secure settings based on your access")}</div>
        </aside>

        <main className="aps-settings-content">
          <div className="aps-settings-content-heading">
            <div className="aps-settings-content-heading-left">
              <div className="aps-settings-content-heading-icon"><ActiveIcon size={19} /></div>
              <div>
                <h2>{activeSectionInfo.label}</h2>
                <p>{activeSectionInfo.description}</p>
              </div>
            </div>
          </div>

          {activeSection === "overview" && renderOverview()}
          {activeSection === "profile" && renderProfile()}
          {activeSection === "security" && renderSecurity()}
          {activeSection === "system" && isSuperAdmin && renderSystem()}
        </main>
      </div>

      {notice && (
        <div className={`aps-settings-notice ${notice.type}`} role="status">
          {notice.type === "success" ? <CheckCircle2 size={18} /> : notice.type === "error" ? <AlertTriangle size={18} /> : <CircleHelp size={18} />}
          <span>{notice.message}</span>
        </div>
      )}
    </div>
  );
}

function PasswordField({ label, placeholder, value, onChange, visible, onToggle, inputStyle, text, autoComplete = "new-password" }) {
  return (
    <div className="aps-settings-password-field">
      <label>{label}</label>
      <div className="aps-settings-password-input-wrap">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          style={inputStyle}
        />
        <button
          type="button"
          className="aps-settings-eye-button"
          onClick={onToggle}
          aria-label={visible ? text("إخفاء كلمة المرور", "Hide password") : text("إظهار كلمة المرور", "Show password")}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </div>
  );
}
