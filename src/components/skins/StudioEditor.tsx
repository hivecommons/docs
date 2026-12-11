"use client";

// Web Skin Studio (hivecommons/docs#839, RFC hivecommons/hive#22969 §7-8):
// edit a skin as JSON in the browser, validate it against the same schema
// the hive skin package generates (src/lib/skins/schema.json), watch the
// digest the spoke will verify, export a .hiveskin.json file, and hand the
// draft to the submit flow. Works fully offline — validation and digests are
// local; only publishing needs the hub.
//
// The draft persists in localStorage; the submit flow receives it through
// sessionStorage (key below), matching how ?skin= links hand skins between
// hub pages.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { useRouter } from "@/i18n/navigation";
import { computeSkinDigest } from "@/lib/skins/digest";
import { starterSkin } from "@/lib/skins/starter";
import { formatIssue, validateSkin } from "@/lib/skins/validate";

export const DRAFT_STORAGE_KEY = "hive.skins.draft";

const textareaClasses =
  "w-full h-96 bg-bg-2 border border-line rounded p-3 font-mono text-xs text-ink";

export function StudioEditor({ login }: { login: string | null }) {
  const router = useRouter();
  const [text, setText] = useState(() =>
    JSON.stringify(starterSkin(login ?? "your-login"), null, 2)
  );
  const [digest, setDigest] = useState("");

  useEffect(() => {
    const saved = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (saved) setText(saved);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, text);
    let cancelled = false;
    try {
      const doc = JSON.parse(text) as Record<string, unknown>;
      computeSkinDigest(doc).then(value => {
        if (!cancelled) setDigest(value);
      });
    } catch {
      // Not valid JSON yet; the validation panel reports it.
    }
    return () => {
      cancelled = true;
    };
  }, [text]);

  const { parseError, parsed } = useMemo(() => {
    try {
      return {
        parseError: "",
        parsed: JSON.parse(text) as Record<string, unknown>,
      };
    } catch (error) {
      return { parseError: (error as Error).message, parsed: null };
    }
  }, [text]);
  const issues = parsed ? validateSkin(parsed) : [];

  function exportDraft(doc: Record<string, unknown>) {
    const metadata = doc.metadata as { id?: unknown } | undefined;
    const id = typeof metadata?.id === "string" ? metadata.id : "skin";
    const blob = new Blob([JSON.stringify(doc, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${id.replace("/", "-")}.hiveskin.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function continueToSubmit() {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, text);
    router.push("/skins/submit");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section aria-label="Skin editor" className="flex flex-col gap-2">
        <h2 className="font-medium">Skin document</h2>
        <p className="text-sm text-ink-2">
          One JSON document.{" "}
          <code className="font-mono text-xs">spec.theme</code> is exactly the
          v6 theme format, so every existing theme preset is already a valid
          starting point. See the{" "}
          <Link href="/skins/schema" className="text-honey hover:underline">
            schema reference
          </Link>{" "}
          for every field.
        </p>
        <textarea
          value={text}
          onChange={event => setText(event.target.value)}
          spellCheck={false}
          aria-label="Skin JSON"
          className={textareaClasses}
        />
        {parseError && (
          <p role="alert" className="text-sm text-honey">
            Not valid JSON yet: {parseError}
          </p>
        )}
        {digest && (
          <p className="text-xs text-ink-3 font-mono break-all">
            digest {digest}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => parsed && exportDraft(parsed)}
            disabled={!parsed}
            className="border border-line rounded px-3 py-1.5 text-sm text-ink-2 hover:text-ink transition-colors disabled:opacity-50"
          >
            Export .hiveskin.json
          </button>
          <button
            type="button"
            onClick={continueToSubmit}
            disabled={!parsed || issues.length > 0}
            className="bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors disabled:opacity-50"
          >
            Continue to publish
          </button>
        </div>
      </section>

      <section aria-label="Validation" className="flex flex-col gap-2">
        <h2 className="font-medium">Validation</h2>
        {issues.length === 0 && !parseError ? (
          <p className="text-sm text-ink-2">
            Valid so far. The hub re-validates in Go on publish, with the same
            rules plus contrast, asset and sanitiser checks.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {issues.map(issue => (
              <li
                key={`${issue.code}-${issue.path}`}
                className="text-sm border border-line rounded bg-bg-2 px-3 py-2 text-ink-2"
              >
                {formatIssue(issue)}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-ink-3">
          Codes match hive&apos;s skin package, so agents and hivectl print the
          same problems.
        </p>
      </section>
    </div>
  );
}
