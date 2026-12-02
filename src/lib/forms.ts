import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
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
