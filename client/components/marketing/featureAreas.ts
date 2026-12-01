import { Award, Banknote, Bell, ClipboardCheck, Globe, Users, type LucideIcon } from "lucide-react";
import type messages from "@/messages/en.json";

type Groups = (typeof messages)["marketing"]["features"]["groups"];
export type AreaId = keyof Groups;
// one feature's words on the features page: "groups.fees.items.online"
export type AreaItem = { [G in AreaId]: `groups.${G}.items.${keyof Groups[G]["items"] & string}` }[AreaId];

/*
 * The six parts of the school the features are grouped by (marketing.features.groups.*), in order,
 * each with its icon and its own soft colour: the tint behind its icon, and the ink of its strokes.
 * The homepage's cards and the features page both read them; the id is the area's anchor there.
 */
export const FEATURE_AREAS: { id: AreaId; Icon: LucideIcon; tint: string; ink: string; items: AreaItem[] }[] = [
  {
    id: "attendance",
    Icon: ClipboardCheck,
    tint: "#D9F7EC",
    ink: "#0E8A63",
    items: ["groups.attendance.items.class", "groups.attendance.items.devices", "groups.attendance.items.staff", "groups.attendance.items.sms"],
  },
  {
    id: "fees",
    Icon: Banknote,
    tint: "#FFF0CC",
    ink: "#B7791F",
    items: ["groups.fees.items.setup", "groups.fees.items.counter", "groups.fees.items.online", "groups.fees.items.accounts"],
  },
  {
    id: "exams",
    Icon: Award,
    tint: "#DDEEFF",
    ink: "#2563EB",
    items: ["groups.exams.items.routine", "groups.exams.items.admit", "groups.exams.items.gpa", "groups.exams.items.cards"],
  },
  {
    id: "students",
    Icon: Users,
    tint: "#D5F5F1",
    ink: "#0F766E",
    items: ["groups.students.items.admission", "groups.students.items.classes", "groups.students.items.promotion", "groups.students.items.idCards"],
  },
  {
    id: "messages",
    Icon: Bell,
    tint: "#FFE3E8",
    ink: "#E11D48",
    items: ["groups.messages.items.notices", "groups.messages.items.sms", "groups.messages.items.homework", "groups.messages.items.push"],
  },
  {
    id: "online",
    Icon: Globe,
    tint: "#ECE6FF",
    ink: "#7C3AED",
    items: ["groups.online.items.website", "groups.online.items.pages", "groups.online.items.app", "groups.online.items.bangla"],
  },
];

// a card's colours, as the CSS variables its styles read
export const areaColours = (area: { tint: string; ink: string }, i: number) => ({ "--tint": area.tint, "--ink": area.ink, "--i": i }) as React.CSSProperties;
