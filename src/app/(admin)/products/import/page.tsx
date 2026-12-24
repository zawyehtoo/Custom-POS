"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, FileUp, Loader2 } from "lucide-react";
import { MAX_IMPORT_BYTES, type ImportCommitResult, type ImportValidateResult } from "@zawyehtoo/shared";
import { toast } from "sonner";
import { ConfirmButton, ErrorState, Field, PageHeader, Paged } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatKs } from "@/lib/forms";
import { useStores } from "@/lib/queries";

const NO_STORE = "none";

export default function ImportPage() {
  const queryClient = useQueryClient();
  const { canIn } = useAuth();
  const stores = useStores();
  const [file, setFile] = useState<File | null>(null);
  const [storeId, setStoreId] = useState(NO_STORE);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<ImportValidateResult | null>(null);
  const [done, setDone] = useState<ImportCommitResult | null>(null);
  const [error, setError] = useState<unknown>(null);
  // Opening stock goes to a store where the user can adjust stock.
  const stockStores = (stores.data ?? []).filter((s) => s.status === "ACTIVE" && canIn("inventory.adjust", s.id));

  const send = <T,>(mode: "validate" | "commit") => {
    const body = new FormData();
    body.append("file", file!);
    return api<T>("/products/import", { method: "POST", body, query: { mode, storeId: storeId === NO_STORE ? undefined : storeId } });
  };

  const check = async () => {
    setChecking(true);
    setError(null);
    setResult(null);
    try {
      setResult(await send<ImportValidateResult>("validate"));
    } catch (e) {
      setError(e);
    } finally {
      setChecking(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      const csv = await api<string>("/products/import/template");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      Object.assign(document.createElement("a"), { href: url, download: "product-import-template.csv" }).click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (done) {
    return (
      <>
        <PageHeader title="Import products" />
        <Card className="max-w-xl">
          <CardContent className="grid gap-4">
            <p className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="size-5 text-green-600" /> Import finished
            </p>
            <ul className="text-muted-foreground grid gap-1 text-sm">
              <li>{done.productsCreated} products and {done.variantsCreated} variants added</li>
              {done.categoriesCreated + done.brandsCreated > 0 && (
                <li>
                  {done.categoriesCreated} new categories, {done.brandsCreated} new brands
                </li>
              )}
              {done.openingStockLines > 0 && <li>Opening stock recorded for {done.openingStockLines} variants</li>}
            </ul>
            <div className="flex gap-2">
              <Button asChild>
                <Link href="/products">View products</Link>
              </Button>
              <Button variant="outline" onClick={() => (setDone(null), setResult(null), setFile(null))}>
                Import another file
              </Button>
            </div>
          </CardContent>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Import products" description="Add many products at once from a spreadsheet saved as CSV (UTF-8)." />
      <div className="grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-6">
        <Card>
          <CardHeader>
            <CardTitle>1. Prepare the file</CardTitle>
            <CardDescription>
              One row per variant. Rows with the same product name become one product with several variants. Required: product_name and
              price. Blank SKUs are generated. New categories and brands are created. Up to 5,000 rows.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={downloadTemplate}>
              <Download /> Download template
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Check it</CardTitle>
            <CardDescription>Nothing is saved yet. Every row is checked and problems are listed.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="CSV file" hint={file ? `${file.name} · ${Math.ceil(file.size / 1024)} KB` : "Up to 5 MB"}>
              <Button variant="outline" asChild className="justify-start">
                <label className="cursor-pointer">
                  <FileUp /> {file ? "Choose another file" : "Choose file"}
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      e.target.value = "";
                      if (f && f.size > MAX_IMPORT_BYTES) return toast.error("The file is larger than 5 MB");
                      setFile(f);
                      setResult(null);
                    }}
                  />
                </label>
              </Button>
            </Field>
            <Field label="Opening stock goes to" hint="Only needed when the opening_qty column is filled in">
              <Select value={storeId} onValueChange={(v) => (setStoreId(v), setResult(null))}>
                <SelectTrigger aria-label="Store for opening stock" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_STORE}>No opening stock</SelectItem>
                  {stockStores.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Button onClick={check} disabled={!file || checking}>
                {checking && <Loader2 className="animate-spin" />}
                Check file
              </Button>
            </div>
            {error != null && (
              <div className="sm:col-span-2">
                <ErrorState error={error} />
              </div>
            )}
          </CardContent>
        </Card>

        {result && (
          <Card>
            <CardHeader>
              <CardTitle>3. Import</CardTitle>
              <CardDescription>
                {result.rows} rows · {result.products} products ·{" "}
                {result.errors.length ? (
                  <span className="text-destructive">
                    {result.errors.length} problem{result.errors.length === 1 ? "" : "s"} to fix in the file, then check it again
                  </span>
                ) : (
                  "no problems found"
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6">
              {result.errors.length > 0 ? (
                <Paged rows={result.errors}>
                  {(rows) => (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-20">Row</TableHead>
                          <TableHead className="w-36">Column</TableHead>
                          <TableHead>Problem</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((e, i) => (
                          <TableRow key={i}>
                            <TableCell className="tabular-nums">{e.row || "—"}</TableCell>
                            <TableCell className="font-mono text-xs">{e.column || "—"}</TableCell>
                            <TableCell>{e.message}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </Paged>
              ) : (
                <>
                  <div>
                    <p className="mb-2 text-sm font-medium">Preview{result.products > result.preview.length && ` (first ${result.preview.length})`}</p>
                    <Paged rows={result.preview.flatMap((p) => p.variants.map((v, i) => ({ p, v, i })))}>
                      {(rows) => (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Product</TableHead>
                              <TableHead>Variant</TableHead>
                              <TableHead className="hidden md:table-cell">SKU / barcode</TableHead>
                              <TableHead className="text-right">Price</TableHead>
                              <TableHead className="hidden text-right sm:table-cell">Opening qty</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {rows.map(({ p, v, i }, n) => (
                              <TableRow key={`${p.name}-${i}`}>
                                <TableCell>
                                  {(i === 0 || n === 0) && (
                                    <>
                                      <span className="font-medium">{p.name}</span>
                                      {(p.category || p.brand) && (
                                        <span className="text-muted-foreground block text-xs">{[p.category, p.brand].filter(Boolean).join(" · ")}</span>
                                      )}
                                    </>
                                  )}
                                </TableCell>
                                <TableCell>{v.name ?? "—"}</TableCell>
                                <TableCell className="hidden font-mono text-xs md:table-cell">
                                  {[v.sku ?? "auto", v.barcode].filter(Boolean).join(" / ")}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">{formatKs(v.price)}</TableCell>
                                <TableCell className="hidden text-right tabular-nums sm:table-cell">{v.openingQty ?? "—"}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </Paged>
                  </div>
                  <div>
                    <ConfirmButton
                      title={`Import ${result.products} products?`}
                      description="Everything in the file is added at once. If anything fails, nothing is added."
                      confirmLabel="Import"
                      onConfirm={async () => {
                        try {
                          const res = await send<ImportCommitResult>("commit");
                          await queryClient.invalidateQueries({ queryKey: ["products"] });
                          await queryClient.invalidateQueries({ queryKey: ["categories"] });
                          await queryClient.invalidateQueries({ queryKey: ["brands"] });
                          setDone(res);
                        } catch (e) {
                          toast.error(errorMessage(e));
                        }
                      }}
                    >
                      Import {result.products} products
                    </ConfirmButton>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
