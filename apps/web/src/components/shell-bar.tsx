import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { copy } from "../lib/copy";
import { Lockup } from "./lockup";

/** Pages a signed-in owner moves between from the top bar. */
export type ShellPage = "board" | "instances" | "activity";

const PAGES: { page: ShellPage; href: string; label: string }[] = [
  { page: "board", href: "/", label: copy.shell.navBoard },
  { page: "instances", href: "/instances", label: copy.shell.navInstances },
  { page: "activity", href: "/activity", label: copy.shell.navActivity },
];

/**
 * The top bar of every signed-in page: lockup, the main nav (the current page underlined in
 * brass and marked aria-current), who is signed in, and Log out. One row on wide screens; on
 * phones two rows, placed by the grid only so the keyboard order stays lockup → nav → Log out:
 * the lockup and Log out, then the nav under a hairline. Plain links: the server gates each page.
 */
export function ShellBar({ username, current, onLogout }: { username: string; current: ShellPage; onLogout: () => void }) {
  return (
    <header
      className={cn(
        "sticky top-0 z-1 grid h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-8 border-b border-rule bg-ground px-6",
        "narrow:h-auto narrow:grid-cols-[minmax(0,1fr)_auto] narrow:grid-rows-[3rem_2.5rem] narrow:gap-x-4 narrow:px-4",
      )}
    >
      <div className="whitespace-nowrap narrow:col-start-1 narrow:row-start-1">
        <Lockup />
      </div>
      <nav
        className={cn(
          "flex gap-6 self-stretch",
          // Phones: its own row under a hairline; labels never wrap, and a row too long scrolls sideways.
          "narrow:col-span-2 narrow:row-start-2 narrow:-mx-4 narrow:gap-1 narrow:overflow-x-auto narrow:border-t narrow:border-rule narrow:px-2 narrow:[scrollbar-width:thin]",
        )}
        aria-label="Main"
      >
        {PAGES.map(({ page, href, label }) => (
          <a
            key={page}
            href={href}
            aria-current={page === current ? "page" : undefined}
            className={cn(
              "-mb-px flex flex-none items-center border-b-2 border-transparent text-label font-medium whitespace-nowrap text-muted no-underline hover:text-ink",
              "aria-[current=page]:border-brass aria-[current=page]:text-ink",
              // Inside a row that can scroll, the focus ring is drawn inside the link so it isn't clipped;
              // the link's side padding keeps the ring off its label (the row's gap and padding give it back).
              "narrow:mb-0 narrow:px-2 narrow:focus-visible:outline-offset-[-2px]",
            )}
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-4 text-label whitespace-nowrap text-muted narrow:col-start-2 narrow:row-start-1">
        <span className="narrow:hidden">{copy.shell.signedInAs(username)}</span>
        <Button type="button" variant="quiet" onClick={onLogout}>
          {copy.shell.logout}
        </Button>
      </div>
    </header>
  );
}
