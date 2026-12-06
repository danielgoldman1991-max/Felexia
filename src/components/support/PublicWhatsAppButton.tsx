"use client";

import { useEffect, useRef, type RefObject } from "react";
import "./support-assistant.css";

// Same number, prefilled message and tracked wa.me classification as the previous dock.
const WHATSAPP_HREF = "https://wa.me/212614505090?text=" + encodeURIComponent("Bonjour, je veux essayer FelexiaERP");

/* The floating button must never sit on top of page content.
   While it would cover text, a link, a button, a field or an image, the dock fades out;
   it comes back as soon as the area under it is empty (margins, section gaps, the page end). */

const INTERACTIVE = "a, button, input, select, textarea, summary, label, img, picture, video, canvas, svg, iframe, [role=button]";
const SAMPLE_STEP = 12;
const PAD = 6;

function opaque(element: Element): boolean {
  const style = getComputedStyle(element);
  if (style.backgroundImage && style.backgroundImage !== "none") return true;
  const match = style.backgroundColor.match(/rgba?\(([^)]+)\)/);
  if (!match) return false;
  const parts = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return (parts.length > 3 ? parts[3] : 1) > 0.9;
}

function textAt(element: Element, x: number, y: number): boolean {
  for (const node of Array.from(element.childNodes)) {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of Array.from(range.getClientRects())) {
      if (x >= rect.left - PAD && x <= rect.right + PAD && y >= rect.top - PAD && y <= rect.bottom + PAD) return true;
    }
  }
  return false;
}

function contentUnder(x: number, y: number, dock: HTMLElement): boolean {
  for (const element of document.elementsFromPoint(x, y)) {
    if (dock.contains(element) || element === document.documentElement || element === document.body) continue;
    const style = getComputedStyle(element);
    if (style.visibility === "hidden" || Number(style.opacity) === 0) continue;
    if (element.matches(INTERACTIVE) || element.closest("a, button, label, summary, [data-felexia-lead]")) return true;
    if (textAt(element, x, y)) return true;
    if (opaque(element)) return false;
  }
  return false;
}

function dockCoversContent(dock: HTMLElement): boolean {
  const targets = Array.from(dock.querySelectorAll<HTMLElement>(".felexia-support__launcher"));
  for (const target of targets) {
    const box = target.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    for (let y = box.top - PAD; y <= box.bottom + PAD; y += SAMPLE_STEP) {
      for (let x = box.left - PAD; x <= box.right + PAD; x += SAMPLE_STEP) {
        if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) continue;
        if (contentUnder(x, y, dock)) return true;
      }
    }
  }
  return false;
}

function useDockClearance(dockRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    let frame = 0;
    let settle = 0;
    const update = () => {
      frame = 0;
      const covering = dock.contains(document.activeElement) ? false : dockCoversContent(dock);
      dock.dataset.covering = covering ? "true" : "false";
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
      window.clearTimeout(settle);
      settle = window.setTimeout(update, 180);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    dock.addEventListener("focusin", schedule);
    const tick = window.setInterval(update, 1_000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      dock.removeEventListener("focusin", schedule);
      window.clearInterval(tick);
    };
  }, [dockRef]);
}

function WhatsAppIcon() {
  return <svg viewBox="0 0 24 24" width="27" height="27" fill="currentColor" aria-hidden="true"><path d="M20.4 3.6A11.7 11.7 0 0 0 12.1.2C5.6.2.3 5.5.3 12c0 2.1.6 4.1 1.6 5.9L.2 24l6.3-1.6a11.8 11.8 0 0 0 5.6 1.4c6.5 0 11.8-5.3 11.8-11.8a11.7 11.7 0 0 0-3.5-8.4ZM12.1 21.8a9.7 9.7 0 0 1-5-1.4l-.4-.2-3.7 1 1-3.6-.3-.4a9.8 9.8 0 1 1 8.4 4.6Zm5.4-7.3c-.3-.1-1.7-.8-2-.9-.2-.1-.4-.1-.6.2s-.7.9-.9 1c-.1.2-.3.2-.6.1a8 8 0 0 1-2.3-1.4 8.6 8.6 0 0 1-1.6-2c-.2-.3 0-.4.1-.6l.4-.4.3-.5c.1-.2 0-.4 0-.5l-.9-2.1c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.7-.7 1.9-1.3.3-.7.3-1.2.2-1.3-.1-.2-.3-.2-.6-.4Z" /></svg>;
}

/** Floating Felexia Team button. The AI launcher is not part of this dock. */
export function PublicWhatsAppButton() {
  const dockRef = useRef<HTMLDivElement>(null);
  useDockClearance(dockRef);
  return (
    <div className="felexia-support">
      <div ref={dockRef} className="felexia-support__dock">
        <a className="felexia-support__launcher felexia-support__launcher--team" href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" aria-label="Felexia Team sur WhatsApp">
          <span className="felexia-support__launcher-icon"><WhatsAppIcon /></span>
        </a>
      </div>
    </div>
  );
}
