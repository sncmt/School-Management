import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SupportPage } from "@/components/school/support/SupportPage";
import { companyContact, SUPPORT_WHATSAPP } from "@/lib/marketing/company";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("school.support");
  return { title: t("title") };
}

// the super admin only: the page says so to anyone else. The platform's phone and email are read
// here, on the server (they are its settings); WhatsApp is the platform's support number
export default function Page() {
  return (
    <SupportPage
      whatsapp={companyContact.whatsapp || SUPPORT_WHATSAPP}
      phone={companyContact.phone || SUPPORT_WHATSAPP}
      email={companyContact.email || null}
    />
  );
}
