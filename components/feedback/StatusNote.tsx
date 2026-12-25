"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { signInHref, type Failure } from "@/lib/feedback";
import "@/styles/feedback.css";

/**
 * One status line for any request (roadmap #35): busy, done or failed.
 * Busy and done are polite announcements; a failure is an alert that names its
 * recovery action as a real control (Retry or Sign in), so it works from the
 * keyboard. Pass `focusOnError` when the failure should take focus, e.g. after
 * a form submit, so screen-reader users land on it.
 */
export type Status =
  | { state: "idle" }
  | { state: "busy"; text: string }
  | { state: "done"; text: string }
  | { state: "error"; failure: Failure };

export const IDLE: Status = { state: "idle" };

export function StatusNote({
  status,
  onRetry,
  focusOnError = false,
  className = "",
}: {
  status: Status;
  onRetry?: () => void;
  focusOnError?: boolean;
  className?: string;
}) {
  const path = usePathname() ?? "/";
  const alert = useRef<HTMLDivElement>(null);
  const failed = status.state === "error";
  useEffect(() => {
    if (failed && focusOnError) alert.current?.focus();
  }, [failed, focusOnError, status]);

  if (status.state === "error") {
    const { failure } = status;
    return (
      <div
        ref={alert}
        role="alert"
        tabIndex={-1}
        className={`fb-note fb-note--error ${className}`}
        data-kind={failure.kind}
      >
        <span>{failure.message}</span>
        {failure.recovery === "sign-in" ? (
          <Link className="fb-note__action" href={signInHref(path)}>
            Sign in
          </Link>
        ) : (
          onRetry &&
          failure.recovery === "retry" && (
            <button type="button" className="fb-note__action" onClick={onRetry}>
              Retry
            </button>
          )
        )}
      </div>
    );
  }
  return (
    <span
      role="status"
      aria-busy={status.state === "busy"}
      className={`fb-note fb-note--${status.state} ${className}`}
    >
      {status.state === "idle" ? "" : status.text}
    </span>
  );
}
