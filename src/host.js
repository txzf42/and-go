const pending = new Map();
let serial = 0;
window.reply = ({ id, ok, value }) => {
  const cb = pending.get(id);
  if (!cb) return;
  pending.delete(id);
  ok ? cb.resolve(value) : cb.reject(new Error(value));
};
export function host(op, fields = {}) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    pending.set(id, { resolve, reject });
    window.webkit.messageHandlers.host.postMessage({ id, op, ...fields });
  });
}
