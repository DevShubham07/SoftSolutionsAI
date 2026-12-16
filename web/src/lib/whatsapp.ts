import { SITE } from "@/lib/site";

/** The studio's WhatsApp number, read from SITE.whatsapp so there is one source of truth. */
const NUMBER = new URL(SITE.whatsapp).pathname.replace(/\D/g, "");

/** wa.me link that opens a chat with the visitor's request prefilled. Nothing is sent until they tap Send. */
export function whatsappLink(text: string): string {
  return `https://wa.me/${NUMBER}?text=${encodeURIComponent(`Hi, I need this built: ${text.trim()}`)}`;
}
