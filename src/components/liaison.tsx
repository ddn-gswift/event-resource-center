"use client";

import { MailIcon, PhoneIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { NativeSelect } from "@/components/ui/native-select";
import type { Participant } from "@/lib/types";

/** Who at DDN they go to with questions, with ways to reach them. */
export function LiaisonContact({ person, label = "Your DDN contact" }: { person?: Participant; label?: string }) {
  if (!person) return null;
  return (
    <div className="space-y-1 text-sm">
      <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</p>
      <p className="font-medium">
        {person.name}
        {person.title && <span className="text-muted-foreground font-normal">, {person.title}</span>}
      </p>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <a href={`mailto:${person.email}`} className="inline-flex items-center gap-1.5 underline-offset-2 hover:underline">
          <MailIcon className="size-3.5" /> {person.email}
        </a>
        {person.phone && (
          <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 underline-offset-2 hover:underline">
            <PhoneIcon className="size-3.5" /> {person.phone}
          </a>
        )}
      </div>
    </div>
  );
}

/** Admin: pick a liaison. An empty value means the default. */
export function LiaisonPicker({ value, defaultPerson, onChange, id }: { value?: string; defaultPerson?: Participant; onChange: (id?: string) => void; id: string }) {
  const { state } = useStore();
  const admins = state.participants.filter((p) => p.role === "admin");
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
        DDN liaison
      </label>
      <NativeSelect id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">{defaultPerson ? `${defaultPerson.name} (default)` : "No liaison"}</option>
        {admins.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
