/**
 * Board: the page, its grid and the Pi-hole Widget. Its public entry point. The parts of the
 * Widget (readings, age line, status mark) are exported for the design preview's sample Widget;
 * the status mark and the age words also show the live Status on the Instance pages.
 */
export { Board, type Placement } from "./board";
export { BoardPage } from "./board-page";
export { loadBoard } from "./board-api";
export { LiveBoard, type BoardActions } from "./live-board";
export { formatAge, formatAgeSpoken, formatClock } from "./format";
export { AgeLine, PiholeWidget, Reading, ReadingValue, Readings, StatusMark } from "./pihole-widget";
export type { Blocking, PiholeWidgetView, Status } from "./view";
