// Lazy, once-per-container initialisation that does not cache a failure.
//
// `x ??= init()` keeps a rejected promise forever: one SSM or DynamoDB blip during a cold start would then
// fail every request until the container is recycled. `lazy` shares one in-flight promise between callers
// and forgets it when it rejects, so the next request tries again.
export function lazy<T>(init: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | undefined;
  return () => {
    if (!p) {
      const mine = init();
      p = mine;
      mine.catch(() => { if (p === mine) p = undefined; });
    }
    return p;
  };
}
