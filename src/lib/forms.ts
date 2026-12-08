import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { daysInRange, MAX_REPORT_DAYS } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { ApiError, errorMessage } from "./api";

/**
 * Shows an API error on the form: field errors go next to their fields
 * (VALIDATION_ERROR details, DUPLICATE field), anything else becomes a toast.
 */
export function showApiError<T extends FieldValues>(e: unknown, setError?: UseFormSetError<T>): void {
  if (setError && e instanceof ApiError) {
    if (e.code === "VALIDATION_ERROR" && Array.isArray(e.details)) {
      const fields = (e.details as { path: string; message: string }[]).filter((d) => d.path);
      fields.forEach((d) => setError(d.path as Path<T>, { message: d.message }));
      if (fields.length) return;
    }
    const field = (e.details as { field?: string } | undefined)?.field;
    if (e.code === "DUPLICATE" && field) {
      setError(field as Path<T>, { message: e.message });
      return;
    }
  }
  toast.error(errorMessage(e));
}

/** Field errors in an API error (VALIDATION_ERROR details, DUPLICATE field), for forms whose paths need mapping. */
export function apiFieldErrors(e: unknown): { path: string; message: string }[] {
  if (!(e instanceof ApiError)) return [];
  if (e.code === "VALIDATION_ERROR" && Array.isArray(e.details)) {
    return (e.details as { path: string; message: string }[]).filter((d) => d.path);
  }
  const field = (e.details as { field?: string } | undefined)?.field;
  return e.code === "DUPLICATE" && field ? [{ path: field, message: e.message }] : [];
}

/** Temporary password for staff accounts: 10 characters, no look-alike letters. */
export function generatePassword(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export const formatDate = (iso: string, timeZone = "Asia/Yangon") =>
  new Intl.DateTimeFormat("en-GB", { timeZone, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));

export const formatDateTime = (iso: string, timeZone = "Asia/Yangon") =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));

/** MMK amounts have no decimals in practice; "25000" → "25,000 Ks". */
export const formatKs = (amount: string) => `${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })} Ks`;

/** A local calendar day as an ISO instant: the start of `day`, or the start of the next day (for an exclusive `to`). */
export const dayStart = (day: string, next = false) => {
  const d = new Date(`${day}T00:00:00`);
  if (next) d.setDate(d.getDate() + 1);
  return d.toISOString();
};

/** A local calendar day as YYYY-MM-DD, optionally shifted by whole days. */
export const localDay = (date = new Date(), addDays = 0) => {
  const d = new Date(date);
  d.setDate(d.getDate() + addDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** First day of the current local month, YYYY-MM-DD. */
export const monthStart = () => `${localDay().slice(0, 8)}01`;

/** Why a report date range (inclusive YYYY-MM-DD days) would be refused, or null when it's fine. */
export const rangeError = (from: string, to: string) =>
  from > to ? "“From” must be on or before “To”." : daysInRange(from, to) > MAX_REPORT_DAYS ? `Choose at most ${MAX_REPORT_DAYS} days.` : null;
