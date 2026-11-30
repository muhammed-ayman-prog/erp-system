import { Suspense, useEffect, useRef, useState } from "react";
import "./deferredChart.css";

/**
 * Mounts a lazily imported chart shortly before it enters the viewport.
 * The fixed-height wrapper keeps the surrounding layout stable while the
 * chart library is being downloaded and initialized.
 */
export default function DeferredChart({
  component: ChartComponent,
  className = "aps-deferred-chart",
  rootMargin = "240px 0px",
  fallbackLabel = "Loading chart…",
  style,
  ...chartProps
}) {
  const containerRef = useRef(null);
  const [isReady, setIsReady] = useState(false);
  const supportsIntersectionObserver = typeof IntersectionObserver !== "undefined";
  const shouldRenderChart = isReady || !supportsIntersectionObserver;

  useEffect(() => {
    if (isReady || !supportsIntersectionObserver) return undefined;

    const node = containerRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setIsReady(true);
        observer.disconnect();
      }
    }, { rootMargin });

    observer.observe(node);
    return () => observer.disconnect();
  }, [isReady, rootMargin, supportsIntersectionObserver]);

  return (
    <div ref={containerRef} className={className} style={style}>
      {shouldRenderChart ? (
        <Suspense fallback={<div className="aps-deferred-chart-placeholder" role="status">{fallbackLabel}</div>}>
          <ChartComponent {...chartProps} />
        </Suspense>
      ) : (
        <div className="aps-deferred-chart-placeholder" aria-hidden="true" />
      )}
    </div>
  );
}
