"use client";

// Collapsible per-host install/update instructions for /skins/widgets.
// The gallery is the point of the page, so the long install, credential and
// update prose for each desktop host lives behind a native <details>. The
// GNOME and KDE Plasma download links on every card point at anchors that sit
// inside these sections, so the effect below opens the enclosing <details>
// whenever the URL hash targets something inside it (on load and on
// hashchange) and then scrolls the anchor into view.

import { useEffect, useRef, type ReactNode } from "react";

export function WidgetHostDisclosure({
  id,
  title,
  badge,
  covers,
  children,
}: {
  /** Host id, also used as the section's in-page anchor. */
  id: string;
  title: string;
  /** Short runtime label, for example ".widget.jsx" or "Shell extension". */
  badge: string;
  /** One line describing what the collapsed section covers. */
  covers: string;
  children: ReactNode;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const details = detailsRef.current;
    if (!details) return;

    // A collapsed <details> gives its contents no box, so the browser cannot
    // scroll to a hash that lands inside it. Open the section first, then let
    // the browser place the anchor. focus() is deliberately never called: the
    // reader asked for a position, not for the keyboard to move.
    const openHash = (hash: string) => {
      if (!hash) return;
      const target = document.getElementById(hash);
      if (!target || !details.contains(target)) return;
      details.open = true;
      target.scrollIntoView({ block: "start" });
    };

    const openForHash = () => openHash(window.location.hash.slice(1));

    // Clicking a link to the current hash raises no hashchange, so a repeat
    // click after collapsing the section would otherwise leave it closed.
    const onClick = (event: MouseEvent) => {
      const node = event.target;
      if (!(node instanceof Element)) return;
      const href = node.closest('a[href^="#"]')?.getAttribute("href");
      if (href) openHash(href.slice(1));
    };

    openForHash();
    window.addEventListener("hashchange", openForHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", openForHash);
      document.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <section
      aria-labelledby={`host-${id}`}
      className="border border-line rounded-lg bg-bg-2"
    >
      <details id={id} ref={detailsRef} className="group">
        <summary className="cursor-pointer list-none rounded-lg p-4 flex flex-col gap-1 hover:bg-bg-3 transition-colors [&::-webkit-details-marker]:hidden">
          <span className="flex flex-wrap items-baseline justify-between gap-2">
            <span id={`host-${id}`} className="font-medium">
              {title}
            </span>
            <span className="text-xs font-medium text-ink-3 uppercase tracking-wider">
              {badge}
            </span>
          </span>
          <span className="text-sm text-ink-2 max-w-3xl">{covers}</span>
          <span className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
            <span
              aria-hidden="true"
              className="inline-block transition-transform group-open:rotate-90"
            >
              ▸
            </span>
            Install, connect and update steps
          </span>
        </summary>
        <div className="p-4 pt-0 flex flex-col gap-3">{children}</div>
      </details>
    </section>
  );
}
