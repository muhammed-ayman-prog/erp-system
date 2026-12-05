import { formatInteger } from "./numberFormat";
export default function timeAgo(timestamp, language = "en") {
  if (!timestamp?.seconds) return "";

  const lang = language === "ar" ? "ar" : "en";
  const elapsedSeconds = Math.max(
    0,
    Math.floor((Date.now() - timestamp.seconds * 1000) / 1000)
  );

  const formatNumber = (value) => formatInteger(value, lang);

  if (elapsedSeconds < 60) {
    return lang === "ar" ? "الآن" : "Just now";
  }

  const minutes = Math.floor(elapsedSeconds / 60);
  if (minutes < 60) {
    if (lang === "ar") {
      const unit = minutes === 1 ? "دقيقة" : minutes === 2 ? "دقيقتين" : "دقائق";
      return `قبل ${formatNumber(minutes)} ${unit}`;
    }
    return `${formatNumber(minutes)} minute${minutes === 1 ? "" : "s"} ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    if (lang === "ar") {
      const unit = hours === 1 ? "ساعة" : hours === 2 ? "ساعتين" : "ساعات";
      return `قبل ${formatNumber(hours)} ${unit}`;
    }
    return `${formatNumber(hours)} hour${hours === 1 ? "" : "s"} ago`;
  }

  const days = Math.floor(hours / 24);
  if (lang === "ar") {
    const unit = days === 1 ? "يوم" : days === 2 ? "يومين" : "أيام";
    return `قبل ${formatNumber(days)} ${unit}`;
  }
  return `${formatNumber(days)} day${days === 1 ? "" : "s"} ago`;
}
