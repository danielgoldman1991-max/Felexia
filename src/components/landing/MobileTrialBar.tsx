"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import "./mobile-trial-bar.css";

/**
 * Fixed trial bar for phones (CSS shows it below 761 px only). It appears once the
 * hero trial button has scrolled out of view, stays hidden while the cookie banner
 * or the newsletter invitation is open, and lifts the help buttons above itself.
 */
export function MobileTrialBar({ watchId, href, label, facts, variant }: { watchId: string; href: string; label: string; facts: string; variant?: "pro" }) {
  const [visible, setVisible] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = document.getElementById(watchId);
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0), { threshold: 0 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [watchId]);

  return (
    <div ref={barRef} className="fx-trial-bar" data-visible={visible} data-variant={variant} aria-hidden={!visible}>
      <p className="fx-trial-bar__facts">{facts}</p>
      <Link href={href} className="fx-trial-bar__button" tabIndex={visible ? 0 : -1}>{label}</Link>
    </div>
  );
}
