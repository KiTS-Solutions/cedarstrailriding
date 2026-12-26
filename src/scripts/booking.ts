// The booking form (src/components/BookingForm.astro). Without this script it is still a form that posts
// to Web3Forms. With it: the ride in the address is chosen, the page stays put while sending, and a
// request that fails says so, keeps every answer and offers the same request on WhatsApp.
const TIMEOUT = 20_000;

type Turnstile = { reset: () => void };

/** The visitor's own today, as a date field writes it. */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

async function deliver(form: HTMLFormElement): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const response = await fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    const answer: unknown = await response.json().catch(() => null);
    if (controller.signal.aborted) throw new Error("timed out"); // gave up while the answer was still arriving
    const refused = typeof answer === "object" && answer !== null && "success" in answer && answer.success === false;
    if (!response.ok || refused) throw new Error(`Web3Forms answered ${response.status}`);
  } finally {
    clearTimeout(timer);
  }
}

export function initBooking(form: HTMLFormElement): void {
  const trail = form.querySelector<HTMLSelectElement>('select[name="trail"]');
  const interest = form.querySelector<HTMLInputElement>('input[name="interest"]');
  const date = form.querySelector<HTMLInputElement>('input[name="date"]');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const sent = form.querySelector<HTMLElement>("[data-sent]");
  const failed = form.querySelector<HTMLElement>("[data-failed]");
  const whatsapp = failed?.querySelector("a");
  if (!trail || !interest || !date || !button || !sent || !failed || !whatsapp) return;

  // Only when nothing is chosen yet: a browser may have put back what the visitor picked.
  const wanted = new URLSearchParams(location.search).get("ride");
  const match = [...trail.options].find((option) => wanted && option.dataset.ride === wanted);
  if (match && !trail.value) match.selected = true;

  // The address follows the choice, so it comes along when the visitor changes language.
  trail.addEventListener("change", () => {
    const url = new URL(location.href);
    const ride = trail.selectedOptions[0]?.dataset.ride;
    if (ride) url.searchParams.set("ride", ride);
    else url.searchParams.delete("ride");
    history.replaceState(history.state, "", url);
  });

  date.min = today();

  // "invalid" does not bubble. A field in the closed block cannot be pointed at until it is open.
  form.addEventListener("invalid", (event) => (event.target as HTMLElement).closest("details")?.setAttribute("open", ""), true);

  /** The same request as a WhatsApp message, from what is in the form now. */
  const updateWhatsapp = (): void => {
    const isolate = (text: string): string => (document.dir === "rtl" ? `\u2068${text}\u2069` : text);
    const lines = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("[data-say]")].flatMap((el) => {
      const said = el instanceof HTMLSelectElement ? el.value && el.selectedOptions[0]?.text : el.value.trim();
      const label = el.dataset.say ?? "";
      return said ? [`${label}${/[?؟]$/.test(label) ? "" : ":"} ${isolate(said)}`] : [];
    });
    whatsapp.href = `${whatsapp.dataset.to}?text=${encodeURIComponent([whatsapp.dataset.hello, ...lines].join("\n"))}`;
  };
  form.addEventListener("input", () => {
    if (!failed.hidden) updateWhatsapp();
  });

  const label = button.textContent ?? "";
  let sending = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;
    sending = true;
    interest.value = trail.selectedOptions[0]?.dataset.interest ?? "unsure";
    failed.hidden = true;
    // Not `disabled`: that would drop the keyboard's place on the page.
    button.setAttribute("aria-disabled", "true");
    button.textContent = button.dataset.sending ?? label;
    try {
      await deliver(form);
      for (const el of form.children) if (el !== sent) (el as HTMLElement).style.display = "none";
      sent.hidden = false;
      sent.focus();
    } catch (err) {
      console.warn("[booking] not sent:", err);
      updateWhatsapp();
      failed.hidden = false;
      failed.focus();
      // A Turnstile answer can be used once.
      (window as Window & { turnstile?: Turnstile }).turnstile?.reset();
    } finally {
      sending = false;
      button.removeAttribute("aria-disabled");
      button.textContent = label;
    }
  });
}
