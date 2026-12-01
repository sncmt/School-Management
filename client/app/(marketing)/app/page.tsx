import { Check, Download, GraduationCap, QrCode, ShieldAlert, ShieldCheck, Smartphone, Users } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Image from "next/image";
import QRCode from "qrcode";
import type { CSSProperties, ReactNode } from "react";
import logo from "@/assets/sncmt-logo.png";
import s from "@/components/marketing/AppPage.module.css";
import { HP_PAGE } from "@/components/marketing/MarketingHeader";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { ScrollDepth } from "@/components/marketing/ScrollDepth";
import { APP_DOWNLOAD_PATH } from "@/lib/marketing/appRelease";
import { marketingSiteUrl } from "@/lib/tenant";
import { headIn } from "@/lib/marketing/reveal";
import { cn } from "@/lib/utils";

/*
 * The mobile app's download page (sncmt.com/app): until the app is on Google Play, it is
 * installed from the APK published as a GitHub release (lib/marketing/appRelease.ts). The
 * button and the QR code use our own short link, which always leads to the newest one; the
 * app itself offers later updates. Laid out like an app-store page, in the homepage's clay teal
 * (AppPage.module.css): the app with its download beside two phones, what it does for guardians
 * and for teachers, three install steps and a closing download.
 */

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("marketing.app");
  return { title: t("metaTitle"), description: t("subtitle"), alternates: { canonical: "/app" } };
}

const step = (d: number) => ({ "--d": d }) as CSSProperties;
const order = (i: number) => ({ "--i": i }) as CSSProperties;

