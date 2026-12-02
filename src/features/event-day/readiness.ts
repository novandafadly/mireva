export type EventDayReadinessInput = {
  sessionCount: number;
  rundownCount: number;
  guestCount: number;
  invitationPublished: boolean;
  activeCrewLinks: number;
  overduePayments: number;
};

export type ReadinessCheckItem = {
  key: "sessions" | "rundown" | "guests" | "invitation" | "crew" | "payments";
  ready: boolean;
  count: number;
};

export type EventDayReadinessReport = {
  readyCount: number;
  totalCount: number;
  percent: number;
  items: ReadinessCheckItem[];
};

export function computeEventDayReadiness(input: EventDayReadinessInput): EventDayReadinessReport {
  const items: ReadinessCheckItem[] = [
    { key: "sessions", ready: input.sessionCount > 0, count: input.sessionCount },
    { key: "rundown", ready: input.rundownCount > 0, count: input.rundownCount },
    { key: "guests", ready: input.guestCount > 0, count: input.guestCount },
    {
      key: "invitation",
      ready: input.invitationPublished,
      count: input.invitationPublished ? 1 : 0,
    },
    { key: "crew", ready: input.activeCrewLinks > 0, count: input.activeCrewLinks },
    { key: "payments", ready: input.overduePayments === 0, count: input.overduePayments },
  ];

  const readyCount = items.filter((item) => item.ready).length;
  const totalCount = items.length;
  const percent = Math.round((readyCount / totalCount) * 100);

  return { readyCount, totalCount, percent, items };
}
