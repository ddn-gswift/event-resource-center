"use client";

import { CheckIcon, DownloadIcon, FileTextIcon, ImageIcon, PresentationIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Activity } from "@/lib/types";

/** What the sponsor or speaker gets. Sits above the tasks so it reads first. */
export function Included({ items, title = "What's included" }: { items: string[]; title?: string }) {
  if (items.length === 0) return null;
  return (
    <div className="bg-muted/50 rounded-lg border p-4">
      <p className="mb-2 text-sm font-semibold">{title}</p>
      <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {items.map((it) => (
          <li key={it} className="flex gap-2 text-sm">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <span>{it}</span>
          </li>
        ))}
      </ul>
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
export function SpeakerGuidelinesButton({ activity, size = "sm" }: { activity: Activity; size?: "sm" | "default" }) {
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
