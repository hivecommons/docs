"use client";

// Install panel for the skin detail page (hivecommons/docs#838): verified
// install onto one hive, the bundle digest to check against, the signed
// bundle download, and the release-channel/update story. Installs always go
// through the spoke's own confirm screen, where the owner sees the manifest,
// tier and diff before anything applies (RFC hivecommons/hive#22969 §10).

import { useState } from "react";

import { skinBundleUrl } from "@/lib/skins/hub";
import { installUrl, shortDigest } from "@/lib/skins/install";
import type { SkinVersion } from "@/lib/skins/types";

const inputClasses =
  "bg-bg-2 border border-line rounded px-2 py-1.5 text-sm text-ink w-64";

export function InstallPanel({
  id,
  version,
  autoUpdateNote,
}: {
  id: string;
  version: SkinVersion;
  autoUpdateNote: string;
}) {
  const [hiveUrl, setHiveUrl] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  function openInstall() {
    const url = hiveUrl.trim();
    if (!/^https?:\/\/.+/.test(url)) {
      setError("Enter your hive's URL, for example https://hive.example.com");
      return;
    }
    setError("");
    window.open(installUrl(url, id, version.version), "_blank", "noopener");
  }

  async function copyDigest() {
    try {
      await navigator.clipboard.writeText(version.digest);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-label={`Install ${id}`}
      className="border border-line rounded-lg bg-bg-2 p-4 flex flex-col gap-4"
    >
      <div>
        <h2 className="font-medium">Install on my hive</h2>
        <p className="text-sm text-ink-2 mt-1">
          Enter your hive&apos;s URL. The spoke opens a confirm screen with the
          manifest, tier and a diff; nothing applies without the owner.
        </p>
        <div className="flex flex-wrap gap-2 mt-2">
          <input
            type="url"
            value={hiveUrl}
            onChange={event => setHiveUrl(event.target.value)}
            placeholder="https://hive.example.com"
            aria-label="Hive URL"
            className={inputClasses}
          />
          <button
            type="button"
            onClick={openInstall}
            className="bg-honey text-honey-ink rounded px-3 py-1.5 text-sm font-medium hover:bg-honey-deep transition-colors"
          >
            Install {id}@{version.version}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-honey mt-1">
            {error}
          </p>
        )}
      </div>

      <div>
        <h3 className="text-sm font-medium">Verified install</h3>
        <p className="text-sm text-ink-2 mt-1">
          The hub signs the bundle; the spoke verifies this digest before the
          skin applies. Compare it after any manual download:
        </p>
        <div className="flex items-center gap-2 mt-1">
          <code className="font-mono text-xs bg-bg-3 rounded px-2 py-1 break-all">
            {version.digest}
          </code>
          <button
            type="button"
            onClick={copyDigest}
            className="border border-line rounded px-2 py-1 text-xs text-ink-2 hover:text-ink transition-colors"
          >
            {copied ? "Copied" : `Copy ${shortDigest(version.digest)}`}
          </button>
        </div>
        <a
          href={skinBundleUrl(id, version.version)}
          className="inline-block text-sm text-honey hover:underline mt-2"
          download
        >
          Download signed bundle (.hiveskin.json)
        </a>
      </div>

      <div>
        <h3 className="text-sm font-medium">Channel and updates</h3>
        <p className="text-sm text-ink-2 mt-1">
          This version is on the <strong>{version.channel}</strong> channel.{" "}
          {autoUpdateNote} Spokes on <code>auto_update: patch</code> follow
          patch releases automatically; minors and majors always ask. The hub
          notifies spokes of updates through the heartbeat{" "}
          <code>skin_updates</code> callback, so firewalled hives update without
          inbound connections.
        </p>
      </div>
    </section>
  );
}
