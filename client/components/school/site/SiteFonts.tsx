import { Instrument_Sans } from "next/font/google";

/*
 * The school homepage's one English typeface: Instrument Sans, for text and headings alike. It has
 * no Bangla letters, so Bangla falls through to Anek Bangla, as everywhere in the app. Loaded only
 * by the pages that render this (the homepage and the application form); the dashboard keeps its
 * Times New Roman. To change the font, change it here.
 */
const font = Instrument_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], style: ["normal", "italic"], display: "swap" });

/**
 * Sets the font for the whole page while a school site is on it (html:has(.site-home)), so the
 * windows it opens (a notice, the gallery, "Discover our school"), which sit outside the page's
 * own box, get it too.
 */
export function SiteFonts() {
  const family = `${font.style.fontFamily}, var(--font-bangla), ui-sans-serif, system-ui, sans-serif`;
  const css = `
html:has(.site-home) body,
html:has(.site-home) :is(h1, h2, h3, h4, .site-serif) { font-family: ${family}; }
`;
  return <style>{css}</style>;
}