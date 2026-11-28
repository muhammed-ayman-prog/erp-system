/**
 * A Perfume Story — brand-led color system.
 * Brand tones are sampled and tuned from the logo's deep amber-brown mark.
 * Keep all UI color decisions here; CSS consumes the generated --aps-* tokens.
 */
export const brandPalette = {
  50: "#FBF7F1",
  100: "#F4E8DA",
  200: "#E9D2BA",
  300: "#D9B38F",
  400: "#C88B5D",
  500: "#B66B3C",
  600: "#965026",
  700: "#7A3609",
  800: "#612B0C",
  900: "#481F0A",
  950: "#2E1608",
};

const semantic = {
  success: "#16804A",
  successSoft: "#ECFDF3",
  successBorder: "#ABEFC6",
  warning: "#A15C07",
  warningSoft: "#FFFAEB",
  warningBorder: "#F5D48C",
  danger: "#B42318",
  dangerSoft: "#FEF3F2",
  dangerBorder: "#FECDCA",
};

export const colors = {
  brand: brandPalette[700],
  brandAccent: brandPalette[500],
  brandHighlight: "#D3A66D",
  brandSoft: brandPalette[50],
  brandBorder: brandPalette[200],

  primary: brandPalette[700],
  primaryHover: brandPalette[800],
  primaryActive: brandPalette[900],
  primarySoft: brandPalette[50],
  primaryLight: brandPalette[100],
  primaryBorder: brandPalette[200],
  primaryRing: "rgba(122, 54, 9, 0.18)",

  // Neutral surfaces are intentionally restrained so the logo colors accent,
  // rather than overwhelm, daily operational screens.
  background: "#F7F5F1",
  card: "#FFFFFF",
  cardSoft: "#FCFAF6",
  surfaceSoft: "#FCFAF6",
  secondary: "#F2EEE8",
  surfaceRaised: "#FFFFFF",

  text: "#202833",
  textPrimary: "#202833",
  textSecondary: "#5F6976",
  muted: "#89929D",

  border: "#E9E4DA",
  borderStrong: "#D7D1C7",
  borderLight: "#F1EDE5",
  cardBorder: "#E9E4DA",
  divider: "#F1EDE5",

  ...semantic,

  info: brandPalette[600],
  infoSoft: brandPalette[50],
  infoBorder: brandPalette[200],

  // Compatibility aliases for older components. These deliberately resolve
  // to brand/neutral colors rather than introducing another hue family.
  purple: brandPalette[500],
  purpleSoft: brandPalette[50],
  purpleBorder: brandPalette[200],
  gray: "#5F6976",
  graySoft: "#F2EEE8",

  white: "#FFFFFF",
  black: "#171D25",
  hover: "#FCFAF6",
  active: brandPalette[50],
  tableHeader: "#FAF7F1",
  tableHover: "#FBF7F1",
  inputHover: "#FEFCF8",
  badgeBackground: "#F2EEE8",

  overlay: "rgba(23, 29, 37, 0.48)",
  shadow: "0 24px 70px rgba(32, 40, 51, 0.16)",

  // Legacy compatibility aliases now follow semantic success tones.
  olive: semantic.success,
  oliveSoft: semantic.successSoft,

  chart: [
    brandPalette[700],
    brandPalette[500],
    "#D3A66D",
    "#64748B",
    "#16804A",
    "#A15C07",
  ],

  successText: "#12643A",
  warningText: "#874A06",
  dangerText: "#912018",
};
