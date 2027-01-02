"use client";

import { Copy, Link2, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { shareText, type ShareInput } from "@/lib/share";
import { reportShare } from "@/lib/share-report";

const noSubscribe = () => () => {};

/** Share, copy the text or copy the link, with words for what happened. */
function useShare(input: ShareInput, sharePath: string | null) {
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

  return { text, canShare, status, share, copy, copyLink };
}

/** One button for the home page: the share sheet, or a copy without one. */
export function ShareButton({
  input,
  sharePath,
}: {
  input: ShareInput;
  sharePath: string | null;
}) {
  const { canShare, status, share, copy } = useShare(input, sharePath);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p role="status" className="text-small text-muted empty:hidden">
        {status}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void (canShare ? share() : copy())}
      >
        <Share2 aria-hidden size={18} />
        Share score
      </Button>
    </div>
  );
}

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
  const { text, canShare, status, share, copy, copyLink } = useShare(
    input,
    sharePath,
  );

  return (
    <div className="flex flex-col gap-2.5">
      {showText ? (
        <section
          aria-labelledby="text-version"
          className="flex flex-col gap-1.5"
        >
          <h2 id="text-version" className="eyebrow">
            Text version (no spoilers)
          </h2>
          <pre className="rounded-card border border-line bg-sunken p-3 font-mono text-eyebrow leading-relaxed whitespace-pre-wrap">
            {text}
          </pre>
        </section>
      ) : null}
      <div className="flex flex-wrap gap-3 *:flex-[1_1_130px]">
        {canShare ? (
          <Button type="button" onClick={() => void share()}>
            <Share2 aria-hidden size={18} />
            Share
          </Button>
        ) : null}
        <Button
          type="button"
          variant={canShare ? "outline" : "default"}
          onClick={() => void copy()}
        >
          <Copy aria-hidden size={18} />
          Copy text
        </Button>
        {showCopyLink && sharePath ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void copyLink()}
          >
            <Link2 aria-hidden size={18} />
            Copy link
          </Button>
        ) : null}
      </div>
      <p role="status" className="text-small text-muted empty:hidden">
        {status}
      </p>
    </div>
  );
}
