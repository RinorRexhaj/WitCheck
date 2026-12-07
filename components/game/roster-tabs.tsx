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
      <Tabs.List aria-label="Roster views" className="flex gap-1.5 lg:gap-2">
        {tabs.map((tab) => (
          <Tabs.Trigger
            key={tab.value}
            value={tab.value}
            className="h-11 flex-1 rounded-[10px] border-[1.5px] border-line bg-surface px-2 text-[13px] font-semibold whitespace-nowrap text-ink data-[state=active]:bg-btn data-[state=active]:text-btn-fg lg:flex-none lg:px-[18px] lg:text-sm"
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
