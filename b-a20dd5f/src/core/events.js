// Small event bus: systems talk through named events (shift, blowoff, stuck, landed, goal, reset).
const handlers = new Map();
export const bus = {
  on(name, fn) {
    if (!handlers.has(name)) handlers.set(name, new Set());
    handlers.get(name).add(fn);
    return () => handlers.get(name).delete(fn);
  },
  emit(name, data) {
    const set = handlers.get(name);
    if (set) for (const fn of set) fn(data);
  },
};
