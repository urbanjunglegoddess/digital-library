import Papa from "papaparse";
import type { Deployment } from "./metrics";

export const columns = [
  "id",
  "deployed_at",
  "service",
  "change",
  "lead_minutes",
  "recovery_minutes",
];
export const template =
  columns.join(",") +
  "\nabc1234,2026-06-30T16:30:00Z,web,Add receipt page,92,\ndef5678,2026-06-30T18:15:00Z,api,Fix retry logic,35,12";
export function csv(events: Deployment[]) {
  return Papa.unparse(
    {
      fields: columns,
      data: events.map((e) => [
        e.id,
        e.time,
        e.service,
        e.change,
        e.lead,
        e.recovery,
      ]),
    },
    { escapeFormulae: true },
  );
}

function minutes(s: string) {
  if (!/^\d+(\.\d+)?$/.test(s) || Number(s) > 5256000)
    throw Error("Use minutes between 0 and 5,256,000.");
  return Number(s);
}
export function parseEvent(row: string[]): Deployment {
  const [id, time, service, change, lead, recovery] = row.map((v) => v.trim());
  if (row.length !== 6 || !id || !service || !change)
    throw Error("Provide all six columns. Only recovery may be empty.");
  if (id.length > 80 || service.length > 80 || change.length > 240)
    throw Error("Limit IDs and services to 80 characters and changes to 240.");
  const date = new Date(time);
  if (
    !/^\d{4}-\d{2}-\d{2}T\d\d:\d\d(:\d\d(\.\d{1,3})?)?Z$/.test(time) ||
    !Number.isFinite(+date) ||
    date.toISOString().slice(0, 16) !== time.slice(0, 16) ||
    date.getUTCFullYear() < 1970
  )
    throw Error("Use a valid UTC timestamp like 2026-06-30T18:15:00Z.");
  return {
    id,
    time: date.toISOString(),
    service,
    change,
    lead: minutes(lead),
    recovery: recovery ? minutes(recovery) : null,
  };
}
export function parseCSV(text: string, existing: Deployment[]) {
  if (text.length > 2_000_000) throw Error("CSV exceeds 2 MB.");
  const result = Papa.parse<string[]>(text, {
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  if (result.errors.length) throw Error(result.errors[0].message);
  if (
    result.data
      .shift()
      ?.map((s) => s.trim())
      .join(",") !== columns.join(",")
  )
    throw Error("Use the column names and order from the template.");
  if (!result.data.length) throw Error("Add at least one deployment.");
  const ids = new Set(existing.map((e) => e.id));
  return result.data.map((row, i) => {
    try {
      const event = parseEvent(row);
      if (ids.has(event.id))
        throw Error("Duplicate deployment ID: " + event.id);
      ids.add(event.id);
      return event;
    } catch (error) {
      throw Error("Record " + (i + 1) + " — " + (error as Error).message);
    }
  });
}
