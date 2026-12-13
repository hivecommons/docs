// @vitest-environment jsdom
// Interaction coverage for the widget submission flow
// (hivecommons/docs#841 follow-up): the type selector, the source step, the
// metadata fields, the preview image add/remove and the final issue link.
import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock("@/components/skins/StudioEditor", () => ({
  DRAFT_STORAGE_KEY: "draft",
}));
vi.mock("@/lib/skins/session", () => ({
  fetchHubSession: async () => null,
  publishSkin: async () => ({ ok: true }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: vi.fn(() => new URLSearchParams()),
}));
vi.mock("next/link", async () => {
  const { createElement: h } = await import("react");
  return {
    default: ({
      href,
      children,
      ...rest
    }: { href?: unknown; children?: unknown } & Record<string, unknown>) =>
      h(
        "a",
        { ...rest, href: typeof href === "string" ? href : undefined },
        children as never
      ),
  };
});

import { SubmitFlow } from "@/components/skins/SubmitFlow";
import { validateWidgetSource } from "@/lib/skins/widget-validate";

const VALID_SOURCE = `const HIVE_URL = "";
const WIDGET_TOKEN = "";
export const refreshFrequency = 60000;
export default function HiveWidget() {
  return null;
}
`;

beforeEach(() => {
  // The preview image step uses object URLs.
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: vi.fn(() => "blob:preview"),
    revokeObjectURL: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("widget submission flow", () => {
  it("walks source -> metadata -> issue link with every field editable", async () => {
    render(createElement(SubmitFlow));

    // Switch to the widget submission type.
    fireEvent.click(screen.getByText(/Übersicht widget/i));

    // Pick the paste mode, then provide a valid widget source.
    fireEvent.click(screen.getByLabelText(/paste source/i));
    const sourceBox = screen.getByLabelText("Widget source");
    fireEvent.change(sourceBox, { target: { value: VALID_SOURCE } });

    // Continue to the metadata step.
    fireEvent.click(
      screen.getByRole("button", { name: /validate and continue/i })
    );

    const name = screen.getByLabelText(/widget name/i);
    const description = screen.getByLabelText(/description/i);
    const installNote = screen.getByLabelText(/install note/i);
    fireEvent.change(name, { target: { value: "Hive status" } });
    fireEvent.change(description, { target: { value: "Live hive status." } });
    fireEvent.change(installNote, {
      target: { value: "Paste your widget token." },
    });
    expect((name as HTMLInputElement).value).toBe("Hive status");

    // Add, then remove, a preview image.
    const imageInput = screen.getByLabelText("Widget preview image");
    const file = new File(["png"], "preview.png", { type: "image/png" });
    fireEvent.change(imageInput, { target: { files: [file] } });
    const remove = await screen.findByText(/remove image/i);
    fireEvent.click(remove);

    // Submit produces the prefilled GitHub issue link.
    fireEvent.click(
      screen.getByRole("button", { name: /prepare github issue/i })
    );
    const link = await screen.findByRole("link", {
      name: /github|open the issue|review/i,
    });
    expect(link.getAttribute("href")).toContain(
      "github.com/hivecommons/hive/issues/new"
    );
  });

  it("switches between submission types and source modes", async () => {
    render(createElement(SubmitFlow));
    // Skin is the default; switch away and back so both radios' change
    // handlers fire (clicking the already-checked radio emits nothing).
    fireEvent.click(screen.getByLabelText(/übersicht widget/i));
    expect(await screen.findByLabelText("Widget file")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/skin \(json\)/i));
    expect(await screen.findByLabelText("Skin file")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/paste source/i));
    expect(screen.getByLabelText("Skin JSON")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/upload a file/i));
    expect(screen.getByLabelText("Skin file")).toBeTruthy();
  });

  it("refuses a source that bakes in a token", () => {
    const result = validateWidgetSource(
      VALID_SOURCE.replace(
        'const WIDGET_TOKEN = "";',
        'const WIDGET_TOKEN = "hwt_abc";'
      )
    );
    expect(result.valid).toBe(false);
  });
});
