/*
 * A taka amount in words, as payslips and vouchers print it, in the Bangladeshi system
 * (thousand, lakh, crore):
 *   22500    -> "Twenty-two thousand five hundred taka only"  /  "বাইশ হাজার পাঁচশত টাকা মাত্র"
 *   1250.50  -> "One thousand two hundred fifty taka and fifty paisa only"
 */

const EN_ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

// Bangla numbers below a hundred are each their own word
const BN_0_99 = (
  "শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় " +
  "দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ " +
  "বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ ঊনত্রিশ " +
  "ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ " +
  "চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ " +
  "পঞ্চাশ একান্ন বায়ান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট " +
  "ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর " +
  "সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি " +
  "আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি ঊননব্বই " +
  "নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই"
).split(" ");

const enBelow100 = (n: number) => (n < 20 ? EN_ONES[n] : EN_TENS[Math.floor(n / 10)] + (n % 10 ? `-${EN_ONES[n % 10]}` : ""));

/* Words for a whole number in one language, by the Bangladeshi groups (crore can repeat: 100 crore). */
const words = (n: number, lang: "en" | "bn"): string[] => {
  const below100 = (x: number) => (lang === "en" ? enBelow100(x) : BN_0_99[x]);
  const out: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;
  if (crore) out.push(...words(crore, lang), lang === "en" ? "crore" : "কোটি");
  if (lakh) out.push(below100(lakh), lang === "en" ? "lakh" : "লক্ষ");
  if (thousand) out.push(below100(thousand), lang === "en" ? "thousand" : "হাজার");
  // "পাঁচশত" is one word in Bangla
  if (hundred) out.push(...(lang === "en" ? [EN_ONES[hundred], "hundred"] : [`${BN_0_99[hundred]}শত`]));
  if (rest) out.push(below100(rest));
  return out;
};

/** The amount ("22500.00", 22500) in words, with "only" (মাত্র) at the end. */
export const amountInWords = (amount: string | number, language: "en" | "bn") => {
  const value = Math.round(Math.abs(Number(amount)) * 100);
  if (!Number.isFinite(value)) return "";
  const taka = Math.floor(value / 100);
  const paisa = value % 100;
  if (language === "bn") {
    const parts = [taka || !paisa ? `${taka ? words(taka, "bn").join(" ") : BN_0_99[0]} টাকা` : null, paisa ? `${BN_0_99[paisa]} পয়সা` : null].filter(Boolean);
    return `${parts.join(" ")} মাত্র`;
  }
  const text = [taka || !paisa ? `${taka ? words(taka, "en").join(" ") : "zero"} taka` : null, paisa ? `${enBelow100(paisa)} paisa` : null]
    .filter(Boolean)
    .join(" and ");
  const sentence = `${text} only`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
};
