// In-process notification seam between the review store's atomic bundle
// publication (state-store.ts) and the live transport (server.ts). Carries no
// payload and touches no on-disk state: it only tells subscribers that the
// bundle for a plan directory (keyed by its canonical realpath) just moved to
// a new generation, so they should re-read the authoritative snapshot.

type Listener = () => void;

const listenersByPlan = new Map<string, Set<Listener>>();

export function subscribePlanMutations(planDir: string, listener: Listener): () => void {
  let listeners = listenersByPlan.get(planDir);
  if (!listeners) {
    listeners = new Set();
    listenersByPlan.set(planDir, listeners);
  }
  listeners.add(listener);
  return () => {
    listeners!.delete(listener);
    if (listeners!.size === 0) listenersByPlan.delete(planDir);
  };
}

export function notifyPlanMutated(planDir: string): void {
  const listeners = listenersByPlan.get(planDir);
  if (!listeners) return;
  for (const listener of [...listeners]) listener();
}
