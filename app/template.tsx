import { ViewTransition } from "react";

/**
 * A short fade-in when you move to another page (app/globals.css; none under
 * reduced motion, and a plain cut without browser support). Only on entering:
 * a page that streams in its content, or the next round, must not fade a
 * second time. A template, unlike the layout, remounts on navigation.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page" exit="none" update="none" share="none">
      {children}
    </ViewTransition>
  );
}
