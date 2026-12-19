import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

export function validate(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const field = (key: string) => {
    const v = (value as Record<string, unknown>)[key];
    return typeof v === "string" ? v.trim() : "";
  };
  const name = field("name"),
    email = field("email"),
    goals = field("goals"),
    budget = field("budget"),
    date = field("date");
  if (
    !name ||
    name.length > 100 ||
    email.length > 254 ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
    goals.length < 10 ||
    goals.length > 3000 ||
    field("consent") !== "on"
  )
    return null;
  if (
    date &&
    (!/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date)
  )
    return null;
  if (
    ![
      "",
      "To be agreed",
      "Under $5,000",
      "$5,000–$15,000",
      "Over $15,000",
    ].includes(budget)
  )
    return null;
  return { name, email, goals, budget, date, consent: true };
}
export async function record(
  dir: string,
  data: NonNullable<ReturnType<typeof validate>>,
) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const id = randomUUID();
  await writeFile(
    join(dir, id + ".json"),
    JSON.stringify({ ...data, id, received: new Date().toISOString() }),
    { flag: "wx", mode: 0o600 },
  );
  return id;
}
