"use client";

import { isValidBarcode } from "@healthnut/domain";
import { BrowserMultiFormatOneDReader, type IScannerControls } from "@zxing/browser";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import sv from "../../messages/sv.json";

export function Scanner() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<IScannerControls | null>(null);
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) return;
    let done = false;
    new BrowserMultiFormatOneDReader()
      .decodeFromConstraints({ video: { facingMode: "environment" } }, video.current!, (result) => {
        const code = result?.getText();
        if (done || !code || !isValidBarcode(code)) return;
        done = true;
        controls.current?.stop();
        router.push(`/?barcode=${code}`);
      })
      .then((started) => {
        // The page may have been left while the camera was starting.
        if (done) started.stop();
        else controls.current = started;
      })
      .catch(() => {
        setFailed(true);
        setActive(false);
      });

    return () => {
      done = true;
      controls.current?.stop();
      controls.current = null;
    };
  }, [active, router]);

  return (
    <div style={{ display: "grid", gap: 12, marginBottom: 24 }}>
      {active ? (
        <video ref={video} muted playsInline style={{ width: "100%", borderRadius: 8 }} />
      ) : (
        <button type="button" onClick={() => { setFailed(false); setActive(true); }}>
          {sv.scan.start}
        </button>
      )}
      {active && <p>{sv.scan.hint}</p>}
      {failed && <p className="error" role="alert">{sv.scan.cameraFailed}</p>}
    </div>
  );
}
