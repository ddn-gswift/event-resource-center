"use client";

import { CheckIcon, DownloadIcon, FileTextIcon, ImageIcon, PresentationIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Experience, SampleImage } from "@/lib/types";
import { ImageCarousel } from "@/components/samples";

/** What the sponsor or speaker gets. Sits above the tasks so it reads first. */
export function Included({ items, title = "What's included", columns = 2, bare = false }: { items: string[]; title?: string; columns?: 1 | 2; bare?: boolean }) {
  if (items.length === 0) return null;
  return (
    <div className={bare ? "h-full" : "bg-sand/60 h-full rounded-lg border p-4"}>
      <h3 className="mb-3 text-sm font-semibold tracking-wide uppercase">{title}</h3>
      <ul className={columns === 2 ? "grid gap-x-6 gap-y-2 sm:grid-cols-2" : "grid gap-y-2"}>
        {items.map((it) => (
          <li key={it} className="flex gap-2 text-sm">
            <CheckIcon className="text-brand mt-0.5 size-4 shrink-0" />
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One box: what's included on the left, images with arrows on the right. On a phone the images sit below. */
export function PackageOverview({ particulars, samples }: { particulars: string[]; samples?: SampleImage[] }) {
  if (!samples?.length) return <Included items={particulars} />;
  return (
    <div className="bg-sand/60 grid overflow-hidden rounded-lg border md:grid-cols-2">
      <div className="p-4">
        <Included items={particulars} columns={1} bare />
      </div>
      <div className="border-t p-4 md:border-t-0 md:border-l">
        <ImageCarousel items={samples} />
      </div>
    </div>
  );
}

/** Task-level guidance, shown on the task it applies to. */
export function TaskGuidelines({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
      {items.map((g) => (
        <li key={g}>{g}</li>
      ))}
    </ul>
  );
}

const ICON = { pdf: FileTextIcon, pptx: PresentationIcon, png: ImageIcon };

/** Speaker guidelines in a popup, with the PDF and templates to download. */
export function SpeakerGuidelinesButton({ activity, size = "sm" }: { activity: Experience; size?: "sm" | "default" }) {
  if (!activity.guidelines.length && !activity.resources?.length) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size={size}>
          <FileTextIcon /> Speaker guidelines
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{activity.name} speaker guidelines</DialogTitle>
          <DialogDescription>{activity.place}</DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-1.5 pl-5 text-sm">
          {activity.guidelines.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
        {!!activity.resources?.length && (
          <div className="space-y-2 border-t pt-4">
            <p className="text-sm font-medium">Downloads</p>
            <ul className="divide-y rounded-md border">
              {activity.resources.map((r) => {
                const Icon = ICON[r.kind];
                return (
                  <li key={r.href}>
                    <a href={r.href} download className="hover:bg-muted/50 flex items-center gap-3 px-3 py-2 text-sm">
                      <Icon className="text-muted-foreground size-4" />
                      <span className="flex-1">{r.label}</span>
                      <DownloadIcon className="text-muted-foreground size-4" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
