/**
 * Browser persistence for the engineering workbench (roadmap #28).
 *
 * The rules:
 *  - A read never throws. Unreadable or invalid data is copied aside to a
 *    recovery key before anything else happens, so it can be exported later
 *    and is never silently overwritten.
 *  - A write is all-or-nothing. `setItem` either stores the whole JSON string
 *    or throws (quota, privacy mode), in which case the previous value is still
 *    there and the caller keeps the change in memory with a warning.
 *  - A write is refused if another tab changed the stored value since it was
 *    read, so two tabs cannot overwrite each other's work.
 */
import { storeSchema } from "./storage";
import type { z } from "zod";

export type Store = z.infer<typeof storeSchema>;
export type KV = Pick<Storage, "getItem" | "setItem">;

export const STORE_KEY = "dal.engineering.v1";
export const RECOVERY_KEY = `${STORE_KEY}.recovery`;

export interface Loaded {
  store: Store | null;
  /** The raw value this tab last saw; pass it back to saveStore. */
  raw: string | null;
  warning: string;
}

export function loadStore(storage: KV, key = STORE_KEY): Loaded {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return { store: null, raw: null, warning: "Could not read browser storage. Changes stay in memory: export your work before leaving." };
  }
  if (raw === null) return { store: null, raw: null, warning: "" };
  try {
    return { store: storeSchema.parse(JSON.parse(raw)), raw, warning: "" };
  } catch {
    // Keep the unreadable copy, then start fresh so new work can be saved.
    try {
      storage.setItem(`${key}.recovery`, raw);
    } catch {
      // raw: null makes every later save see a mismatch and refuse to overwrite.
      return {
        store: null,
        raw: null,
        warning: "Saved data could not be read and there is no room to set it aside. It has been left untouched; changes stay in memory.",
      };
    }
    return {
      store: null,
      raw,
      warning: "Saved data could not be read. A copy was kept for recovery and the example project was loaded.",
    };
  }
}

export interface Saved {
  ok: boolean;
  raw: string | null;
  warning: string;
}

export function saveStore(storage: KV, next: unknown, seen: string | null, key = STORE_KEY): Saved {
  try {
    if (storage.getItem(key) !== seen)
      return {
        ok: false,
        raw: seen,
        warning: "Browser data changed in another tab. Download your work before reloading. The stored data has been preserved.",
      };
    const raw = JSON.stringify(next);
    storage.setItem(key, raw);
    return { ok: true, raw, warning: "" };
  } catch {
    return { ok: false, raw: seen, warning: "Changes are only in memory. Storage unavailable or full. Export before leaving." };
  }
}
