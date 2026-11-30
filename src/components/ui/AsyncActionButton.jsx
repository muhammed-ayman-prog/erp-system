import useAsyncActionLock from "../../hooks/useAsyncActionLock";
import { useTranslate } from "../../useTranslate";
import "./actionPending.css";

/** Native button with automatic single-flight protection for async actions. */
export default function AsyncActionButton({
  children,
  onClick,
  disabled = false,
  loading = false,
  pendingLabel,
  className = "",
  style,
  type = "button",
  ...props
}) {
  const { t } = useTranslate();
  const { pending, run } = useAsyncActionLock(onClick, {
    disabled: disabled || loading,
  });
  const busy = loading || pending;

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick ? run : undefined}
      className={`${className}${busy ? " aps-action-pending" : ""}`.trim()}
      style={{
        ...style,
        ...(busy
          ? { cursor: "progress", opacity: style?.opacity ?? 0.72 }
          : {}),
      }}
    >
      {pending && pendingLabel ? pendingLabel : children}
      {busy && (
        <span className="aps-action-pending-indicator" aria-hidden="true">
          <span className="aps-action-spinner" />
          {!pendingLabel && <span className="aps-action-sr-only">{pendingLabel || t("common.loading")}</span>}
        </span>
      )}
    </button>
  );
}
