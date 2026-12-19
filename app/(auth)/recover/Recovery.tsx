"use client";
import Link from "next/link";
import { useActionState } from "react";
import { requestRecovery, updatePassword } from "../actions";
export function Recovery({
  change,
  expired,
}: {
  change: boolean;
  expired: boolean;
}) {
  const [state, action, pending] = useActionState(
    change ? updatePassword : requestRecovery,
    {},
  );
  return (
    <div className="auth">
      <section className="auth__card">
        <h1 className="auth__title">
          {change ? "Choose a password" : "Recover your account"}
        </h1>
        {expired && (
          <p role="alert">
            This link is invalid or expired. Request a new email.
          </p>
        )}
        {state.error && <p role="alert">{state.error}</p>}
        {state.notice ? (
          <p role="status">{state.notice}</p>
        ) : (
          <form className="auth__form" action={action}>
            {change ? (
              ["password", "confirm"].map((field) => (
                <label className="auth__field" key={field}>
                  {field === "password" ? "New password" : "Confirm password"}
                  <input
                    className="auth__input"
                    required
                    type="password"
                    autoComplete="new-password"
                    name={field}
                    minLength={8}
                  />
                </label>
              ))
            ) : (
              <label className="auth__field">
                Email
                <input
                  className="auth__input"
                  type="email"
                  autoComplete="email"
                  name="email"
                  required
                />
              </label>
            )}
            <button className="auth__submit" disabled={pending}>
              {change ? "Change password" : "Send recovery link"}
            </button>
          </form>
        )}
        <p className="auth__alt">
          <Link href="/login">Sign in</Link> ·{" "}
          <Link href={change && state.notice ? "/account" : "/recover"}>
            {change && state.notice ? "Account" : "Start over"}
          </Link>
        </p>
      </section>
    </div>
  );
}
