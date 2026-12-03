import AsyncActionForm from "../components/ui/AsyncActionForm";
import AsyncActionButton from "../components/ui/AsyncActionButton";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  signInWithEmailAndPassword,
  setPersistence,
  browserSessionPersistence,
  sendPasswordResetEmail,
} from "firebase/auth";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { auth } from "../firebaseAuth";

const getSavedEmail = () => {
  try {
    return localStorage.getItem("rememberEmail") || "";
  } catch {
    return "";
  }
};

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const getSavedLanguage = () => {
  try {
    return localStorage.getItem("apsLoginLanguage") === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
};

const LOGIN_COPY = {
  en: {
    headerMeta: "Business management platform",
    languageToggle: "العربية",
    languageLabel: "Switch language to Arabic",
    eyebrow: "A PERFUME STORY WORKSPACE",
    storyTitle: "Your business,",
    storyAccent: "beautifully in sync.",
    storyCopy: "A considered workspace for sales, inventory, branch operations and business insights — bringing every part of your brand together.",
    inventory: "Inventory",
    sales: "Sales",
    insights: "Insights",
    kicker: "Welcome to your workspace",
    formTitle: "Welcome back.",
    formSubtitle: "Sign in to continue to your business workspace.",
    emailLabel: "Email address",
    emailPlaceholder: "name@company.com",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    rememberEmail: "Remember email",
    forgotPassword: "Forgot password?",
    signIn: "Sign in to workspace",
    signingIn: "Signing you in...",
    securityNote: "Secure access · Your account is protected",
    footerMiddle: "One brand. One workspace.",
    footerRight: "APS business platform",
    emailRequired: "Enter your email address first.",
    credentialsRequired: "Enter your email and password to continue.",
    invalidCredentials: "The email or password you entered is incorrect.",
    accountDisabled: "This account has been disabled. Please contact your administrator.",
    tooManyAttempts: "Too many attempts. Please wait a moment and try again.",
    networkError: "Connection problem. Check your internet and try again.",
    invalidEmail: "Please enter a valid email address.",
    loginError: "We couldn't sign you in. Please try again.",
    resetSent: "If an account exists for this address, a password reset link has been sent. Check your inbox and spam folder.",
    resetInternal: "This is an internal APS address and cannot receive email. Contact your system administrator to reset the password.",
    resetFailed: "We couldn't send a reset email. Please try again later.",
    resetSending: "Sending reset link...",
  },
  ar: {
    headerMeta: "منصة إدارة الأعمال",
    languageToggle: "الإنجليزية",
    languageLabel: "تغيير اللغة إلى الإنجليزية",
    eyebrow: "مساحة عمل A PERFUME STORY",
    storyTitle: "أعمالك،",
    storyAccent: "في تناغم تام.",
    storyCopy: "مساحة متكاملة لإدارة المبيعات والمخزون وعمليات الفروع ورؤى الأعمال، تجمع كل تفاصيل علامتك التجارية في مكان واحد.",
    inventory: "المخزون",
    sales: "المبيعات",
    insights: "التحليلات",
    kicker: "مرحبًا بك في مساحة عملك",
    formTitle: "أهلًا بعودتك.",
    formSubtitle: "سجّل الدخول للمتابعة إلى مساحة عملك.",
    emailLabel: "البريد الإلكتروني",
    emailPlaceholder: "name@company.com",
    passwordLabel: "كلمة المرور",
    passwordPlaceholder: "أدخل كلمة المرور",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    rememberEmail: "تذكر البريد الإلكتروني",
    forgotPassword: "نسيت كلمة المرور؟",
    signIn: "تسجيل الدخول إلى النظام",
    signingIn: "جارٍ تسجيل الدخول...",
    securityNote: "دخول آمن · حسابك محمي",
    footerMiddle: "علامة واحدة. مساحة عمل واحدة.",
    footerRight: "منصة APS لإدارة الأعمال",
    emailRequired: "أدخل بريدك الإلكتروني أولًا.",
    credentialsRequired: "أدخل البريد الإلكتروني وكلمة المرور للمتابعة.",
    invalidCredentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    accountDisabled: "هذا الحساب غير مفعّل. يرجى التواصل مع مسؤول النظام.",
    tooManyAttempts: "محاولات كثيرة. يرجى الانتظار قليلًا ثم المحاولة مرة أخرى.",
    networkError: "مشكلة في الاتصال. تحقق من الإنترنت وحاول مرة أخرى.",
    invalidEmail: "يرجى إدخال بريد إلكتروني صحيح.",
    loginError: "تعذر تسجيل الدخول. حاول مرة أخرى.",
    resetSent: "إذا كان هناك حساب مرتبط بهذا البريد، فسيتم إرسال رابط إعادة تعيين كلمة المرور. تحقق من صندوق الوارد والبريد غير المرغوب فيه.",
    resetInternal: "هذا بريد داخلي تابع لـ APS ولا يستقبل الرسائل. تواصل مع مسؤول النظام لإعادة تعيين كلمة المرور.",
    resetFailed: "تعذر إرسال رسالة إعادة تعيين كلمة المرور. حاول مرة أخرى لاحقًا.",
    resetSending: "جارٍ إرسال رابط الاستعادة...",
  },
};

const getAuthErrorMessage = (error, copy) => {
  switch (error?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return copy.invalidCredentials;
    case "auth/user-disabled":
      return copy.accountDisabled;
    case "auth/too-many-requests":
      return copy.tooManyAttempts;
    case "auth/network-request-failed":
      return copy.networkError;
    case "auth/invalid-email":
      return copy.invalidEmail;
    default:
      return copy.loginError;
  }
};
export default function Login() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [email, setEmail] = useState(getSavedEmail);
  const [remember, setRemember] = useState(() => Boolean(getSavedEmail()));
  const [language, setLanguage] = useState(getSavedLanguage);
  const isArabic = language === "ar";
  const copy = LOGIN_COPY[language];
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const showNotice = (message, type = "error") => {
    setNotice({ message, type });
  };

  const handleLanguageToggle = () => {
    setLanguage((current) => {
      const nextLanguage = current === "ar" ? "en" : "ar";
      try {
        localStorage.setItem("apsLoginLanguage", nextLanguage);
      } catch (storageError) {
        console.warn("Could not save login language preference:", storageError);
      }
      return nextLanguage;
    });
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    if (loading) return;

    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      showNotice(copy.credentialsRequired);
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      showNotice(copy.invalidEmail);
      return;
    }

    try {
      setLoading(true);
      await setPersistence(auth, browserSessionPersistence);
      await signInWithEmailAndPassword(auth, normalizedEmail, password);

      try {
        if (remember) {
          localStorage.setItem("rememberEmail", normalizedEmail);
        } else {
          localStorage.removeItem("rememberEmail");
        }
      } catch (storageError) {
        console.warn("Could not update remembered email:", storageError);
      }

      navigate("/home", { replace: true });
    } catch (error) {
      console.error("Login error:", error);
      showNotice(getAuthErrorMessage(error, copy));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (loading || resetLoading) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      showNotice(copy.emailRequired);
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      showNotice(copy.invalidEmail);
      return;
    }
    if (normalizedEmail.endsWith("@aps.com")) {
      showNotice(copy.resetInternal);
      return;
    }

    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, normalizedEmail);
      showNotice(copy.resetSent, "success");
    } catch (error) {
      console.error("Password reset email request failed:", error);
      if (error?.code === "auth/user-not-found") {
        // Keep the response generic so the login page does not disclose
        // whether an email address is registered in Firebase Authentication.
        showNotice(copy.resetSent, "success");
      } else if (error?.code === "auth/invalid-email") {
        showNotice(copy.invalidEmail);
      } else if (error?.code === "auth/too-many-requests") {
        showNotice(copy.tooManyAttempts);
      } else if (error?.code === "auth/network-request-failed") {
        showNotice(copy.networkError);
      } else {
        showNotice(copy.resetFailed);
      }
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="aps-login-page" lang={language} dir={isArabic ? "rtl" : "ltr"}>
      <style>{`
        @keyframes aps-float {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          50% { transform: translate3d(0, -13px, 0) rotate(1deg); }
        }
        @keyframes aps-orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes aps-shimmer {
          0% { transform: translateX(-130%); }
          100% { transform: translateX(130%); }
        }
        @keyframes aps-spin {
          to { transform: rotate(360deg); }
        }
        .aps-login-page {
          min-height: 100vh;
          min-height: 100svh;
          position: relative;
          isolation: isolate;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          color: var(--aps-brand-800);
          background:
            radial-gradient(ellipse at 13% 18%, color-mix(in srgb, var(--aps-brand-500) 19%, transparent), transparent 32%),
            radial-gradient(ellipse at 82% 78%, color-mix(in srgb, var(--aps-brand-100) 34%, transparent), transparent 34%),
            linear-gradient(135deg, var(--aps-surface) 0%, var(--aps-surface-soft) 52%, var(--aps-surface-soft) 100%);
          font-family: inherit;
        }
        .aps-login-page * { box-sizing: border-box; }
        .aps-login-page button, .aps-login-page input { font: inherit; }
        .aps-login-noise {
          position: absolute; inset: 0; z-index: -1; pointer-events: none; opacity: .2;
          background-image: radial-gradient(color-mix(in srgb, var(--aps-brand-700) 17%, transparent) .55px, transparent .55px);
          background-size: 6px 6px;
          mask-image: linear-gradient(to bottom, black, transparent 85%);
        }
        .aps-login-header {
          width: min(1240px, calc(100% - 64px));
          margin: 0 auto;
          padding: 27px 0;
          display: flex; align-items: center; justify-content: space-between;
        }
        .aps-brand-lockup { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .aps-brand-logo {
          width: 42px; height: 42px; object-fit: contain; padding: 5px;
          border: 1px solid color-mix(in srgb, var(--aps-brand-500) 28%, transparent); border-radius: 13px;
          background: color-mix(in srgb, var(--aps-surface) 72%, transparent); box-shadow: 0 8px 22px color-mix(in srgb, var(--aps-brand-800) 7%, transparent);
        }
        .aps-brand-name { font-size: 11px; font-weight: 900; letter-spacing: .24em; white-space: nowrap; }
        .aps-header-meta { display: flex; align-items: center; gap: 9px; color: var(--aps-brand-500); font-size: 9px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; }
        .aps-live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--aps-brand-500); box-shadow: 0 0 0 4px color-mix(in srgb, var(--aps-brand-500) 13%, transparent); }
        .aps-login-main {
          width: min(1240px, calc(100% - 64px));
          flex: 1; margin: 0 auto; padding: 24px 0 54px;
          display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(390px, .82fr);
          align-items: center; gap: clamp(48px, 8vw, 120px);
        }
        .aps-story-panel { position: relative; min-width: 0; padding: 26px 0 30px; }
        .aps-eyebrow { display: inline-flex; align-items: center; gap: 10px; color: var(--aps-brand-500); font-size: 9px; font-weight: 900; letter-spacing: .28em; text-transform: uppercase; }
        .aps-eyebrow-line { width: 28px; height: 1px; background: var(--aps-brand-500); }
        .aps-story-title {
          max-width: 640px; margin: 25px 0 22px; color: var(--aps-brand-800);
          font-size: clamp(42px, 5.2vw, 72px); line-height: .99; letter-spacing: -.065em; font-weight: 800;
        }
        .aps-story-title em {
          display: block; color: var(--aps-brand-500); font-family: var(--aps-font-display);
          font-weight: 400; font-style: italic; letter-spacing: -.055em;
        }
        .aps-story-copy { max-width: 480px; margin: 0; color: var(--aps-brand-600); font-size: 14px; line-height: 2; }
        .aps-feature-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 28px; }
        .aps-feature-pill {
          display: inline-flex; align-items: center; gap: 8px; padding: 10px 13px;
          border: 1px solid color-mix(in srgb, var(--aps-brand-500) 34%, transparent); border-radius: 999px;
          background: color-mix(in srgb, var(--aps-surface) 48%, transparent); color: var(--aps-brand-600); font-size: 10px; font-weight: 800; letter-spacing: .07em;
        }
        .aps-feature-pill svg { color: var(--aps-brand-500); }
        .aps-visual-stage { position: absolute; width: 230px; height: 230px; right: 5%; bottom: -30px; pointer-events: none; opacity: .78; }
        .aps-visual-orbit { position: absolute; inset: 0; border: 1px solid color-mix(in srgb, var(--aps-brand-500) 27%, transparent); border-radius: 50%; animation: aps-orbit 36s linear infinite; }
        .aps-visual-orbit:before { content: ''; position: absolute; top: 18px; left: 27px; width: 7px; height: 7px; border-radius: 50%; background: var(--aps-brand-500); box-shadow: 0 0 0 6px color-mix(in srgb, var(--aps-brand-500) 12%, transparent); }
        .aps-visual-orbit.second { inset: 21px; border-color: color-mix(in srgb, var(--aps-brand-600) 42%, transparent); animation-direction: reverse; animation-duration: 29s; }
        .aps-visual-mark { position: absolute; inset: 58px; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, var(--aps-surface) 42%, transparent); border: 1px solid color-mix(in srgb, var(--aps-surface) 88%, transparent); box-shadow: 0 24px 70px color-mix(in srgb, var(--aps-brand-700) 8%, transparent); animation: aps-float 7s ease-in-out infinite; }
        .aps-visual-mark img { width: 92px; height: 92px; object-fit: contain; mix-blend-mode: multiply; }
        .aps-form-wrap { width: 100%; max-width: 470px; justify-self: end; }
        .aps-form-card {
          position: relative; overflow: hidden; padding: clamp(28px, 4vw, 42px);
          border: 1px solid color-mix(in srgb, var(--aps-surface) 86%, transparent); border-radius: 27px;
          background: color-mix(in srgb, var(--aps-surface) 72%, transparent); backdrop-filter: blur(22px); -webkit-backdrop-filter: blur(22px);
          box-shadow: 0 28px 85px color-mix(in srgb, var(--aps-brand-800) 11%, transparent), 0 3px 12px color-mix(in srgb, var(--aps-brand-800) 3.5%, transparent);
        }
        .aps-form-card:before { content: ''; position: absolute; top: 0; left: 12%; right: 12%; height: 1px; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--aps-brand-500) 55%, transparent), transparent); }
        .aps-form-logo-wrap { width: 58px; height: 58px; display: grid; place-items: center; border-radius: 18px; margin-bottom: 27px; background: linear-gradient(145deg, var(--aps-surface), var(--aps-bg)); border: 1px solid color-mix(in srgb, var(--aps-brand-500) 25%, transparent); box-shadow: 0 9px 24px color-mix(in srgb, var(--aps-brand-700) 8%, transparent); }
        .aps-form-logo-wrap img { width: 43px; height: 43px; object-fit: contain; }
        .aps-form-kicker { margin: 0 0 9px; color: var(--aps-brand-500); font-size: 9px; font-weight: 900; letter-spacing: .25em; text-transform: uppercase; }
        .aps-form-title { margin: 0; color: var(--aps-brand-800); font-size: clamp(27px, 3vw, 34px); line-height: 1.15; font-weight: 800; letter-spacing: -.045em; }
        .aps-form-subtitle { margin: 10px 0 28px; color: var(--aps-text-muted); font-size: 13px; line-height: 1.7; }
        .aps-field { margin-top: 17px; }
        .aps-field-label { display: block; margin: 0 0 9px; color: var(--aps-brand-600); font-size: 11px; font-weight: 800; letter-spacing: .035em; }
        .aps-input-wrap { position: relative; }
        .aps-input-icon { position: absolute; top: 50%; left: 15px; transform: translateY(-50%); display: flex; color: var(--aps-brand-500); pointer-events: none; }
        .aps-input {
          width: 100%; height: 53px; padding: 0 46px 0 45px; border-radius: 13px;
          border: 1px solid var(--aps-bg); outline: none; background: color-mix(in srgb, var(--aps-surface) 78%, transparent);
          color: var(--aps-brand-800); font-size: 13px; transition: border-color .2s ease, box-shadow .2s ease, background .2s ease;
        }
        .aps-input::placeholder { color: var(--aps-text-muted); }
        .aps-input:focus { border-color: var(--aps-brand-500); background: var(--aps-surface); box-shadow: 0 0 0 4px color-mix(in srgb, var(--aps-brand-500) 13%, transparent); }
        .aps-password-toggle { position: absolute; top: 50%; right: 12px; transform: translateY(-50%); width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 9px; background: transparent; color: var(--aps-text-muted); cursor: pointer; }
        .aps-password-toggle:hover { background: var(--aps-surface-soft); color: var(--aps-brand-700); }
        .aps-form-options { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 17px 0 22px; }
        .aps-remember { display: inline-flex; align-items: center; gap: 9px; color: var(--aps-brand-600); font-size: 11px; cursor: pointer; user-select: none; }
        .aps-remember input { width: 15px; height: 15px; margin: 0; accent-color: var(--aps-brand-500); cursor: pointer; }
        .aps-text-button { padding: 0; border: 0; background: transparent; color: var(--aps-brand-500); font-size: 11px; font-weight: 800; cursor: pointer; }
        .aps-text-button:hover { color: var(--aps-brand-700); text-decoration: underline; }
        .aps-submit {
          position: relative; overflow: hidden; width: 100%; height: 54px; display: flex; align-items: center; justify-content: center; gap: 11px;
          border: 0; border-radius: 14px; background: linear-gradient(110deg, var(--aps-brand-500) 0%, var(--aps-brand-500) 52%, var(--aps-brand-500) 100%);
          color: var(--aps-surface); font-size: 13px; font-weight: 900; letter-spacing: .055em; cursor: pointer;
          box-shadow: 0 12px 24px color-mix(in srgb, var(--aps-brand-500) 20%, transparent); transition: transform .2s ease, box-shadow .2s ease, opacity .2s ease;
        }
        .aps-submit:before { content: ''; position: absolute; inset: 0 auto 0 0; width: 45%; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--aps-surface) 23%, transparent), transparent); transform: translateX(-130%); }
        .aps-submit:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 16px 28px color-mix(in srgb, var(--aps-brand-500) 27%, transparent); }
        .aps-submit:hover:not(:disabled):before { animation: aps-shimmer .9s ease; }
        .aps-submit:disabled { cursor: not-allowed; opacity: .72; }
        .aps-submit svg, .aps-submit span { position: relative; z-index: 1; }
        .aps-spinner { width: 16px; height: 16px; border: 2px solid color-mix(in srgb, var(--aps-surface) 45%, transparent); border-top-color: var(--aps-surface); border-radius: 50%; animation: aps-spin .7s linear infinite; }
        .aps-security-note { display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 21px; color: var(--aps-text-muted); font-size: 10px; }
        .aps-security-note svg { color: var(--aps-brand-500); }
        .aps-login-footer { width: min(1240px, calc(100% - 64px)); margin: 0 auto; padding: 16px 0 22px; display: flex; align-items: center; justify-content: space-between; gap: 14px; border-top: 1px solid color-mix(in srgb, var(--aps-brand-500) 28%, transparent); color: var(--aps-text-muted); font-size: 9px; font-weight: 800; letter-spacing: .15em; text-transform: uppercase; }
        .aps-notice { position: fixed; z-index: 20; top: 22px; right: 22px; width: min(390px, calc(100vw - 32px)); padding: 14px 16px; display: flex; align-items: flex-start; gap: 11px; border: 1px solid color-mix(in srgb, var(--aps-surface) 85%, transparent); border-radius: 14px; background: color-mix(in srgb, var(--aps-surface) 94%, transparent); box-shadow: 0 16px 45px color-mix(in srgb, var(--aps-brand-800) 14%, transparent); color: var(--aps-brand-600); font-size: 12px; line-height: 1.6; }
        .aps-notice.success { border-color: var(--aps-bg); }
        .aps-notice-icon { flex: 0 0 auto; width: 23px; height: 23px; display: grid; place-items: center; border-radius: 8px; background: var(--aps-surface-soft); color: var(--aps-brand-500); }
        .aps-notice.success .aps-notice-icon { background: var(--aps-surface-soft); color: var(--aps-success); }
        .aps-header-actions { display: flex; align-items: center; gap: 18px; }
        .aps-language-toggle {
          min-height: 34px; padding: 0 12px; border: 1px solid color-mix(in srgb, var(--aps-brand-500) 30%, transparent);
          border-radius: 999px; background: color-mix(in srgb, var(--aps-surface) 58%, transparent);
          color: var(--aps-brand-600); font-size: 10px; font-weight: 850; cursor: pointer;
          transition: background .2s ease, border-color .2s ease, transform .2s ease;
        }
        .aps-language-toggle:hover { background: var(--aps-surface); border-color: var(--aps-brand-500); transform: translateY(-1px); }
        .aps-language-toggle:focus-visible, .aps-password-toggle:focus-visible, .aps-text-button:focus-visible, .aps-submit:focus-visible {
          outline: 3px solid color-mix(in srgb, var(--aps-brand-500) 40%, transparent); outline-offset: 3px;
        }
        .aps-text-button:disabled { cursor: wait; opacity: .6; }
        .aps-input[type="email"], .aps-input[type="text"] { direction: ltr; text-align: left; }
        .aps-input[type="password"] { direction: ltr; text-align: left; }
        .aps-login-page[dir="rtl"] .aps-story-panel,
        .aps-login-page[dir="rtl"] .aps-form-card { text-align: right; }
        .aps-login-page[dir="rtl"] .aps-header-meta { text-transform: none; letter-spacing: 0; }
        .aps-login-page[dir="rtl"] .aps-story-title { letter-spacing: 0; line-height: 1.28; }
        .aps-login-page[dir="rtl"] .aps-story-title em { letter-spacing: 0; font-style: normal; }
        .aps-login-page[dir="rtl"] .aps-story-copy { margin-inline-start: 0; margin-inline-end: auto; }
        .aps-login-page[dir="rtl"] .aps-form-logo-wrap { margin-inline-start: 0; margin-inline-end: auto; }
        .aps-login-page[dir="rtl"] .aps-eyebrow,
        .aps-login-page[dir="rtl"] .aps-form-kicker,
        .aps-login-page[dir="rtl"] .aps-form-title,
        .aps-login-page[dir="rtl"] .aps-form-subtitle,
        .aps-login-page[dir="rtl"] .aps-field-label,
        .aps-login-page[dir="rtl"] .aps-remember,
        .aps-login-page[dir="rtl"] .aps-text-button,
        .aps-login-page[dir="rtl"] .aps-submit,
        .aps-login-page[dir="rtl"] .aps-security-note,
        .aps-login-page[dir="rtl"] .aps-login-footer { letter-spacing: 0; }
        .aps-login-page[dir="rtl"] .aps-visual-stage { right: auto; left: 5%; }
        .aps-login-page[dir="rtl"] .aps-input-icon { left: auto; right: 15px; }
        .aps-login-page[dir="rtl"] .aps-input { padding: 0 46px 0 45px; }
        .aps-login-page[dir="rtl"] .aps-password-toggle { right: auto; left: 12px; }
        .aps-login-page[dir="rtl"] .aps-notice { right: auto; left: 22px; text-align: right; }
        .aps-login-page[dir="rtl"] .aps-submit svg { transform: rotate(180deg); }
        .aps-login-page[dir="rtl"] .aps-brand-name { direction: ltr; }
        @media (max-width: 980px) {
          .aps-login-main { grid-template-columns: minmax(0, .95fr) minmax(360px, .9fr); gap: 38px; }
          .aps-story-title { font-size: clamp(40px, 5vw, 58px); }
          .aps-visual-stage { width: 180px; height: 180px; right: 0; bottom: -18px; }
        }
        @media (max-width: 760px) {
          .aps-login-header, .aps-login-main, .aps-login-footer { width: min(100% - 36px, 500px); }
          .aps-login-header { padding: 18px 0; }
          .aps-header-meta { font-size: 8px; letter-spacing: .12em; }
          .aps-header-actions { gap: 10px; }
          .aps-language-toggle { min-height: 32px; padding-inline: 10px; }
          .aps-login-main { display: block; padding: 28px 0 36px; }
          .aps-story-panel { display: none; }
          .aps-form-wrap { max-width: 480px; margin: 0 auto; }
          .aps-form-card { padding: 30px 25px; }
          .aps-login-footer { font-size: 8px; letter-spacing: .08em; }
        }
        @media (max-width: 420px) {
          .aps-brand-name { font-size: 8px; letter-spacing: .1em; }
          .aps-brand-logo { width: 36px; height: 36px; }
          .aps-brand-lockup { gap: 8px; }
          .aps-header-meta { max-width: 78px; font-size: 7px; letter-spacing: 0; text-align: right; line-height: 1.35; }
          .aps-header-actions { gap: 8px; }
          .aps-language-toggle { min-height: 30px; padding-inline: 9px; font-size: 9px; }
          .aps-form-card { padding: 26px 20px; border-radius: 22px; }
          .aps-form-options { align-items: flex-start; }
          .aps-login-footer span:last-child { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .aps-login-page *, .aps-login-page *:before, .aps-login-page *:after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; transition-duration: .01ms !important; }
        }
      `}</style>

      <div className="aps-login-noise" />

      <AnimatePresence mode="wait">
        {notice && <AnimateNotice key={`${notice.type}-${notice.message}`} notice={notice} />}
      </AnimatePresence>

      <header className="aps-login-header">
        <div className="aps-brand-lockup">
          <img className="aps-brand-logo" src="/logo.png" alt="A Perfume Story" />
          <span className="aps-brand-name">A PERFUME STORY</span>
        </div>
        <div className="aps-header-actions">
          <div className="aps-header-meta">
            <span className="aps-live-dot" />
            {copy.headerMeta}
          </div>
          <button
            className="aps-language-toggle"
            type="button"
            onClick={handleLanguageToggle}
            aria-label={copy.languageLabel}
            lang={isArabic ? "en" : "ar"}
          >
            {copy.languageToggle}
          </button>
        </div>
      </header>

      <main className="aps-login-main">
        <motion.section
          className="aps-story-panel"
          initial={reduceMotion ? false : { opacity: 0, x: isArabic ? 24 : -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="aps-eyebrow">
            <span className="aps-eyebrow-line" />
            {copy.eyebrow}
          </div>

          <h1 className="aps-story-title">
            {copy.storyTitle}
            <em>{copy.storyAccent}</em>
          </h1>

          <p className="aps-story-copy">
            {copy.storyCopy}
          </p>

          <div className="aps-feature-row">
            <span className="aps-feature-pill"><Check size={13} /> {copy.inventory}</span>
            <span className="aps-feature-pill"><ArrowUpRight size={13} /> {copy.sales}</span>
            <span className="aps-feature-pill"><Sparkles size={13} /> {copy.insights}</span>
          </div>

          <div className="aps-visual-stage" aria-hidden="true">
            <div className="aps-visual-orbit" />
            <div className="aps-visual-orbit second" />
            <div className="aps-visual-mark">
              <img src="/logo.png" alt="" />
            </div>
          </div>
        </motion.section>

        <motion.section
          className="aps-form-wrap"
          initial={reduceMotion ? false : { opacity: 0, y: 22, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="aps-form-card">
            <div className="aps-form-logo-wrap">
              <img src="/logo.png" alt="A Perfume Story logo" />
            </div>

            <p className="aps-form-kicker">{copy.kicker}</p>
            <h2 className="aps-form-title">{copy.formTitle}</h2>
            <p className="aps-form-subtitle">{copy.formSubtitle}</p>

            <AsyncActionForm onSubmit={handleLogin} aria-busy={loading} noValidate>
              <div className="aps-field">
                <label className="aps-field-label" htmlFor="login-email">{copy.emailLabel}</label>
                <div className="aps-input-wrap">
                  <span className="aps-input-icon"><Mail size={17} /></span>
                  <input
                    id="login-email"
                    className="aps-input"
                    type="email"
                    autoComplete="username"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    dir="ltr"
                    placeholder={copy.emailPlaceholder}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="aps-field">
                <label className="aps-field-label" htmlFor="login-password">{copy.passwordLabel}</label>
                <div className="aps-input-wrap">
                  <span className="aps-input-icon"><LockKeyhole size={17} /></span>
                  <input
                    id="login-password"
                    className="aps-input"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    dir="ltr"
                    placeholder={copy.passwordPlaceholder}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                  <button
                    className="aps-password-toggle"
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={showPassword ? copy.hidePassword : copy.showPassword}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="aps-form-options">
                <label className="aps-remember">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                  />
                  {copy.rememberEmail}
                </label>
                <AsyncActionButton
                  className="aps-text-button"
                  type="button"
                  onClick={handleResetPassword}
                  disabled={loading || resetLoading}
                >
                  {resetLoading ? copy.resetSending : copy.forgotPassword}
                </AsyncActionButton>
              </div>

              <button className="aps-submit" type="submit" disabled={loading}>
                {loading ? (
                  <><span className="aps-spinner" /> <span>{copy.signingIn}</span></>
                ) : (
                  <><span>{copy.signIn}</span> <ArrowRight size={17} /></>
                )}
              </button>
            </AsyncActionForm>

            <div className="aps-security-note">
              <ShieldCheck size={15} />
              {copy.securityNote}
            </div>
          </div>
        </motion.section>
      </main>

      <footer className="aps-login-footer">
        <span>© {new Date().getFullYear()} A PERFUME STORY</span>
        <span>{copy.footerMiddle}</span>
        <span>{copy.footerRight}</span>
      </footer>
    </div>
  );
}

function AnimateNotice({ notice }) {
  if (!notice) return null;

  return (
    <motion.div
      className={`aps-notice ${notice.type === "success" ? "success" : ""}`}
      role={notice.type === "error" ? "alert" : "status"}
      aria-live={notice.type === "error" ? "assertive" : "polite"}
      initial={{ opacity: 0, y: -12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8 }}
    >
      <span className="aps-notice-icon">
        {notice.type === "success" ? <Check size={14} /> : <KeyRound size={14} />}
      </span>
      <span>{notice.message}</span>
    </motion.div>
  );
}
