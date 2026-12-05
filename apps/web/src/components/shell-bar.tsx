import { Button } from "@/components/ui/button";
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
 * brass), who is signed in, and Log out. Plain links: the server gates each page itself.
 */
export function ShellBar({ username, current, onLogout }: { username: string; current: ShellPage; onLogout: () => void }) {
  return (
    <header className="sticky top-0 z-1 flex h-12 items-center gap-8 border-b border-rule bg-ground px-6 narrow:gap-4 narrow:px-4">
      <Lockup />
      <nav className="flex flex-1 gap-6 self-stretch narrow:gap-4" aria-label="Main">
        {PAGES.map(({ page, href, label }) => (
          <a
            key={page}
            href={href}
            aria-current={page === current ? "page" : undefined}
            className="-mb-px flex items-center border-b-2 border-transparent text-label font-medium text-muted no-underline hover:text-ink aria-[current=page]:border-brass aria-[current=page]:text-ink"
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-4 text-label text-muted">
        <span className="narrow:hidden">{copy.shell.signedInAs(username)}</span>
        <Button type="button" variant="quiet" onClick={onLogout}>
          {copy.shell.logout}
        </Button>
      </div>
    </header>
  );
}
