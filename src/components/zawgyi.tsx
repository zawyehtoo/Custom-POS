"use client";

import { isZawgyi, zawgyiToUnicode } from "@zawyehtoo/shared";
import { Button } from "@/components/ui/button";

/** Warns when Burmese text was typed in Zawgyi and converts it to Unicode in one click (PRD §6). */
export function ZawgyiHint({ value, onConvert }: { value: string | null | undefined; onConvert: (unicode: string) => void }) {
  if (!value || !isZawgyi(value)) return null;
  return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-amber-700 dark:text-amber-400">
      This looks like Zawgyi text.
      <Button type="button" variant="outline" size="sm" className="h-6 px-2 text-xs" onClick={() => onConvert(zawgyiToUnicode(value))}>
        Convert to Unicode
      </Button>
    </p>
  );
}
