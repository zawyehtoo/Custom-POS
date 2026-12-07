"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Content printed on its own: rendered as a direct child of <body> and hidden on screen. printNow()
 * hides everything else for that print (see globals.css) and sets the page size.
 */
export function PrintArea({ children, page = "80mm auto" }: { children: React.ReactNode; page?: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div id="print-area" className="hidden bg-white text-black print:block">
      <style>{`@media print { @page { size: ${page}; margin: 0; } }`}</style>
      {children}
    </div>,
    document.body,
  );
}

export function printNow() {
  document.body.classList.add("printing");
  const done = () => {
    document.body.classList.remove("printing");
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  window.print();
}
