// The "no 3D for the rest of this visit" flag, shared by the loader (eager) and the engine (lazy).
// Every path that ends at tier 0 after a tier was assigned (governor bail, context loss, Renderer
// creation failure, engine chunk failing to load) goes through rememberSessionOff().
export const SESSION_OFF_KEY = "ctr-3d-off";

export function readSessionOff(): boolean {
  try {
    return sessionStorage.getItem(SESSION_OFF_KEY) === "1";
  } catch {
    return false;
  }
}

export function rememberSessionOff(): void {
  try {
    sessionStorage.setItem(SESSION_OFF_KEY, "1");
  } catch {
    /* private mode: the fallbacks stay for this page load anyway */
  }
}
