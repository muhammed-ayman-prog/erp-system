import { Children, cloneElement, isValidElement } from "react";
import useAsyncActionLock from "../../hooks/useAsyncActionLock";
import "./actionPending.css";

function renderSubmitControls(children, pending) {
  return Children.map(children, (child) => {
    if (!isValidElement(child)) return child;

    const hasChildren = child.props?.children !== undefined;
    const nestedChildren = hasChildren
      ? renderSubmitControls(child.props.children, pending)
      : undefined;

    const isNativeSubmitButton =
      child.type === "button" && (child.props.type || "submit") === "submit";
    const isSubmitInput =
      child.type === "input" && ["submit", "image"].includes(child.props.type);

    if (pending && (isNativeSubmitButton || isSubmitInput)) {
      if (isSubmitInput) {
        return cloneElement(child, {
          disabled: true,
          "aria-busy": true,
          className: `${child.props.className || ""} aps-action-pending`.trim(),
        });
      }

      return cloneElement(
        child,
        {
          disabled: true,
          "aria-busy": true,
          className: `${child.props.className || ""} aps-action-pending`.trim(),
        },
        <>
          {nestedChildren}
          <span className="aps-action-pending-indicator" aria-hidden="true">
            <span className="aps-action-spinner" />
          </span>
        </>
      );
    }

    return hasChildren ? cloneElement(child, undefined, nestedChildren) : child;
  });
}

/** Form wrapper that blocks repeated submit events, including Enter-key submits. */
export default function AsyncActionForm({
  children,
  onSubmit,
  disabled = false,
  ...props
}) {
  const { pending, run } = useAsyncActionLock(onSubmit, { disabled });

  const handleSubmit = (event) => {
    event.preventDefault();
    return run(event);
  };

  return (
    <form
      {...props}
      onSubmit={handleSubmit}
      aria-busy={pending || props["aria-busy"] || undefined}
    >
      {renderSubmitControls(children, pending)}
    </form>
  );
}