export default async function AppDownloadPage() {
  const t = await getTranslations("marketing.app");
  // drawn here, on our own server: no outside QR service sees the link
  const qr = await QRCode.toString(marketingSiteUrl(APP_DOWNLOAD_PATH), {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#134e4a", light: "#ffffff" },
  });

  const download = (
    <a href={APP_DOWNLOAD_PATH} className={s.download}>
      <span className={s.dlIcon}>
        <Download aria-hidden strokeWidth={2.2} />
      </span>
      {t("download")}
    </a>
  );

  return (
    <div className="hp-sans">
      {/* ------------------------------------------------ the app, and its download */}
      <section className={cn("hp-hero", s.top)} aria-labelledby="app-title">
        <ScrollDepth />
        <div className={cn(HP_PAGE, s.topGrid)}>
          <div>
            <span style={step(0)} className={cn("hp-rise", s.appIcon)}>
              <Image src={logo} alt="" width={54} height={49} priority />
            </span>
            <h1 id="app-title" style={step(1)} className="hp-rise">
              {t("title")}
            </h1>
            <p style={step(2)} className={cn("hp-rise", s.lead)}>
              {t("subtitle")}
            </p>
            <div style={step(3)} className={cn("hp-rise", s.getRow)}>
              {download}
              <span className={s.req}>
                <ShieldCheck aria-hidden strokeWidth={2} />
                {t("requirement")}
              </span>
            </div>
            {/* for a visitor on a computer: scan with the phone instead */}
            <div style={step(4)} className={cn("hp-rise", s.qr)}>
              <div className={s.qrCode} dangerouslySetInnerHTML={{ __html: qr }} />
              <p>
                <QrCode aria-hidden strokeWidth={2} />
                {t("scan")}
              </p>
            </div>
          </div>

          {/* two phones: the guardian's app, and the teacher's in front, taking the roll */}
          <div className={s.stage} aria-hidden>
            <div className={cn(s.phoneWrap, s.guardian)}>
              <Phone tag={t("phone.guardianTag")} title={t("phone.child")}>
                <div className={cn(s.tile, s.tileOk)}>
                  <small>{t("phone.today")}</small>
                  {t("phone.present")}
                </div>
                <div className={s.tile}>
                  <small>{t("phone.homework")}</small>
                  {t("phone.homeworkText")}
                </div>
                <div className={s.tile}>
                  <small>{t("phone.result")}</small>
                  {t("phone.gpa")}
                </div>
                <div className={s.tile}>
                  {t("phone.fee")}
                  <span className={s.pay}>{t("phone.pay")}</span>
                </div>
              </Phone>
            </div>
            <div className={cn(s.phoneWrap, s.teacher)}>
              <Phone tag={t("phone.teacherTag")} title={t("phone.rollTitle")}>
                {(["s1", "s2", "s3", "s4"] as const).map((key, i) => (
                  <div key={key} className={s.roll}>
                    <span className={s.n}>{i + 1}</span>
                    <span className={s.nm}>{t(`phone.${key}`)}</span>
                    <i className={key === "s3" ? s.a : undefined} />
                  </div>
                ))}
                <div className={s.save}>{t("phone.save")}</div>
              </Phone>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ what's in the app */}
      <section className={cn(s.band, s.bandWhite)} aria-labelledby="in-app">
        <div className={HP_PAGE}>
          <RevealOnScroll className={s.head}>
            <h2 id="in-app" {...headIn(0)}>
              {t("inAppTitle")}
            </h2>
            <p {...headIn(1)}>{t("inAppSubtitle")}</p>
          </RevealOnScroll>
          <RevealOnScroll className={s.who}>
            <div
              data-reveal
              className={cn(s.clay, s.pop)}
              style={{ ...order(0), "--tint": "#D5F5F1", "--ink": "#0F766E" } as CSSProperties}
            >
              <span className={s.blob} aria-hidden>
                <Users strokeWidth={1.9} />
              </span>
              <h3>{t("guardianTitle")}</h3>
              <ul className={s.list}>
                {(["attendance", "homework", "results", "fees", "notices"] as const).map((key) => (
                  <li key={key}>
                    <Check aria-hidden strokeWidth={2.6} />
                    {t(`guardian.${key}`)}
                  </li>
                ))}
              </ul>
            </div>
            <div
              data-reveal
              className={cn(s.clay, s.pop)}
              style={{ ...order(1), "--tint": "#DDEEFF", "--ink": "#2563EB" } as CSSProperties}
            >
              <span className={s.blob} aria-hidden>
                <GraduationCap strokeWidth={1.9} />
              </span>
              <h3>{t("teacherTitle")}</h3>
              <ul className={s.list}>
                {(["attendance", "messages", "alerts"] as const).map((key) => (
                  <li key={key}>
                    <Check aria-hidden strokeWidth={2.6} />
                    {t(`teacher.${key}`)}
                  </li>
                ))}
              </ul>
            </div>
          </RevealOnScroll>
        </div>
      </section>

      {/* ------------------------------------------------ install in three steps */}
      <section className={cn(s.band, s.bandTeal)} aria-labelledby="how">
        <div className={HP_PAGE}>
          <RevealOnScroll className={s.head}>
            <h2 id="how" {...headIn(0)}>
              {t("howTitle")}
            </h2>
          </RevealOnScroll>
          <RevealOnScroll>
            <ol data-reveal className={s.steps}>
              {[
                { Icon: Download, title: t("step1Title"), body: t("step1Body") },
                { Icon: ShieldCheck, title: t("step2Title"), body: t("step2Body") },
                { Icon: Smartphone, title: t("step3Title"), body: t("step3Body") },
              ].map((item, i) => (
                <li key={item.title} data-reveal style={order(i)} className={cn(s.clay, s.step, s.pop)}>
                  <div className={s.stepHead}>
                    <span className={s.num} aria-label={t("stepLabel", { n: i + 1 })}>
                      {i + 1}
                    </span>
                    <item.Icon aria-hidden strokeWidth={1.9} />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </li>
              ))}
            </ol>
            <div data-reveal style={order(3)} className={cn(s.clay, s.note, s.pop)}>
              <ShieldAlert aria-hidden strokeWidth={1.9} />
              <p>{t("playProtect")}</p>
            </div>
          </RevealOnScroll>
        </div>
      </section>

      {/* ------------------------------------------------ download again */}
      <section className={cn(s.band, s.bandWhite)} aria-labelledby="get-app">
        <RevealOnScroll className={HP_PAGE}>
          <div data-reveal className={cn(s.clay, s.cta, s.pop)}>
            <div>
              <h2 id="get-app">{t("ctaTitle")}</h2>
              <p>{t("ctaBody")}</p>
            </div>
            {download}
          </div>
        </RevealOnScroll>
      </section>
    </div>
  );
}

// a phone, drawn: its label above, a title bar, and its tiles
function Phone({ tag, title, children }: { tag: string; title: string; children: ReactNode }) {
  return (
    <div className={s.phone}>
      <span className={s.tag}>
        <Smartphone strokeWidth={2} aria-hidden />
        {tag}
      </span>
      <div className={s.screen}>
        <div className={s.bar}>{title}</div>
        <div className={s.tiles}>{children}</div>
      </div>
    </div>
  );
}
