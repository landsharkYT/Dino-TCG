"use client";
import { useId, type ReactNode } from "react";
export function DeferredControl({ children, className = "" }: { children: ReactNode; className?: string }) {
  const descriptionId = useId();
  return <><button type="button" aria-disabled="true" aria-label={typeof children === "string" ? children : undefined} aria-describedby={descriptionId} data-tip="Coming soon" className={`${className} cursor-not-allowed opacity-50`}>{children}</button><span id={descriptionId} className="sr-only">Coming soon</span></>;
}
