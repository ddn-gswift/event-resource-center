"use client";

import * as React from "react";
import { ImagePlusIcon, XIcon } from "lucide-react";
import { getFile, putFile, deleteFile } from "@/lib/files";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { SampleImage } from "@/lib/types";

/** Resolves a sample to a URL: a seeded file, or an upload kept in this browser. */
function useSampleUrl(s: SampleImage) {
  const [url, setUrl] = React.useState<string | null>(s.href ?? null);
  React.useEffect(() => {
    if (s.href) return;
    let made: string | null = null;
    let live = true;
    getFile(s.id).then((b) => {
      if (!b || !live) return;
      made = URL.createObjectURL(b);
      setUrl(made);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [s.id, s.href]);
  return url;
}

function Thumb({ s, onOpen, onRemove }: { s: SampleImage; onOpen: (s: SampleImage, url: string) => void; onRemove?: () => void }) {
  const url = useSampleUrl(s);
  return (
    <figure className="relative w-40 shrink-0">
      <button type="button" className="bg-muted block aspect-[8/5] w-full overflow-hidden rounded-md border" onClick={() => url && onOpen(s, url)} aria-label={`View ${s.label}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url && <img src={url} alt={s.label} className="size-full object-cover" />}
      </button>
      <figcaption className="text-muted-foreground mt-1 truncate text-xs">{s.label}</figcaption>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${s.label}`} className="bg-background absolute top-1 right-1 rounded-full border p-0.5">
          <XIcon className="size-3" />
        </button>
      )}
    </figure>
  );
}

/** Sample images for a package: mockups or photos of what the sponsor gets. */
export function Samples({ items, title = "What it looks like" }: { items?: SampleImage[]; title?: string }) {
  const [open, setOpen] = React.useState<{ s: SampleImage; url: string } | null>(null);
  if (!items?.length) return null;
  return (
    // Samples can sit inside a clickable card. Keep their clicks, and the preview's, to themselves.
    <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
      <p className="text-sm font-medium">{title}</p>
      <div className="flex flex-wrap gap-3">
        {items.map((s) => (
          <Thumb key={s.id} s={s} onOpen={(s, url) => setOpen({ s, url })} />
        ))}
      </div>
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{open?.s.label}</DialogTitle>
          </DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {open && <img src={open.url} alt={open.s.label} className="w-full rounded-md" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Editing samples in the package editor: add images, rename, remove. */
export function SamplesEditor({ value, onChange }: { value: SampleImage[]; onChange: (v: SampleImage[]) => void }) {
  const input = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState<{ s: SampleImage; url: string } | null>(null);
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Sample images</legend>
      <p className="text-muted-foreground text-xs">Mockups or photos from past shows. Sponsors see these with what&apos;s included. JPG, PNG or WebP.</p>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {value.map((s) => (
            <Thumb
              key={s.id}
              s={s}
              onOpen={(s, url) => setOpen({ s, url })}
              onRemove={() => {
                if (!s.href) deleteFile(s.id);
                onChange(value.filter((x) => x.id !== s.id));
              }}
            />
          ))}
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        hidden
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          const added: SampleImage[] = [];
          for (const f of files) {
            const id = `smp_${Math.random().toString(36).slice(2, 9)}`;
            await putFile(id, f);
            added.push({ id, label: f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") });
          }
          onChange([...value, ...added]);
          e.target.value = "";
        }}
      />
      <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
        <ImagePlusIcon /> Add images
      </Button>
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{open?.s.label}</DialogTitle>
          </DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {open && <img src={open.url} alt={open.s.label} className="w-full rounded-md" />}
        </DialogContent>
      </Dialog>
    </fieldset>
  );
}
