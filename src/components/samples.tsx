"use client";

import * as React from "react";
import { ChevronLeftIcon, ChevronRightIcon, ImagePlusIcon, Trash2Icon } from "lucide-react";
import { getFile, putFile, deleteFile } from "@/lib/files";
import { useStore } from "@/lib/store";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { SampleImage } from "@/lib/types";

/** Resolves an image to a URL: a seeded file, or an upload kept in this browser. */
function useImageUrl(s?: SampleImage) {
  const [made, setMade] = React.useState<{ id: string; url: string } | null>(null);
  const id = s?.id;
  const href = s?.href;
  React.useEffect(() => {
    if (!id || href) return;
    let url: string | null = null;
    let live = true;
    getFile(id).then((b) => {
      if (!b || !live) return;
      url = URL.createObjectURL(b);
      setMade({ id, url });
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, href]);
  if (!s) return null;
  return s.href ?? (made?.id === s.id ? made.url : null);
}

/** Package images, one at a time with arrows, each with its caption, and the event's note underneath. */
export function ImageCarousel({ items, className }: { items?: SampleImage[]; className?: string }) {
  const { state } = useStore();
  const note = state.events[0].imageDisclaimer;
  const [i, setI] = React.useState(0);
  const [zoom, setZoom] = React.useState(false);
  const list = items ?? [];
  const at = list.length ? Math.min(i, list.length - 1) : 0;
  const current = list[at];
  const url = useImageUrl(current);
  if (!current) return null;
  const go = (d: number) => setI((at + d + list.length) % list.length);

  return (
    // Clicks stay inside, so a carousel in a clickable card doesn't open the card.
    <figure className={cn("flex flex-col gap-2", className)} onClick={(e) => e.stopPropagation()}>
      <div className="bg-muted relative aspect-[8/5] overflow-hidden rounded-md border">
        <button type="button" className="block size-full" onClick={() => url && setZoom(true)} aria-label={`Enlarge ${current.caption ?? "image"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url && <img src={url} alt={current.caption ?? ""} className="size-full object-cover" />}
        </button>
        {list.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous image" className="bg-background/90 absolute top-1/2 left-2 -translate-y-1/2 rounded-full border p-1.5 shadow-sm">
              <ChevronLeftIcon className="size-4" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next image" className="bg-background/90 absolute top-1/2 right-2 -translate-y-1/2 rounded-full border p-1.5 shadow-sm">
              <ChevronRightIcon className="size-4" />
            </button>
            <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
              {list.map((s, j) => (
                <button key={s.id} type="button" onClick={() => setI(j)} aria-label={`Image ${j + 1}`} className={cn("size-2 rounded-full border border-white/80", j === at ? "bg-white" : "bg-white/30")} />
              ))}
            </div>
          </>
        )}
      </div>
      {current.caption && <figcaption className="text-sm">{current.caption}</figcaption>}
      {note && <p className="text-muted-foreground text-xs italic">{note}</p>}
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent variant="center" className="sm:max-w-5xl">
          <DialogTitle className="sr-only">{current.caption ?? "Image"}</DialogTitle>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url && <img src={url} alt={current.caption ?? ""} className="w-full rounded-md" />}
          {current.caption && <p className="text-sm">{current.caption}</p>}
        </DialogContent>
      </Dialog>
    </figure>
  );
}

function EditorRow({ s, onCaption, onRemove }: { s: SampleImage; onCaption: (c: string) => void; onRemove: () => void }) {
  const url = useImageUrl(s);
  return (
    <li className="flex items-center gap-3">
      <div className="bg-muted aspect-[8/5] w-28 shrink-0 overflow-hidden rounded border">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url && <img src={url} alt="" className="size-full object-cover" />}
      </div>
      <Input aria-label="Caption" placeholder="Caption (optional)" value={s.caption ?? ""} onChange={(e) => onCaption(e.target.value)} />
      <Button type="button" variant="ghost" size="icon" aria-label="Remove image" onClick={onRemove}>
        <Trash2Icon />
      </Button>
    </li>
  );
}

/** Package editor: add images, caption each one, remove. */
export function SamplesEditor({ value, onChange }: { value: SampleImage[]; onChange: (v: SampleImage[]) => void }) {
  const input = React.useRef<HTMLInputElement>(null);
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">Images</legend>
      <p className="text-muted-foreground text-xs">Mockups or photos from past shows. The note set on the Event tab shows underneath.</p>
      {value.length > 0 && (
        <ul className="space-y-2">
          {value.map((s) => (
            <EditorRow
              key={s.id}
              s={s}
              onCaption={(caption) => onChange(value.map((x) => (x.id === s.id ? { ...x, caption: caption || undefined } : x)))}
              onRemove={() => {
                if (!s.href) deleteFile(s.id);
                onChange(value.filter((x) => x.id !== s.id));
              }}
            />
          ))}
        </ul>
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
            added.push({ id });
          }
          onChange([...value, ...added]);
          e.target.value = "";
        }}
      />
      <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
        <ImagePlusIcon /> Add images
      </Button>
    </fieldset>
  );
}
