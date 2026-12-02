// Renders every app icon from one picture, mobile/store/logo.png (the logo on white):
//   - the adaptive launcher icon's layers (Android 8+): the logo with the white made
//     see-through, on a white background; and the monochrome layer for themed icons (13+)
//   - the launcher PNGs for Android 7.0-7.1: the logo on a white rounded square
//   - the push notification's status bar icon: the logo as a white silhouette
//   - the logo the app itself shows (splash, language, school code): assets/brand/logo.png
//   - the Play Store icon and feature graphic
// Run from the repo root after changing the logo: node mobile/store/make-icons.mjs
// (uses the server's sharp)
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sharp = createRequire(join(here, "../../server/package.json"))("sharp");
const res = join(here, "../android/app/src/main/res");
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

/* The logo cut to its edges, as raw RGB. */
const trimmed = await sharp(join(here, "logo.png")).flatten({ background: "#ffffff" }).trim({ threshold: 40 }).raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = trimmed.info;
const rgb = trimmed.data;

/* The logo with the white taken out ("colour to alpha"): over white it looks exactly as drawn. */
const clear = Buffer.alloc(W * H * 4);
/* The logo as one solid shape (themed icon, notification): `color` where drawn, see-through elsewhere. */
const silhouette = (color) => {
  const out = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const min = Math.min(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
    out[i * 4] = color;
    out[i * 4 + 1] = color;
    out[i * 4 + 2] = color;
    // the mint (its lowest channel ~52) counts as fully drawn; the anti-aliased edges fade
    out[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, (250 - min) / 150)) * 255);
  }
  return out;
};
for (let i = 0; i < W * H; i++) {
  const [r, g, b] = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
  const a = Math.max(255 - r, 255 - g, 255 - b) / 255;
  const back = (p) => (a === 0 ? 255 : Math.round(255 - (255 - p) / a));
  clear[i * 4] = back(r);
  clear[i * 4 + 1] = back(g);
  clear[i * 4 + 2] = back(b);
  clear[i * 4 + 3] = Math.round(a * 255);
}
const raw = (data) => ({ raw: { width: W, height: H, channels: 4 } , data });
const clearLogo = raw(clear);
const blackLogo = raw(silhouette(0));
const whiteLogo = raw(silhouette(255));

/* A square of `size` with the logo `share` of its width in the middle, on `background`. */
const square = async (logo, size, share, background = { r: 0, g: 0, b: 0, alpha: 0 }, radius = 0) => {
  const w = Math.round(size * share);
  const h = Math.round((w * H) / W);
  const art = await sharp(logo.data, logo).resize(w, h).png().toBuffer();
  let canvas = sharp({ create: { width: size, height: size, channels: 4, background } });
  canvas = canvas.composite([{ input: art, left: Math.round((size - w) / 2), top: Math.round((size - h) / 2) }]);
  if (radius > 0) {
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`);
    canvas = sharp(await canvas.png().toBuffer()).composite([{ input: mask, blend: "dest-in" }]);
  }
  return canvas.png();
};
const white = { r: 255, g: 255, b: 255, alpha: 1 };

for (const [density, k] of Object.entries(densities)) {
  const mipmap = join(res, `mipmap-${density}`);
  const drawable = join(res, `drawable-${density}`);
  mkdirSync(mipmap, { recursive: true });
  mkdirSync(drawable, { recursive: true });
  // adaptive layers: 108 dp, of which the launcher may show only the middle 66 dp
  await (await square(clearLogo, 108 * k, 0.58)).toFile(join(mipmap, "ic_launcher_foreground.png"));
  await (await square(blackLogo, 108 * k, 0.58)).toFile(join(mipmap, "ic_launcher_monochrome.png"));
  // Android 7: a 48 dp icon, the logo on a white rounded square
  await (await square(clearLogo, 48 * k, 0.74, white, 48 * k * 0.22)).toFile(join(mipmap, "ic_launcher.png"));
  // the status bar: 24 dp, white only
  await (await square(whiteLogo, 24 * k, 0.92)).toFile(join(drawable, "ic_notification.png"));
}

// the app's own screens (a white tile around it is drawn by the app)
mkdirSync(join(here, "../assets/brand"), { recursive: true });
await (await square(clearLogo, 512, 0.96)).toFile(join(here, "../assets/brand/logo.png"));

// Play Store: a 512 x 512 icon (Play rounds it itself) and a 1024 x 500 feature graphic
await (await square(clearLogo, 512, 0.72, white)).toFile(join(here, "play-icon-512.png"));
const art = await sharp(clearLogo.data, clearLogo).resize({ height: 300 }).png().toBuffer();
const artWidth = (await sharp(art).metadata()).width;
await sharp({ create: { width: 1024, height: 500, channels: 4, background: white } })
  .composite([{ input: art, left: Math.round((1024 - artWidth) / 2), top: 100 }])
  .png()
  .toFile(join(here, "play-feature-graphic.png"));

console.log("icons written");
