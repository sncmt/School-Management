import type { CSSProperties, ReactNode } from "react";
import type messages from "@/messages/en.json";

type Groups = (typeof messages)["marketing"]["features"]["groups"];
export type AreaId = keyof Groups;
// each card's three ticked lines: marketing.features.groups.<id>.items.a/b/c
export const ITEM_KEYS = ["a", "b", "c"] as const;

// the four soft colours the cards take in turn: the tint behind the icon and the ink of its strokes
const GREEN = { ink: "#0f7a5a", tint: "#d9f3e8" };
const AMBER = { ink: "#b8741a", tint: "#fdeccb" };
const BLUE = { ink: "#2563c9", tint: "#dbe8fc" };
const VIOLET = { ink: "#8a3fc2", tint: "#eddcfa" };

/*
 * Every feature area (marketing.features.groups.*), in order, with its line icon (drawn on a 24×24
 * grid, stroked in the card's ink) and its colours. The homepage shows the ones marked `home`; the
 * features page shows them all, each with its id as an anchor (/features#fees).
 */
export const FEATURE_AREAS: { id: AreaId; icon: ReactNode; ink: string; tint: string; home?: boolean }[] = [
  { id: "attendance", ...GREEN, home: true, icon: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4h6v3H9zM9 14l2 2 4-4" /></> },
  { id: "fees", ...AMBER, home: true, icon: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></> },
  { id: "exams", ...BLUE, home: true, icon: <><circle cx="12" cy="9" r="5" /><path d="M9 13.5L8 21l4-2 4 2-1-7.5" /></> },
  { id: "students", ...GREEN, home: true, icon: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 4.5a3.5 3.5 0 010 7M18 14c2.2.7 3.5 2.7 3.5 5" /></> },
  { id: "sms", ...VIOLET, home: true, icon: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></> },
  { id: "routine", ...AMBER, home: true, icon: <><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z" /><path d="M12 6v13" /></> },
  { id: "calendar", ...BLUE, icon: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></> },
  { id: "transport", ...GREEN, icon: <><rect x="4" y="4" width="16" height="13" rx="2" /><path d="M4 11h16M7 20v-3M17 20v-3" /></> },
  { id: "library", ...VIOLET, icon: <path d="M5 4h4v16H5zM11 4h4v16h-4zM17 6l3 .8-3 13z" /> },
  { id: "idCards", ...AMBER, icon: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.5-2 5.5-2 6 0M14 10h4M14 13h3" /></> },
  { id: "reports", ...BLUE, icon: <path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8" /> },
  { id: "notices", ...GREEN, icon: <path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0" /> },
  { id: "app", ...VIOLET, icon: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></> },
  { id: "security", ...AMBER, icon: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M9 12l2 2 4-4" /></> },
  { id: "website", ...BLUE, icon: <path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6" /> },
];

export const HOME_AREAS = FEATURE_AREAS.filter((area) => area.home);

// a card's colours and its place in the entrance stagger, as the CSS variables its styles read
export const areaColours = (area: { tint: string; ink: string }, i: number) => ({ "--tint": area.tint, "--ink": area.ink, "--i": i }) as CSSProperties;
