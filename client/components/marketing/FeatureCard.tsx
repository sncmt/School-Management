import { getTranslations } from "next-intl/server";
import s from "./FeatureCard.module.css";
import { ITEM_KEYS, areaColours, type FEATURE_AREAS } from "./featureAreas";

/*
 * One feature card, as on both the homepage and the features page: the icon on its tint, the area's
 * name, a headline, one line and three ticked points, all centred. With `anchor` the card carries
 * the area's id, so /features#fees lands on it.
 */
export async function FeatureCard({ area, index, anchor = false }: { area: (typeof FEATURE_AREAS)[number]; index: number; anchor?: boolean }) {
  const t = await getTranslations("marketing.features");
  return (
    <article id={anchor ? area.id : undefined} data-reveal className={s.card} style={areaColours(area, index % 3)}>
      <span className={s.icon} aria-hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          {area.icon}
        </svg>
      </span>
      <p className={s.tag}>{t(`groups.${area.id}.title`)}</p>
      <h3>{t(`groups.${area.id}.headline`)}</h3>
      <p className={s.body}>{t(`groups.${area.id}.body`)}</p>
      <ul>
        {ITEM_KEYS.map((k) => (
          <li key={k}>{t(`groups.${area.id}.items.${k}`)}</li>
        ))}
      </ul>
    </article>
  );
}
