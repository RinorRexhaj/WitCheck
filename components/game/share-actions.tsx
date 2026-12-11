"use client";

import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { shareText, type ShareInput } from "@/lib/share";
import { reportShare } from "@/lib/share-report";

const noSubscribe = () => () => {};

/**
 * The text version, a native Share button where the device has one (one tap
 * on phones), and Copy text. The link is the page's own origin (empty during
 * server rendering) plus the public share page.
 */
export function ShareActions({
  input,
  sharePath,
  showText = true,
  showCopyLink = false,
}: {
  input: ShareInput;
  /** The public share page, e.g. `/s/Ab3dE6gH9k`; the site root without one. */
  sharePath: string | null;
  showText?: boolean;
  /** Also offer "Copy link" (the share page URL alone). */
  showCopyLink?: boolean;
}) {
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => "",
  );
  const canShare = useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
  const [status, setStatus] = useState("");
  const text = shareText(input, origin && `${origin}${sharePath ?? ""}`);

  async function share() {
    try {
      await navigator.share({ text });
      setStatus("");
      reportShare("native");
    } catch (error) {
      // Closing the share sheet is not an error.
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copy();
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${origin}${sharePath ?? ""}`);
      setStatus("Link copied.");
      reportShare("copy_link");
    } catch {
      setStatus("Could not copy the link.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied. Paste it anywhere.");
      reportShare("copy_text");
    } catch {
      setStatus("Could not copy. Select the text and copy it instead.");
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      {showText ? (
        <section
          aria-labelledby="text-version"
          className="flex flex-col gap-1.5"
        >
          <h2
            id="text-version"
            className="text-eyebrow font-semibold tracking-[0.08em] text-muted uppercase"
          >
            Text version (no spoilers)
          </h2>
          <pre className="rounded-tile border border-dashed border-dash bg-surface p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
            {text}
          </pre>
        </section>
      ) : null}
      {canShare ? (
        <div className="grid grid-cols-2 gap-2.5">
          <Button type="button" onClick={() => void share()}>
            Share
          </Button>
          <Button type="button" variant="outline" onClick={() => void copy()}>
            Copy text
          </Button>
        </div>
      ) : (
        <Button type="button" onClick={() => void copy()}>
          Copy text
        </Button>
      )}
      {showCopyLink && sharePath ? (
        <Button type="button" variant="outline" onClick={() => void copyLink()}>
          Copy link
        </Button>
      ) : null}
      <p role="status" className="min-h-5 text-center text-small text-muted">
        {status}
      </p>
    </div>
  );
}
