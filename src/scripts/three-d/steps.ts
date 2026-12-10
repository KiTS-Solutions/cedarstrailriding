// Resumable builders. A "steps" generator does a big pure/GL job in small slices and yields between
// them, so the engine can spend a few milliseconds per idle callback or frame instead of paying for
// the whole job inside one frame. Draining one to completion gives exactly the synchronous result.
export type Steps<T> = Generator<void, T, void>;

export function drain<T>(job: Steps<T>): T {
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}

type Removable = { remove(): void };

/**
 * Runs `work`, handing it an `own()` that registers GL objects (Geometry, Program) as they are
 * created. If the job is abandoned half way (generator.return() or a throw) everything registered
 * so far is freed; a lost context has nothing left to free, so errors there are ignored.
 */
export function* withCleanup<T>(work: (own: <R extends Removable>(r: R) => R) => Steps<T>): Steps<T> {
  const owned: Removable[] = [];
  let finished = false;
  try {
    const result = yield* work((r) => {
      owned.push(r);
      return r;
    });
    finished = true;
    return result;
  } finally {
    if (!finished) {
      for (const r of owned) {
        try {
          r.remove();
        } catch {
          /* context already lost */
        }
      }
    }
  }
}
