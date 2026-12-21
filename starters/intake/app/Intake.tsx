"use client";
import "./form.css";
import { useEffect, useRef, useState } from "react";
import { PageLinks } from "./Information";
import type brief from "./brief.json";
export default function Intake({
  config,
  preview = false,
  onPage,
}: {
  config: typeof brief;
  preview?: boolean;
  onPage?: (index: number) => void;
}) {
  const [status, set] = useState<"idle" | "sending" | "done" | "error">("idle");
  const alert = useRef<HTMLParagraphElement>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (status === "error") alert.current?.focus();
    if (status === "done") confirmation.current?.focus();
  }, [status]);
  const fields = (
    <>
      <label>
        Your name
        <input
          autoComplete="name"
          name="name"
          required
          maxLength={100}
          pattern=".*\S.*"
        />
      </label>
      <label>
        Email address
        <input
          type="email"
          name="email"
          autoComplete="email"
          required
          maxLength={254}
          pattern=".+@.+\..+"
          title="Enter an email address with a domain such as name@example.org"
        />
      </label>
      <label>
        Project goals
        <textarea
          name="goals"
          required
          minLength={10}
          maxLength={3000}
          rows={4}
          aria-describedby="goal-hint"
        />
      </label>
      <small id="goal-hint">
        At least 10 characters. Leave out passwords and confidential
        information.
      </small>
    </>
  );
  const sections: Record<string, React.ReactNode> = {
    Goals: fields,
    Approach: (config.budget || config.timeline) && (
      <div className="intake-options">
        {config.budget && (
          <label>
            Budget (USD)
            <select name="budget">
              <option>To be agreed</option>
              <option>Under $5,000</option>
              <option>$5,000–$15,000</option>
              <option>Over $15,000</option>
            </select>
          </label>
        )}
        {config.timeline && (
          <label>
            Ideal launch date
            <input name="date" type="date" />
          </label>
        )}
      </div>
    ),
    Contact: (
      <label className="intake-consent">
        <input name="consent" type="checkbox" required />I agree to be contacted
        about this request.
      </label>
    ),
  };
  return (
    <div className="intake" data-theme={config.theme}>
      <div className="intake-brand">{config.brand}</div>
      <div className="intake-intro">
        <h1>{config.title}</h1>
        <p>{config.intro}</p>
      </div>
      {status === "done" ? (
        <div role="status">
          <h2 ref={confirmation} tabIndex={-1}>
            {preview ? "Preview complete" : "Request received"}
          </h2>
          <p>
            {preview
              ? "This preview did not send or store your details."
              : "Thank you. We’ll follow up by email."}
          </p>
          <button onClick={() => set("idle")}>Start another request</button>
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (status === "sending") return;
            const data = Object.fromEntries(new FormData(e.currentTarget));
            if (preview) {
              set("done");
              return;
            }
            set("sending");
            try {
              const res = await fetch("/api/intake", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
              });
              if (!res.ok) throw Error();
              set("done");
            } catch {
              set("error");
            }
          }}
        >
          {config.sections.map((k) => (
            <div key={k}>{sections[k]}</div>
          ))}
          {status === "error" && (
            <p ref={alert} tabIndex={-1} role="alert">
              Submission failed. Check your details and try again. Your entries
              are still here.
            </p>
          )}
          <button type="submit" disabled={status === "sending"}>
            {status === "sending"
              ? "Sending…"
              : preview
                ? "Test form"
                : "Send request"}
          </button>
        </form>
      )}
      <PageLinks config={config} onPage={onPage} />
    </div>
  );
}
