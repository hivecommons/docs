"use client";

// Submit flow for the marketplace (hivecommons/docs#839, RFC
// hivecommons/hive#22969 §8 and §10): bring a skin in from the Studio, a
// file upload or pasted JSON, validate it in the browser, sign in with the
// hub's GitHub identity, then publish to the hub catalogue. Every step is
// local except the sign-in check and the publish itself, so the flow works
// offline up to the last button.

import { useEffect, useState } from "react";
import Link from "next/link";

import { DRAFT_STORAGE_KEY } from "./StudioEditor";
import { hubOrigin } from "@/lib/skins/hub";
import { fetchHubSession, publishSkin } from "@/lib/skins/session";
import { formatIssue, validateSkin } from "@/lib/skins/validate";

type Step = "collect" | "publish";

export function SubmitFlow() {
  const [text, setText] = useState("");
  const [source, setSource] = useState("studio");
  const [step, setStep] = useState<Step>("collect");
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [publishedId, setPublishedId] = useState("");

  useEffect(() => {
    const draft = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (draft) {
      setText(draft);
    } else {
      setSource("upload");
    }
  }, []);

  useEffect(() => {
    if (step !== "publish") return;
    let cancelled = false;
    fetchHubSession().then(session => {
      if (cancelled) return;
      setSessionChecked(true);
      setSignedInAs(session?.login ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [step]);

  function onFile(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  let parsed: Record<string, unknown> | null = null;
  let parseError = "";
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch (error) {
    parseError = (error as Error).message;
  }
  const issues = parsed ? validateSkin(parsed) : [];
  const valid = parsed !== null && issues.length === 0;

  async function publish() {
    if (!parsed || !signedInAs) return;
    const session = await fetchHubSession();
    if (!session) {
      setPublishError("The hub did not answer. Try again.");
      return;
    }
    const result = await publishSkin(parsed, session.csrf_token);
    if (result.ok) {
      const metadata = parsed.metadata as { id?: unknown } | undefined;
      const id = typeof metadata?.id === "string" ? metadata.id : "your skin";
      setPublishedId(id);
    } else {
      setPublishError(result.error ?? "Publish failed.");
    }
  }

  if (publishedId) {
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

  return (
    <ol className="flex flex-col gap-6 list-none">
      <li>
        <h2 className="font-medium">1. Bring your skin</h2>
        <div className="flex flex-wrap gap-4 mt-2 text-sm">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="source"
              checked={source === "studio"}
              onChange={() => setSource("studio")}
            />
            From the Studio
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
            Paste JSON
          </label>
        </div>
        <div className="mt-2">
          {source === "upload" ? (
            <input
              type="file"
              accept="application/json,.json,.hiveskin"
              onChange={event => onFile(event.target.files?.[0])}
              aria-label="Skin file"
              className="text-sm text-ink-2"
            />
          ) : (
            <textarea
              value={text}
              onChange={event => setText(event.target.value)}
              rows={12}
              spellCheck={false}
              aria-label="Skin JSON"
              className="w-full bg-bg-2 border border-line rounded p-3 font-mono text-xs text-ink"
            />
          )}
        </div>
      </li>

      <li>
        <h2 className="font-medium">2. Validate in the browser</h2>
        {step === "collect" ? (
          <button
            type="button"
            disabled={!valid}
            onClick={() => setStep("publish")}
            className="mt-2 bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors disabled:opacity-50"
          >
            {parseError
              ? "Waiting for valid JSON"
              : issues.length > 0
                ? `Fix ${issues.length} problem${issues.length === 1 ? "" : "s"} first`
                : "Validate and continue"}
          </button>
        ) : null}
        {parseError ? (
          <p role="alert" className="text-sm text-honey mt-2">
            Not valid JSON yet: {parseError}
          </p>
        ) : issues.length > 0 ? (
          <ul className="flex flex-col gap-2 mt-2">
            {issues.map(issue => (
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
      </li>

      <li>
        <h2 className="font-medium">3. Publish with the hub sign-in</h2>
        {step === "publish" ? (
          sessionChecked ? (
            signedInAs ? (
              <div className="flex flex-col gap-2 mt-2">
                <p className="text-sm text-ink-2">
                  Signed in as {signedInAs}. Your skin&apos;s id must start with{" "}
                  <code className="font-mono text-xs">{signedInAs}/</code>; the
                  hub refuses anything else, so nobody can publish under your
                  name.
                </p>
                <button
                  type="button"
                  onClick={publish}
                  disabled={!valid}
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
      </li>
    </ol>
  );
}
