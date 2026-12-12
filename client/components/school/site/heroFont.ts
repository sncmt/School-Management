import { Playfair_Display } from "next/font/google";

// The display type of the header's name and the hero's title. No Bangla letters, so Bangla falls
// through to Anek Bangla. Set with style={heroSerif}: a class would lose to SiteFonts' heading rule.
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["600", "700"], display: "swap", adjustFontFallback: false });

export const heroSerif = { fontFamily: `${playfair.style.fontFamily}, var(--font-bangla), Georgia, serif` };
