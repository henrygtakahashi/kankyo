/**
 * Board: the page, its grid and its Widgets, each drawn from its Data points' Displays, with
 * Pi-hole's Actions row. Its public entry point. The parts of a Widget (readings, age line, status
 * mark) are exported for the design preview's sample Widget;
 * the status mark and the age words also show the live Status on the Instance pages.
 */
export { Board, type Placement } from "./board";
export { BoardPage } from "./board-page";
export { loadBoard } from "./board-api";
export { LiveBoard, type BoardActions } from "./live-board";
export { formatAge, formatAgeSpoken, formatClock } from "./format";
export { AgeLine, type AgeLineView } from "./age-line";
export { Reading, ReadingValue, Readings } from "./displays";
export { PiholeActions } from "./pihole-actions";
export { StatusMark } from "./status-mark";
export { Widget } from "./widget";
export type { Status } from "./view";
