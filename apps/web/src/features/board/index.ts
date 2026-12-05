/**
 * Board: the page, its grid and the Pi-hole Widget. Its public entry point. The parts of the
 * Widget (readings, age line, status mark) are exported for the design preview's sample Widget.
 */
export { Board, ShellBar, type Placement } from "./board";
export { BoardPage } from "./board-page";
export { AgeLine, PiholeWidget, Reading, ReadingValue, Readings, StatusMark } from "./pihole-widget";
export type { Blocking, PiholeWidgetView, Status } from "./view";
