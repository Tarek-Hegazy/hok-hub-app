type Listener = () => void;

const listeners = new Set<Listener>();

/** Ask anything showing a team badge to re-check right away. */
export function notifyTeamBadgesChanged() {
  listeners.forEach((listener) => listener());
}

export function onTeamBadgesChanged(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
