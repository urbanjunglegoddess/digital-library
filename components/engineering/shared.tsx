import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, Copy, Check } from "lucide-react";
import type { Project, Analysis, Deployment } from "@/lib/engineering/metrics";

export type Context = {
  project: Project;
  restore: (project: Project, copy: boolean) => void;
  update: (patch: Partial<Project>) => void;
  a: Analysis;
  inspect: (event: Deployment) => void;
  add: () => void;
  upload: () => void;
};

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="en-stack">
        <div className="en-row">
          <h2>{title}</h2>
          <button aria-label="Close" className="en-icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function download(name: string, body: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(
    new Blob([body], {
      type: name.endsWith(".json")
        ? "application/json"
        : name.endsWith(".csv")
          ? "text/csv"
          : "text/markdown",
    }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function CopyButton({ value }: { value: string }) {
  const [state, set] = useState("Copy");
  return (
    <button
      className="en-btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Select and copy manually");
        }
        setTimeout(() => set("Copy"), 2500);
      }}
    >
      {state === "Copied" ? <Check /> : <Copy />}
      {state}
    </button>
  );
}
