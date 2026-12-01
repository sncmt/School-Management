import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/*
 * A section heading's part (its title, its line, a control under them) that rises in as the heading
 * comes into view, after the parts before it (--i): spread it on each part inside a RevealOnScroll.
 * The motion is .hp-head-in in globals.css; without scripts or with less motion they are simply there.
 */
export const headIn = (i: number, className?: string) => ({
  "data-reveal": "",
  className: cn("hp-head-in", className),
  style: { "--i": i } as CSSProperties,
});
