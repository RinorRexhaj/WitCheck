"use client";

import { Tabs } from "radix-ui";
import type { ReactNode } from "react";

type RosterTabsProps = {
  tabs: { value: string; label: string; content: ReactNode }[];
};

/** Accessible tabs (Radix): arrow keys move between tabs. */
export function RosterTabs({ tabs }: RosterTabsProps) {
  const first = tabs[0]?.value;
  return (
    <Tabs.Root defaultValue={first} className="flex flex-col gap-4">
      <Tabs.List aria-label="Roster views" className="flex gap-1">
        {tabs.map((tab) => (
          <Tabs.Trigger
            key={tab.value}
            value={tab.value}
            className="min-h-11 flex-1 keycap rounded-card bg-surface px-3 text-small font-semibold whitespace-nowrap text-ink hover:bg-chip data-[state=active]:border-btn data-[state=active]:bg-btn data-[state=active]:text-btn-fg sm:flex-none sm:px-4"
          >
            {tab.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((tab) => (
        <Tabs.Content key={tab.value} value={tab.value}>
          {tab.content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
