"use client";

import * as React from "react";
import { DownloadIcon, ExternalLinkIcon, EyeIcon, FileIcon, LinkIcon, Trash2Icon } from "lucide-react";
import { personName, useStore } from "@/lib/store";
import { getFile } from "@/lib/files";
import { describeContent, formatDateTime } from "@/lib/rules";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Submission } from "@/lib/types";

type Preview = { sub: Submission; url: string | null; mime: string; missing: boolean };

const isImage = (m: string, n: string) => m.startsWith("image/") && !/\.(ai|eps)$/i.test(n) || /\.(png|jpe?g|gif|webp|svg)$/i.test(n);
const isVideo = (m: string, n: string) => m.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(n);
const isPdf = (m: string, n: string) => m === "application/pdf" || /\.pdf$/i.test(n);

/**
 * Every version of a file on an item, newest first. Open previews images, video and PDFs in place and
 * downloads anything else. Delete removes a file sent by mistake.
 */
export function FileList({
  subs,
  canDelete,
  onDelete,
  currentLabel = "Current",
}: {
  subs: Submission[];
  canDelete: (s: Submission) => boolean;
  onDelete: (s: Submission) => void;
  currentLabel?: string | null;
}) {
  const { state } = useStore();
  const [preview, setPreview] = React.useState<Preview | null>(null);
  const ordered = [...subs].reverse();

  React.useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const open = async (sub: Submission) => {
    if (sub.content.kind !== "file") return;
    const blob = await getFile(sub.id);
    const name = sub.content.name;
    if (blob && !isImage(blob.type || sub.content.mime, name) && !isVideo(blob.type || sub.content.mime, name) && !isPdf(blob.type || sub.content.mime, name)) {
      // Not previewable in the browser (PPTX, AI, EPS…): download it.
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    setPreview({ sub, url: blob ? URL.createObjectURL(blob) : null, mime: blob?.type || sub.content.mime, missing: !blob });
  };

  if (ordered.length === 0) return null;

  return (
    <>
      <ul className="divide-y rounded-md border">
        {ordered.map((sub, i) => (
          <li key={sub.id} className="flex items-start gap-2 px-3 py-2 text-sm">
            {sub.content.kind === "link" ? <LinkIcon className="mt-0.5 size-4 shrink-0" /> : <FileIcon className="mt-0.5 size-4 shrink-0" />}
            <div className="min-w-0 flex-1">
              <p className="break-all">
                {describeContent(sub.content)}
                {i === 0 && currentLabel && (
                  <Badge variant="secondary" className="ml-2 align-middle">
                    {currentLabel}
                  </Badge>
                )}
              </p>
              <p className="text-muted-foreground text-xs">
                {personName(state, sub.by)} · {formatDateTime(sub.at)}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              {sub.content.kind === "link" ? (
                <Button variant="ghost" size="sm" asChild>
                  <a href={sub.content.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLinkIcon /> Open
                  </a>
                </Button>
              ) : sub.content.kind === "file" ? (
                <Button variant="ghost" size="sm" onClick={() => open(sub)}>
                  <EyeIcon /> Open
                </Button>
              ) : null}
              {canDelete(sub) && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Delete"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    if (confirm(`Delete ${sub.content.kind === "file" ? sub.content.name : "this link"}? This can't be undone.`)) onDelete(sub);
                  }}
                >
                  <Trash2Icon />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)}>
        <DialogContent variant="center" className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="break-all pr-6">{preview?.sub.content.kind === "file" ? preview.sub.content.name : ""}</DialogTitle>
            <DialogDescription>
              {preview && `${personName(state, preview.sub.by)} · ${formatDateTime(preview.sub.at)}`}
            </DialogDescription>
          </DialogHeader>
          {preview?.missing && (
            <p className="text-muted-foreground rounded-md border border-dashed p-6 text-center text-sm">
              This is a sample file from the demo data, so there&apos;s nothing to show. Files you upload open here.
            </p>
          )}
          {preview?.url && preview.sub.content.kind === "file" && (
            <div className="space-y-3">
              {isImage(preview.mime, preview.sub.content.name) ? (
                // Checkerboard shows transparency, so a white knockout logo is visible.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview.url}
                  alt={preview.sub.content.name}
                  className="mx-auto max-h-[60vh] rounded-md border object-contain"
                  style={{ background: "repeating-conic-gradient(#d4d4d4 0% 25%, #f5f5f5 0% 50%) 50% / 20px 20px" }}
                />
              ) : isVideo(preview.mime, preview.sub.content.name) ? (
                <video src={preview.url} controls className="max-h-[60vh] w-full rounded-md bg-black" />
              ) : (
                <iframe src={preview.url} title={preview.sub.content.name} className="h-[60vh] w-full rounded-md border" />
              )}
              <Button variant="outline" size="sm" asChild>
                <a href={preview.url} download={preview.sub.content.name}>
                  <DownloadIcon /> Download
                </a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
