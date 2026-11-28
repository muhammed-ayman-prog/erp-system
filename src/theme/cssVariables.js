import { theme } from "./index";

const toKebab = (value) => value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export function applyThemeVariables(root = document.documentElement) {
  if (!root?.style) return;

  const { colors, brandPalette, spacing, radius, shadow, transition, typography, layout } = theme;
  const variables = {};

  Object.entries(brandPalette).forEach(([step, value]) => {
    variables[`--aps-brand-${step}`] = value;
  });

  Object.entries({
    primary: colors.primary,
    "primary-hover": colors.primaryHover,
    "primary-active": colors.primaryActive,
    "primary-soft": colors.primarySoft,
    "primary-muted": colors.primaryLight,
    "primary-border": colors.primaryBorder,
    "primary-ring": colors.primaryRing,
    brand: colors.brand,
    "brand-soft": colors.brandSoft,
    "brand-border": colors.brandBorder,
    "brand-accent": colors.brandAccent,
    "brand-highlight": colors.brandHighlight,
    bg: colors.background,
    surface: colors.card,
    "surface-raised": colors.surfaceRaised,
    "surface-soft": colors.surfaceSoft,
    "surface-muted": colors.secondary,
    text: colors.text,
    "text-primary": colors.textPrimary,
    "text-secondary": colors.textSecondary,
    "text-muted": colors.muted,
    muted: colors.muted,
    border: colors.border,
    "border-light": colors.borderLight,
    "card-border": colors.cardBorder,
    "border-strong": colors.borderStrong,
    divider: colors.divider,
    success: colors.success,
    "success-soft": colors.successSoft,
    "success-border": colors.successBorder,
    warning: colors.warning,
    "warning-soft": colors.warningSoft,
    "warning-border": colors.warningBorder,
    danger: colors.danger,
    "danger-soft": colors.dangerSoft,
    "danger-border": colors.dangerBorder,
    "success-text": colors.successText,
    "warning-text": colors.warningText,
    "danger-text": colors.dangerText,
    info: colors.info,
    "info-soft": colors.infoSoft,
    "info-border": colors.infoBorder,
    olive: colors.olive,
    "olive-soft": colors.oliveSoft,
    overlay: colors.overlay,
    white: colors.white,
    black: colors.black,
  }).forEach(([name, value]) => {
    variables[`--aps-${name}`] = value;
  });

  colors.chart.forEach((value, index) => {
    variables[`--aps-chart-${index + 1}`] = value;
  });

  Object.entries(shadow).forEach(([name, value]) => {
    variables[`--aps-shadow-${name}`] = value;
  });
  Object.entries(radius).forEach(([name, value]) => {
    variables[`--aps-radius-${toKebab(name)}`] = value;
  });
  const spacingSteps = { xs: 1, sm: 2, md: 3, lg: 4, xl: 5, xxl: 6, xxxl: 8, section: 10 };
  Object.entries(spacing).forEach(([name, value]) => {
    const step = spacingSteps[name];
    if (step) variables[`--aps-space-${step}`] = value;
  });

  variables["--aps-font"] = typography.fontFamily;
  variables["--aps-font-display"] = typography.displayFontFamily;
  variables["--aps-font-size-xs"] = typography.caption.fontSize;
  variables["--aps-font-size-sm"] = "13px";
  variables["--aps-font-size-md"] = typography.body.fontSize;
  variables["--aps-font-size-lg"] = "16px";
  variables["--aps-font-size-xl"] = "20px";
  variables["--aps-font-h1-size"] = typography.h1.fontSize;
  variables["--aps-font-h2-size"] = typography.h2.fontSize;
  variables["--aps-font-h3-size"] = typography.h3.fontSize;
  variables["--aps-font-body-size"] = typography.body.fontSize;
  variables["--aps-font-caption-size"] = typography.caption.fontSize;
  variables["--aps-font-h1-weight"] = String(typography.h1.fontWeight);
  variables["--aps-font-h2-weight"] = String(typography.h2.fontWeight);
  variables["--aps-font-h3-weight"] = String(typography.h3.fontWeight);
  variables["--aps-font-h4-size"] = typography.h4.fontSize;
  variables["--aps-font-h4-weight"] = String(typography.h4.fontWeight);
  variables["--aps-control-height-sm"] = `${theme.componentSizes.sm.height}px`;
  variables["--aps-control-height-md"] = `${theme.componentSizes.md.height}px`;
  variables["--aps-control-height-lg"] = `${theme.componentSizes.lg.height}px`;
  const durationOnly = (value) => String(value).trim().split(/\s+/, 1)[0];
  variables["--aps-motion-fast"] = durationOnly(transition.fast);
  variables["--aps-motion-normal"] = durationOnly(transition.normal);
  variables["--aps-motion-slow"] = durationOnly(transition.slow);
  variables["--aps-transition-fast"] = transition.fast;
  variables["--aps-transition-normal"] = transition.normal;
  variables["--aps-transition-slow"] = transition.slow;
  variables["--aps-ease"] = "cubic-bezier(.2, .8, .2, 1)";
  variables["--aps-sidebar-width"] = layout.sidebarWidth;
  variables["--aps-sidebar-collapsed-width"] = layout.sidebarCollapsedWidth;
  variables["--aps-topbar-height"] = layout.topbarHeight;
  variables["--aps-content-max-width"] = layout.contentMaxWidth;
  variables["--aps-page-gap"] = layout.pageGap;

  // Legacy CSS aliases: retained so older page styles use the same source tokens.
  Object.assign(variables, {
    "--bg": "var(--aps-bg)",
    "--card": "var(--aps-surface)",
    "--text-primary": "var(--aps-text)",
    "--text-secondary": "var(--aps-text-secondary)",
    "--text-muted": "var(--aps-text-muted)",
    "--border": "var(--aps-border)",
    "--primary": "var(--aps-primary)",
    "--primary-hover": "var(--aps-primary-hover)",
    "--success": "var(--aps-success)",
    "--warning": "var(--aps-warning)",
    "--danger": "var(--aps-danger)",
    "--radius": "var(--aps-radius-lg)",
    "--shadow-sm": "var(--aps-shadow-sm)",
    "--shadow-md": "var(--aps-shadow-md)",
    "--shadow-lg": "var(--aps-shadow-lg)",
    "--font": "var(--aps-font)",
    "--transition-fast": "var(--aps-motion-fast)",
    "--transition": "var(--aps-motion-normal)",
    "--transition-slow": "var(--aps-motion-slow)",
  });

  Object.entries(variables).forEach(([name, value]) => {
    root.style.setProperty(name, value);
  });
}
