"use client";

import { useStore } from "@/lib/store";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatTime } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { Participant } from "@/lib/types";

/** The running order for a speaker's own location, on the days they speak. Nothing else on the show. */
export function SpeakerAgenda({ viewer }: { viewer: Participant }) {
  const { state } = useStore();
  const mine = state.sessions.filter((s) => s.speakerIds.includes(viewer.id));
  const activityIds = [...new Set(mine.map((s) => s.activityId))];
  if (activityIds.length === 0) return null;

  return (
    <>
      {activityIds.map((aid) => {
        const act = state.activities.find((a) => a.id === aid)!;
        const days = [...new Set(mine.filter((s) => s.activityId === aid).map((s) => s.date))].sort();
        return (
          <Card key={aid}>
            <CardHeader>
              <CardTitle className="text-xl">{act.name} agenda</CardTitle>
              <CardDescription>
                Who&apos;s on {days.length > 1 ? "the days you're" : "the day you're"} speaking. Times are {state.events[0].timezoneLabel}.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {days.map((day) => (
                <div key={day}>
                  <p className="text-muted-foreground mb-2 text-sm font-medium">{formatDate(day, { weekday: "long", month: "long", day: "numeric" })}</p>
                  <ol className="divide-y rounded-md border">
                    {state.sessions
                      .filter((s) => s.activityId === aid && s.date === day)
                      .sort((a, b) => a.start.localeCompare(b.start))
                      .map((s) => {
                        const isMine = s.speakerIds.includes(viewer.id);
                        return (
                          <li key={s.id} className={cn("grid gap-x-4 px-3 py-2 text-sm sm:grid-cols-[9rem_1fr]", isMine && "bg-primary/5")}>
                            <span className="tabular-nums">
                              {formatTime(s.start)} to {formatTime(s.end)}
                            </span>
                            <span>
                              <span className={cn(isMine && "font-semibold")}>{s.title}</span>
                              <span className="text-muted-foreground">
                                {" "}
                                · {s.speakerIds.map((id) => state.participants.find((p) => p.id === id)?.name).join(", ")}
                              </span>
                              {isMine && (
                                <Badge variant="secondary" className="ml-2">
                                  You
                                </Badge>
                              )}
                            </span>
                          </li>
                        );
                      })}
                  </ol>
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
