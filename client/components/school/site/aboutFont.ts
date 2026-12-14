import { Instrument_Sans, Lora } from "next/font/google";

// The about section's two faces. Neither has Bangla letters, so Bangla falls through to Anek
// Bangla. Set with style={...}: a class would lose to SiteFonts' page-wide rules.
const display = Lora({ subsets: ["latin"], weight: ["700"], display: "swap", adjustFontFallback: false });
const text = Instrument_Sans({ subsets: ["latin"], weight: ["400", "700"], display: "swap", adjustFontFallback: false });

export const aboutDisplay = { fontFamily: `${display.style.fontFamily}, var(--font-bangla), Georgia, serif` };
export const aboutSans = { fontFamily: `${text.style.fontFamily}, var(--font-bangla), system-ui, sans-serif` };
