"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import type { BarcodeDetector as Detector, BarcodeFormat } from "barcode-detector/ponyfill";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Retail product codes, plus QR for shelf labels. Fewer formats decode faster. */
const FORMATS: BarcodeFormat[] = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf", "qr_code"];
/** The same code is ignored until it has been out of view this long, so holding an item still adds it once. */
const REARM_MS = 1500;

let detector: Promise<Detector> | undefined;

/**
 * The browser's own BarcodeDetector where it exists (Chrome on Android, macOS), otherwise the zxing
 * WebAssembly decoder, served from /zxing_reader.wasm (copied from node_modules by predev/prebuild)
 * instead of the package's default CDN.
 */
function getDetector(): Promise<Detector> {
  detector ??= (async () => {
    const Native = (globalThis as { BarcodeDetector?: typeof Detector }).BarcodeDetector;
    if (Native) {
      const supported = await Native.getSupportedFormats();
      if (supported.includes("ean_13")) return new Native({ formats: FORMATS.filter((f) => supported.includes(f)) });
    }
    const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
    prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? `/${path}` : prefix + path) } });
    return new BarcodeDetector({ formats: FORMATS });
  })();
  detector.catch(() => (detector = undefined));
  return detector;
}

function cameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError") return "Camera access is blocked. Allow the camera for this site in the browser settings, then try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found on this device.";
  if (name === "NotReadableError") return "The camera is in use by another app. Close it and try again.";
  return "The camera couldn’t be started.";
}

/**
 * Live camera view that keeps scanning until closed, for tablets and phones without a scanner.
 * Each new code goes to onCode, which looks it up and adds it like a hardware scan.
 */
export function CameraScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const [state, setState] = useState<{ status: "starting" | "scanning" } | { status: "error"; message: string }>({ status: "starting" });
  const [last, setLast] = useState<string>();

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const seen = { code: "", at: 0 };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        return setState({ status: "error", message: "The camera only works over a secure (https) connection." });
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
      } catch (e) {
        if (!stopped) setState({ status: "error", message: cameraError(e) });
        return;
      }
      let d: Detector;
      try {
        d = await getDetector();
      } catch {
        if (!stopped) setState({ status: "error", message: "The barcode reader couldn’t be loaded. Check the connection and try again." });
        return;
      }
      if (stopped) return;
      setState({ status: "scanning" });

      const tick = async () => {
        const video = videoRef.current;
        if (stopped || !video) return;
        try {
          const [hit] = video.readyState >= 2 ? await d.detect(video) : [];
          const now = Date.now();
          if (hit?.rawValue) {
            const fresh = hit.rawValue !== seen.code || now - seen.at > REARM_MS;
            seen.code = hit.rawValue;
            seen.at = now;
            if (fresh && !stopped) {
              navigator.vibrate?.(60);
              setLast(hit.rawValue);
              onCodeRef.current(hit.rawValue);
            }
          }
        } catch {
          // A frame that can't be decoded; try the next one.
        }
        timer = setTimeout(tick, 150);
      };
      void tick();
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Scan with camera</DialogTitle>
          <DialogDescription>Point the camera at a barcode. Each item is added to the sale; close this when you’re done.</DialogDescription>
        </DialogHeader>
        {state.status === "error" ? (
          <p role="alert" className="bg-destructive/10 text-destructive rounded-lg p-4 text-sm">
            {state.message}
          </p>
        ) : (
          <div className="relative overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} muted playsInline aria-label="Camera view" className="aspect-[4/3] w-full object-cover" />
            {/* Aiming guide */}
            <span aria-hidden className="pointer-events-none absolute inset-x-[12%] top-1/2 h-1/3 -translate-y-1/2 rounded-lg border-2 border-white/80" />
            {state.status === "starting" && (
              <span className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-white">
                <Loader2 className="size-4 animate-spin" /> Starting camera…
              </span>
            )}
          </div>
        )}
        <p aria-live="polite" className="text-muted-foreground min-h-5 text-sm">
          {last && (
            <>
              Last scanned: <span className="text-foreground font-mono">{last}</span>
            </>
          )}
        </p>
      </DialogContent>
    </Dialog>
  );
}
