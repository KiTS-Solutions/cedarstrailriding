import { contact } from "./siteSettings";

/** Opens WhatsApp with a ready message to CTR. */
export function whatsappHref(message: string): string {
  return `https://wa.me/${contact.whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(message)}`;
}
