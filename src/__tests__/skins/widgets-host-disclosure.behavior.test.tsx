// @vitest-environment jsdom
//
// Covers src/components/skins/WidgetHostDisclosure.tsx: each per-host
// instructions section is a native <details> that is closed in markup, and a
// URL hash that targets an anchor inside a collapsed section opens that
// section and scrolls the anchor into view (on load and on hashchange),
// without moving focus.
import { act } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WidgetHostDisclosure } from "@/components/skins/WidgetHostDisclosure";

const scrollIntoView = vi.fn();

beforeEach(() => {
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
  window.history.replaceState(null, "", "/skins/widgets");
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

function renderSection() {
  return render(
    <WidgetHostDisclosure
      id="gnome"
      title="GNOME Shell 45 or later"
      badge="Shell extension"
      covers="Install and enable the extension, then reinstall to update."
    >
      <p>Install and update prose</p>
      <a id="gnome-cost" href="#gnome-cost">
        Export the cost widget
      </a>
    </WidgetHostDisclosure>
  );
}

function detailsOf(container: HTMLElement): HTMLDetailsElement {
  const details = container.querySelector("details");
  if (!details) throw new Error("no <details> rendered");
  return details;
}

describe("WidgetHostDisclosure", () => {
  it("renders a closed native disclosure with its title and summary", () => {
    const { container } = renderSection();
    const details = detailsOf(container);
    expect(details.open).toBe(false);
    expect(details.hasAttribute("open")).toBe(false);
    expect(details.id).toBe("gnome");
    const summary = details.querySelector("summary");
    expect(summary?.textContent).toContain("GNOME Shell 45 or later");
    expect(summary?.textContent).toContain("Shell extension");
    expect(summary?.textContent).toContain("reinstall to update");
    expect(summary?.textContent).toContain("Install, connect and update steps");
    expect(container.querySelector("#gnome-cost")).not.toBeNull();
  });

  it("uses a native summary as the disclosure control", () => {
    const { container } = renderSection();
    const details = detailsOf(container);
    // Native <details>/<summary> is keyboard operable and announces its
    // expanded state; the component adds no custom toggle wiring.
    const summary = details.querySelector("summary");
    expect(summary?.parentElement).toBe(details);
    expect(summary?.tagName).toBe("SUMMARY");
  });

  it("opens the section when the page loads on one of its anchors", () => {
    window.history.replaceState(null, "", "#gnome-cost");
    const { container } = renderSection();
    expect(detailsOf(container).open).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("opens the section when the hash changes to one of its anchors", () => {
    const { container } = renderSection();
    const details = detailsOf(container);
    expect(details.open).toBe(false);
    act(() => {
      window.history.replaceState(null, "", "#gnome-cost");
      window.dispatchEvent(new Event("hashchange"));
    });
    expect(details.open).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("ignores a hash that targets nothing or another section", () => {
    const { container } = renderSection();
    const details = detailsOf(container);
    const outside = document.createElement("div");
    outside.id = "plasma-cost";
    document.body.appendChild(outside);

    act(() => {
      window.history.replaceState(null, "", "#missing-anchor");
      window.dispatchEvent(new Event("hashchange"));
      window.history.replaceState(null, "", "#plasma-cost");
      window.dispatchEvent(new Event("hashchange"));
      window.history.replaceState(null, "", "");
      window.dispatchEvent(new Event("hashchange"));
    });

    expect(details.open).toBe(false);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("reopens a collapsed section on a repeat click of the same anchor", () => {
    window.history.replaceState(null, "", "#gnome-cost");
    const { container } = renderSection();
    const details = detailsOf(container);
    expect(details.open).toBe(true);
    // Collapse it, then click the card link again: the hash is unchanged, so
    // no hashchange fires and the click listener has to reopen the section.
    details.open = false;
    scrollIntoView.mockClear();
    const anchor = container.querySelector("#gnome-cost");
    if (anchor) fireEvent.click(anchor);
    expect(details.open).toBe(true);
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it("ignores clicks that are not on an in-page link", () => {
    const { container } = renderSection();
    const details = detailsOf(container);
    document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const div = document.createElement("div");
    document.body.appendChild(div);
    fireEvent.click(div);
    expect(details.open).toBe(false);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("does not steal focus when a hash opens the section", () => {
    window.history.replaceState(null, "", "#gnome-cost");
    const { container } = renderSection();
    expect(detailsOf(container).open).toBe(true);
    expect(document.activeElement).toBe(document.body);
  });
});
