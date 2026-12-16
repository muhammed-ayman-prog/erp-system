const INTERACTIVE_TARGETS = 'button, a, input, select, textarea, [contenteditable="true"]';

export function shouldActivateClosingHistoryRow(event) {
  if (!event || (event.type !== "click" && event.type !== "keydown")) return false;

  const isNestedInteractive =
    event.target !== event.currentTarget &&
    Boolean(event.target?.closest?.(INTERACTIVE_TARGETS));

  if (isNestedInteractive) return false;
  if (event.type === "keydown") return event.key === "Enter" || event.key === " ";
  return true;
}
