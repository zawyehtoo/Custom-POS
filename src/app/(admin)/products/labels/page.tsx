"use client";

import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import JsBarcode from "jsbarcode";
import { Printer } from "lucide-react";
import type { ProductDto } from "@zawyehtoo/shared";
import { EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatKs } from "@/lib/forms";

const PER_SHEET = 24; // A4, 3 × 8 labels of 70 × 37 mm

interface Label {
  key: string;
  name: string;
  variant: string | null;
  price: string;
  /** The chosen barcode, or the SKU (scanners read it and the POS looks SKUs up too). */
  code: string;
}

export default function LabelsPage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const ids = (use(searchParams).ids ?? "").split(",").filter(Boolean);
  const products = useQueries({
    queries: ids.map((id) => ({ queryKey: ["products", id], queryFn: () => api<ProductDto>(`/products/${id}`) })),
  });
  const [copies, setCopies] = useState<Record<string, number>>({});
  const [chosen, setChosen] = useState<Record<string, string>>({});

  if (ids.length === 0) {
    return (
      <EmptyState title="No products chosen">
        <p>
          Select products on the <Link className="underline" href="/products">Products</Link> page, then choose Print labels.
        </p>
      </EmptyState>
    );
  }
  if (products.some((q) => q.isPending)) return <LoadingRows rows={6} />;
  const failed = products.find((q) => q.isError);
  if (failed) return <ErrorState error={failed.error} />;

  const variants = products.flatMap((q) =>
    q.data!.variants
      .filter((v) => v.status === "ACTIVE")
      .map((v) => {
        // Any of the variant's barcodes scans to it; the first is the default.
        const options = [...v.barcodes.map((b) => ({ code: b.code, label: b.isInternal ? `${b.code} (generated)` : b.code })), { code: v.sku, label: `${v.sku} (SKU)` }];
        const code = chosen[v.id] ?? options[0].code;
        return { key: v.id, name: q.data!.name, variant: v.name, price: v.price, code, options };
      }),
  );
  const labels: Label[] = variants.flatMap((v) => Array.from({ length: copies[v.key] ?? 1 }, () => v));
  const sheets = Array.from({ length: Math.ceil(labels.length / PER_SHEET) }, (_, i) => labels.slice(i * PER_SHEET, (i + 1) * PER_SHEET));

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Print labels"
          description="For A4 sheets of 24 labels (3 × 8, 70 × 37 mm). In the print dialog, set margins to None and scale to 100%."
          actions={
            <Button onClick={() => window.print()} disabled={labels.length === 0}>
              <Printer /> Print {labels.length} label{labels.length === 1 ? "" : "s"}
            </Button>
          }
        />
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Codes and copies</CardTitle>
            <CardDescription>Any of an item’s barcodes scans to it. Items without a barcode get their SKU printed as one.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Barcode on label</TableHead>
                  <TableHead className="w-28">Copies</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {variants.map((v) => (
                  <TableRow key={v.key}>
                    <TableCell>
                      {v.name}
                      {v.variant && <span className="text-muted-foreground"> · {v.variant}</span>}
                    </TableCell>
                    <TableCell>
                      {v.options.length === 1 ? (
                        <span className="font-mono text-xs">{v.options[0].label}</span>
                      ) : (
                        <Select value={v.code} onValueChange={(code) => setChosen((c) => ({ ...c, [v.key]: code }))}>
                          <SelectTrigger size="sm" className="font-mono text-xs" aria-label={`Barcode for ${v.name} ${v.variant ?? ""}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {v.options.map((o) => (
                              <SelectItem key={o.code} value={o.code} className="font-mono text-xs">
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        max={500}
                        aria-label={`Copies of ${v.name} ${v.variant ?? ""}`}
                        value={copies[v.key] ?? 1}
                        onChange={(e) => setCopies((c) => ({ ...c, [v.key]: Math.max(0, Math.min(500, Number(e.target.value) || 0)) }))}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <h2 className="mb-2 text-sm font-medium">Preview</h2>
      </div>

      {/* Sheets: shown scaled on screen, printed at real size. */}
      <style>{`@media print { @page { size: A4; margin: 0; } }`}</style>
      <div className="grid gap-6 overflow-x-auto print:block print:gap-0">
        {sheets.map((sheet, i) => (
          <div
            key={i}
            className="grid h-[297mm] w-[210mm] shrink-0 grid-cols-[repeat(3,70mm)] grid-rows-[repeat(8,37.125mm)] bg-white text-black shadow print:shadow-none print:break-after-page"
          >
            {sheet.map((l, j) => (
              <LabelCell key={`${l.key}-${j}`} label={l} />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

function LabelCell({ label }: { label: Label }) {
  return (
    <div className="flex flex-col items-center justify-center overflow-hidden px-[3mm] py-[2mm] text-center outline outline-dashed outline-gray-200 print:outline-none">
      <p className="line-clamp-1 w-full text-[9pt] leading-tight font-medium">{label.name}</p>
      {label.variant && <p className="line-clamp-1 w-full text-[8pt] leading-tight">{label.variant}</p>}
      <p className="text-[11pt] leading-tight font-semibold">{formatKs(label.price)}</p>
      <BarcodeSvg code={label.code} />
    </div>
  );
}

function BarcodeSvg({ code }: { code: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const options = { height: 36, width: 1.4, fontSize: 11, margin: 0, textMargin: 1, background: "transparent" };
    try {
      // EAN-13 when the code is a valid one (JsBarcode checks the check digit); Code 128 otherwise.
      JsBarcode(ref.current, code, { ...options, format: /^\d{13}$/.test(code) ? "EAN13" : "CODE128" });
    } catch {
      JsBarcode(ref.current, code, { ...options, format: "CODE128" });
    }
  }, [code]);
  return <svg ref={ref} className="mt-[1mm] max-w-full" aria-label={`Barcode ${code}`} />;
}
