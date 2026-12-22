// Capture stays on the original button while each thumb slides independently.
export function touchDrive(root) {
  const doc = root.ownerDocument;
  const buttons = new Set(root.querySelectorAll("[data-key]"));
  const pointers = new Map();
  const keys = new Set();

  function sync() {
    keys.clear();
    for (const { current } of pointers.values())
      if (current) keys.add(current.dataset.key);
    for (const button of buttons)
      button.toggleAttribute("data-held", keys.has(button.dataset.key));
  }

  function clear() {
    pointers.clear();
    sync();
  }

  for (const button of buttons) {
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { source: button, current: button });
      sync();
    });
    button.addEventListener("pointermove", (event) => {
      const pointer = pointers.get(event.pointerId);
      if (pointer?.source !== button) return;
      const hit = doc.elementFromPoint(event.clientX, event.clientY);
      const target = hit?.closest("[data-key]");
      const current = buttons.has(target) ? target : null;
      if (current === pointer.current) return;
      pointer.current = current;
      sync();
    });
    function release(event) {
      if (pointers.get(event.pointerId)?.source !== button) return;
      pointers.delete(event.pointerId);
      sync();
    }
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      button.addEventListener(type, release);
  }
  doc.defaultView.addEventListener("blur", clear);
  doc.addEventListener("visibilitychange", () => {
    if (doc.hidden) clear();
  });
  return { held: (key) => keys.has(key), clear };
}
