"use client";

// Submit flow for the marketplace (hivecommons/docs#839, RFC
// hivecommons/hive#22969 §8 and §10) and widget submissions (hivecommons/docs#843):
// bring a skin/widget in from the Studio, a file upload or pasted source,
// validate it in the browser, then either publish to the hub (skins) or
// open a prefilled GitHub issue (widgets). Every step is local except the
// sign-in check and the final action, so the flow works offline up to the last button.

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { DRAFT_STORAGE_KEY } from "./StudioEditor";
import { hubOrigin } from "@/lib/skins/hub";
import { fetchHubSession, publishSkin } from "@/lib/skins/session";
import { formatIssue, validateSkin } from "@/lib/skins/validate";
import {
  validateWidgetSource,
  formatWidgetIssue,
  buildWidgetIssueUrlResult,
  type WidgetValidationResult,
} from "@/lib/skins/widget-validate";

type SubmissionType = "skin" | "widget";
type SkinStep = "collect" | "publish";
type WidgetStep = "collect" | "preview" | "submit";

function getInitialSubmissionType(
  searchParams: URLSearchParams
): SubmissionType {
  const type = searchParams.get("type");
  if (type === "widget") return "widget";
  return "skin";
}

export function SubmitFlow() {
  const searchParams = useSearchParams();
  const [submissionType, setSubmissionType] = useState<SubmissionType>(() =>
    getInitialSubmissionType(searchParams)
  );

  // Shared state
  const [text, setText] = useState("");
  const [source, setSource] = useState<"studio" | "upload" | "paste">("studio");
  const [skinStep, setSkinStep] = useState<SkinStep>("collect");
  const [widgetStep, setWidgetStep] = useState<WidgetStep>("collect");
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [publishedId, setPublishedId] = useState("");
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [widgetName, setWidgetName] = useState("");
  const [widgetDescription, setWidgetDescription] = useState("");
  const [widgetInstallNote, setWidgetInstallNote] = useState("");
  const [issueUrl, setIssueUrl] = useState<string | null>(null);
  const [sourceTooLong, setSourceTooLong] = useState(false);

  // Load studio draft for skin submissions
  useEffect(() => {
    if (submissionType !== "skin") return;
    const draft = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (draft) {
      setText(draft);
    } else {
      setSource("upload");
    }
  }, [submissionType]);

  // Check hub session when entering publish step (skin only)
  useEffect(() => {
    if (submissionType !== "skin" || skinStep !== "publish") return;
    let cancelled = false;
    fetchHubSession().then(session => {
      if (cancelled) return;
      setSessionChecked(true);
      setSignedInAs(session?.user ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [submissionType, skinStep]);

  function onFile(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  function onImageFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    if (file.size > 2 * 1024 * 1024) return; // 2MB limit
    const reader = new FileReader();
    reader.onload = () => setPreviewImage(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  }

  // Skin validation (JSON parse + schema)
  let parsedSkin: Record<string, unknown> | null = null;
  let skinParseError = "";
  if (submissionType === "skin") {
    try {
      parsedSkin = JSON.parse(text) as Record<string, unknown>;
    } catch (error) {
      skinParseError = (error as Error).message;
    }
  }
  const skinIssues = parsedSkin ? validateSkin(parsedSkin) : [];
  const skinValid = parsedSkin !== null && skinIssues.length === 0;

  // Widget validation (static analysis)
  const widgetResult: WidgetValidationResult = validateWidgetSource(text);
  const widgetValid = widgetResult.valid;

  async function publishSkinAction() {
    if (!parsedSkin || !signedInAs) return;
    const session = await fetchHubSession();
    if (!session) {
      setPublishError("The hub did not answer. Try again.");
      return;
    }
    const result = await publishSkin(parsedSkin, session.csrf);
    if (result.ok) {
      const metadata = parsedSkin.metadata as { id?: unknown } | undefined;
      const id = typeof metadata?.id === "string" ? metadata.id : "your skin";
      setPublishedId(id);
    } else {
      setPublishError(result.error ?? "Publish failed.");
    }
  }

  function prepareWidgetSubmission() {
    if (!widgetResult.meta) return;

    setWidgetName(widgetResult.meta.name ?? "");
    setWidgetDescription(widgetResult.meta.description ?? "");
    setWidgetInstallNote(widgetResult.meta.installNote ?? "");
    setWidgetStep("preview");
  }

  function buildWidgetIssueBody(): string {
    const lines: string[] = [];
    lines.push("## Widget Submission");
    lines.push("");
    lines.push(`**Name:** ${widgetName || "(not provided)"}`);
    lines.push(`**Description:** ${widgetDescription || "(not provided)"}`);
    lines.push("");
    lines.push("## Validation Summary");
    lines.push("");
    lines.push("✅ All client-side static checks passed:");
    lines.push(
      "- Required constants `HIVE_URL` and `WIDGET_TOKEN` are empty strings"
    );
    lines.push("- `refreshFrequency` export is a positive number");
    lines.push("- Default React component export present");
    lines.push("- No non-Hive fetch calls detected");
    lines.push("- No secret patterns detected");
    lines.push("- No `dangerouslySetInnerHTML` usage");
    lines.push("- No `eval` / `new Function` usage");
    lines.push("");
    if (widgetInstallNote) {
      lines.push("## Install Note (from widget header)");
      lines.push("");
      lines.push(widgetInstallNote);
      lines.push("");
    }
    lines.push("## Source Code");
    lines.push("");
    lines.push("```jsx");
    lines.push(text);
    lines.push("```");
    lines.push("");
    lines.push("---");
    lines.push(
      "*A maintainer will review this submission and, if accepted, land the widget via the synced gallery pipeline (scripts/sync-widget-sources.ts). The widget will then appear on /skins/widgets with a download link.*"
    );

    return lines.join("\n");
  }

  function submitWidget() {
    const title = `Widget submission: ${widgetName || "Untitled widget"}`;
    const body = buildWidgetIssueBody();
    const { url, truncated } = buildWidgetIssueUrlResult({ title, body });
    setSourceTooLong(truncated);

    setIssueUrl(url);
    setWidgetStep("submit");
  }

  // Skin published success
  if (submissionType === "skin" && publishedId) {
    return (
      <div className="border border-line rounded-lg bg-bg-2 p-4 text-sm text-ink-2">
        <p className="font-medium text-ink">Published</p>
        <p className="mt-1">
          {publishedId} is live on the{" "}
          <Link href="/skins" className="text-honey hover:underline">
            gallery
          </Link>{" "}
          as a community skin. It appears in listings immediately with a
          community badge; maintainers may promote it to curated or featured
          after review.
        </p>
      </div>
    );
  }

  // Widget submitted success
  if (submissionType === "widget" && widgetStep === "submit" && issueUrl) {
    return (
      <div className="border border-line rounded-lg bg-bg-2 p-4 text-sm text-ink-2">
        <p className="font-medium text-ink">Ready to submit</p>
        <p className="mt-2">
          Your widget passed validation. The next step opens a prefilled GitHub
          issue on <code className="font-mono">hivecommons/hive</code> with your
          widget details filled in.
        </p>
        {sourceTooLong && (
          <p className="mt-2 text-honey text-sm">
            ⚠️ The source is too long for the URL. After the issue opens, please
            attach the full <code className="font-mono">.widget.jsx</code> file
            in a comment.
          </p>
        )}
        <div className="mt-4 flex flex-col gap-2">
          <a
            href={issueUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors text-center"
          >
            Open GitHub issue
          </a>
          <p className="text-xs text-ink-3 text-center">
            A maintainer reviews and lands the widget via the synced gallery
            pipeline. It then appears on the{" "}
            <Link href="/skins/widgets" className="text-honey hover:underline">
              widgets gallery
            </Link>{" "}
            with a download link.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ol className="flex flex-col gap-6 list-none">
      {/* Submission type selector */}
      <li>
        <h2 className="font-medium">What are you submitting?</h2>
        <div className="flex flex-wrap gap-4 mt-2 text-sm">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="submission-type"
              checked={submissionType === "skin"}
              onChange={() => {
                setSubmissionType("skin");
                setText("");
                setSource("upload");
                setSkinStep("collect");
                setPublishedId("");
                setPublishError("");
              }}
            />
            Skin (JSON)
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="submission-type"
              checked={submissionType === "widget"}
              onChange={() => {
                setSubmissionType("widget");
                setText("");
                setSource("upload");
                setWidgetStep("collect");
                setPreviewImage(null);
                setWidgetName("");
                setWidgetDescription("");
                setWidgetInstallNote("");
                setIssueUrl(null);
                setSourceTooLong(false);
              }}
            />
            Übersicht widget (.widget.jsx)
          </label>
        </div>
        <p className="text-sm text-ink-2 mt-2">
          {submissionType === "skin"
            ? "Skins are JSON documents that theme the Hive dashboard. They go through the hub marketplace with schema, sanitiser, contrast and trademark checks."
            : "Widgets are Übersicht .widget.jsx files for macOS desktop. They are reviewed by maintainers and landed via the synced gallery pipeline — no hub marketplace publish."}
        </p>
      </li>

      {/* Step 1: Collect source */}
      <li>
        <h2 className="font-medium">
          1. Bring your {submissionType === "skin" ? "skin" : "widget"}
        </h2>
        <div className="flex flex-wrap gap-4 mt-2 text-sm">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="source"
              checked={source === "studio"}
              onChange={() => setSource("studio")}
              disabled={submissionType === "widget"}
            />
            From the Studio
            {submissionType === "widget" && (
              <span className="text-xs text-ink-3">(skins only)</span>
            )}
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="source"
              checked={source === "upload"}
              onChange={() => setSource("upload")}
            />
            Upload a file
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="source"
              checked={source === "paste"}
              onChange={() => setSource("paste")}
            />
            Paste source
          </label>
        </div>
        <div className="mt-2">
          {source === "upload" ? (
            <input
              type="file"
              accept={
                submissionType === "skin"
                  ? "application/json,.json,.hiveskin"
                  : ".widget.jsx,.jsx,.js"
              }
              onChange={event => onFile(event.target.files?.[0])}
              aria-label={
                submissionType === "skin" ? "Skin file" : "Widget file"
              }
              className="text-sm text-ink-2"
            />
          ) : (
            <textarea
              value={text}
              onChange={event => setText(event.target.value)}
              rows={12}
              spellCheck={false}
              aria-label={
                submissionType === "skin" ? "Skin JSON" : "Widget source"
              }
              placeholder={
                submissionType === "skin"
                  ? "Paste your skin JSON here…"
                  : "Paste your .widget.jsx source here…"
              }
              className="w-full bg-bg-2 border border-line rounded p-3 font-mono text-xs text-ink"
            />
          )}
        </div>
      </li>

      {/* Step 2: Validate */}
      <li>
        <h2 className="font-medium">2. Validate in the browser</h2>
        {submissionType === "skin" ? (
          <>
            {skinStep === "collect" ? (
              <button
                type="button"
                disabled={!skinValid}
                onClick={() => setSkinStep("publish")}
                className="mt-2 bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors disabled:opacity-50"
              >
                {skinParseError
                  ? "Waiting for valid JSON"
                  : skinIssues.length > 0
                    ? `Fix ${skinIssues.length} problem${skinIssues.length === 1 ? "" : "s"} first`
                    : "Validate and continue"}
              </button>
            ) : null}
            {skinParseError ? (
              <p role="alert" className="text-sm text-honey mt-2">
                Not valid JSON yet: {skinParseError}
              </p>
            ) : skinIssues.length > 0 ? (
              <ul className="flex flex-col gap-2 mt-2">
                {skinIssues.map(issue => (
                  <li
                    key={`${issue.code}-${issue.path}`}
                    className="text-sm border border-line rounded bg-bg-2 px-3 py-2 text-ink-2"
                  >
                    {formatIssue(issue)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-2 mt-2">
                Valid against the shared schema. The hub re-validates in Go on
                publish — schema, sanitiser, contrast, size and the trademark
                keyword list — and refuses anything that fails.
              </p>
            )}
          </>
        ) : (
          <>
            {widgetStep === "collect" ? (
              <button
                type="button"
                disabled={!widgetValid}
                onClick={prepareWidgetSubmission}
                className="mt-2 bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors disabled:opacity-50"
              >
                {widgetResult.issues.length > 0
                  ? `Fix ${widgetResult.issues.length} problem${widgetResult.issues.length === 1 ? "" : "s"} first`
                  : "Validate and continue to preview"}
              </button>
            ) : null}
            {widgetResult.issues.length > 0 ? (
              <ul className="flex flex-col gap-2 mt-2">
                {widgetResult.issues.map((issue, index) => (
                  <li
                    key={`${issue.code}-${issue.line}-${index}`}
                    className="text-sm border border-line rounded bg-bg-2 px-3 py-2 text-ink-2"
                  >
                    {formatWidgetIssue(issue)}
                  </li>
                ))}
              </ul>
            ) : widgetStep === "collect" ? (
              <p className="text-sm text-ink-2 mt-2">
                All static checks passed. Continue to add a preview and submit.
              </p>
            ) : null}
          </>
        )}
      </li>

      {/* Step 3: Preview (widget only) / Publish (skin only) */}
      <li>
        {submissionType === "skin" ? (
          <>
            <h2 className="font-medium">3. Publish with the hub sign-in</h2>
            {skinStep === "publish" ? (
              sessionChecked ? (
                signedInAs ? (
                  <div className="flex flex-col gap-2 mt-2">
                    <p className="text-sm text-ink-2">
                      Signed in as {signedInAs}. Your skin&apos;s id must start
                      with{" "}
                      <code className="font-mono text-xs">{signedInAs}/</code>;
                      the hub refuses anything else, so nobody can publish under
                      your name.
                    </p>
                    <button
                      type="button"
                      onClick={publishSkinAction}
                      disabled={!skinValid}
                      className="self-start bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors disabled:opacity-50"
                    >
                      Publish to the marketplace
                    </button>
                    {publishError && (
                      <p role="alert" className="text-sm text-honey">
                        {publishError}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-ink-2 mt-2">
                    Not signed in.{" "}
                    <a
                      href={`${hubOrigin()}/login`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-honey hover:underline"
                    >
                      Sign in at hive.hivecommons.dev
                    </a>{" "}
                    with GitHub, then reload this page. One sign-in covers the
                    marketplace, the hub and every hive you own.
                  </p>
                )
              ) : (
                <p role="status" className="text-sm text-ink-2 mt-2">
                  Checking your hub session…
                </p>
              )
            ) : (
              <p className="text-sm text-ink-2 mt-2">
                Continue past validation to check the hub sign-in.
              </p>
            )}
          </>
        ) : (
          <>
            <h2 className="font-medium">3. Preview &amp; submit</h2>
            {widgetStep === "preview" && (
              <div className="mt-2 space-y-4">
                <p className="text-sm text-ink-2">
                  Widgets can&apos;t be executed in the browser for preview.
                  Provide a static preview image (screenshot or mockup) or use
                  the placeholder card below. Previews for third-party widgets
                  are provided by the author as an image and reviewed before
                  listing.
                </p>

                {/* Preview image upload */}
                <div className="border border-line rounded-lg bg-bg-2 p-4">
                  <h3 className="font-medium mb-2">Preview image (optional)</h3>
                  {previewImage ? (
                    <div className="flex flex-col gap-2">
                      <div className="relative aspect-video w-full max-w-md rounded border border-line bg-bg-3 overflow-hidden">
                        {/* Client-side preview of the file the user just
                            picked (readAsDataURL data: URL), not an
                            optimizable asset. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewImage}
                          alt="Widget preview"
                          className="object-cover w-full h-full"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewImage(null)}
                        className="self-start text-sm text-honey hover:underline"
                      >
                        Remove image
                      </button>
                    </div>
                  ) : (
                    <input
                      type="file"
                      accept="image/*"
                      onChange={event => onImageFile(event.target.files?.[0])}
                      aria-label="Widget preview image"
                      className="text-sm text-ink-2"
                    />
                  )}
                  <p className="text-xs text-ink-3 mt-1">
                    Max 2 MB. PNG, JPG, WebP. Shown on the widgets gallery card.
                  </p>
                </div>

                {/* Placeholder card preview */}
                <div className="border border-line rounded-lg bg-bg-2 p-4">
                  <h3 className="font-medium mb-2">Gallery card preview</h3>
                  <div className="border border-line rounded bg-bg-3 p-4 max-w-md">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h4 className="font-medium">
                        {widgetName || "Widget name"}
                      </h4>
                      <span className="inline-block rounded px-1.5 py-0.5 text-xs font-medium border border-line text-ink-2">
                        Übersicht
                      </span>
                    </div>
                    <p className="text-sm text-ink-2 line-clamp-2 mb-3">
                      {widgetDescription ||
                        "Widget description will appear here."}
                    </p>
                    <div className="relative aspect-video w-full rounded border border-line bg-bg-3 overflow-hidden mb-3">
                      {previewImage ? (
                        // Client-side preview of the file the user just
                        // picked (readAsDataURL data: URL), not an
                        // optimizable asset.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={previewImage}
                          alt="Preview"
                          className="object-cover w-full h-full"
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full text-ink-3 text-sm">
                          No preview image provided
                        </div>
                      )}
                    </div>
                    <div className="pt-2 border-t border-line">
                      <h5 className="text-xs font-medium text-ink-3 uppercase tracking-wider mb-1">
                        Get the widget
                      </h5>
                      <p className="text-xs text-ink-3">
                        Install: add the{" "}
                        <code className="font-mono">.widget.jsx</code>
                        file to your Übersicht widgets directory
                        <code className="font-mono">
                          ~/Library/Application Support/Übersicht/widgets/
                        </code>
                        , then export a widget token from your hive (Settings →
                        Widgets → Export token) and paste it into the
                        widget&apos;s settings.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Metadata fields */}
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="widget-name"
                      className="block text-sm font-medium mb-1"
                    >
                      Widget name
                    </label>
                    <input
                      id="widget-name"
                      type="text"
                      value={widgetName}
                      onChange={e => setWidgetName(e.target.value)}
                      className="w-full bg-bg-2 border border-line rounded p-2 text-sm text-ink"
                      placeholder="e.g., Hive status"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="widget-description"
                      className="block text-sm font-medium mb-1"
                    >
                      Description
                    </label>
                    <textarea
                      id="widget-description"
                      value={widgetDescription}
                      onChange={e => setWidgetDescription(e.target.value)}
                      rows={3}
                      className="w-full bg-bg-2 border border-line rounded p-2 text-sm text-ink"
                      placeholder="One or two sentences describing what the widget shows."
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="widget-install-note"
                      className="block text-sm font-medium mb-1"
                    >
                      One-line install note (shown on gallery card)
                    </label>
                    <input
                      id="widget-install-note"
                      type="text"
                      value={widgetInstallNote}
                      onChange={e => setWidgetInstallNote(e.target.value)}
                      className="w-full bg-bg-2 border border-line rounded p-2 text-sm text-ink"
                      placeholder="e.g., Export a widget token from your hive and paste it into the widget settings."
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={submitWidget}
                  className="self-start bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors"
                >
                  Prepare GitHub issue
                </button>
              </div>
            )}
            {widgetStep === "collect" && (
              <p className="text-sm text-ink-2 mt-2">
                Continue past validation to add a preview image and submit.
              </p>
            )}
          </>
        )}
      </li>
    </ol>
  );
}
