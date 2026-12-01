"use client";

import { useEffect, useRef, useState } from "react";
import { normalizeScannerCode, t, type ShopLocale } from "@shop/core";

type Stop = () => void;

function beep() {
  const audio = window.AudioContext ?? window.webkitAudioContext;
  if (!audio) return;
  const context = new audio();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.frequency.value = 880;
  gain.gain.value = 0.04;
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.07);
  window.setTimeout(() => void context.close(), 200);
}

async function startScanner(video: HTMLVideoElement, onCode: (code: string) => void): Promise<Stop> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();
  const Detector = window.BarcodeDetector;
  if (Detector) {
    const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code"] });
    const timer = window.setInterval(() => {
      void detector.detect(video).then((codes) => {
        if (codes[0]?.rawValue) onCode(codes[0].rawValue);
      }).catch(() => undefined);
    }, 180);
    return () => {
      window.clearInterval(timer);
      stream.getTracks().forEach((track) => track.stop());
    };
  }
  const { BrowserMultiFormatReader } = await import("@zxing/browser");
  const controls = await new BrowserMultiFormatReader().decodeFromStream(stream, video, (result) => {
    if (result) onCode(result.getText());
  });
  return () => controls.stop();
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => {
      detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
    };
    webkitAudioContext?: typeof AudioContext;
  }
}

export function BarcodeScanner({ locale, onScan }: { locale: ShopLocale; autoStart?: boolean; onScan: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onScanRef = useRef(onScan);
  const lastRef = useRef({ code: "", at: 0 });
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!live || !videoRef.current) return;
    let stop: Stop = () => undefined;
    let cancelled = false;
    void startScanner(videoRef.current, (raw) => {
      const code = normalizeScannerCode(raw);
      const now = Date.now();
      if (!code || (code === lastRef.current.code && now - lastRef.current.at < 1200)) return;
      lastRef.current = { code, at: now };
      if (window.localStorage.getItem("felexia-shop-beep") !== "0") {
        beep();
        navigator.vibrate?.(40);
      }
      onScanRef.current(code);
    }).then((cleanup) => {
      if (cancelled) cleanup();
      else stop = cleanup;
    }).catch(() => {
      if (!cancelled) {
        setError(t(locale, "sale.cameraMissing"));
        setLive(false);
      }
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [live, locale]);

  return (
    <div className="space-y-2">
      {live ? (
        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-black">
          <video ref={videoRef} className="aspect-[4/3] w-full object-cover" autoPlay muted playsInline />
          <div className="flex items-center justify-between gap-2 bg-[var(--card)] px-3 py-2">
            <p className="text-sm font-semibold">{t(locale, "sale.scanning")}</p>
            <button type="button" className="h-12 rounded-[var(--radius-md)] border border-[var(--border)] px-3 text-sm" onClick={() => { const off = window.localStorage.getItem("felexia-shop-beep") === "0"; window.localStorage.setItem("felexia-shop-beep", off ? "1" : "0"); }}>{t(locale, "sale.beep")}</button>
            <button type="button" className="h-12 rounded-[var(--radius-md)] border border-[var(--border)] px-3 text-sm" onClick={() => setLive(false)}>{t(locale, "common.back")}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="flex h-16 w-full items-center justify-center rounded-[var(--radius-lg)] bg-[var(--primary)] text-base font-semibold text-[var(--primary-foreground)]" onClick={() => { setError(null); setLive(true); }}>
          {t(locale, "sale.scan")}
        </button>
      )}
      <p className="text-xs leading-5 text-[var(--muted)]">{t(locale, "sale.scanHint")}</p>
      {error ? <p className="text-sm text-[var(--danger)]" role="alert">{error}</p> : null}
    </div>
  );
}
