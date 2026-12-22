import { test } from "node:test";
import assert from "node:assert/strict";
import { touchDrive } from "../public/touch-drive.js";

function setup() {
  const buttons = ["a", "d", "w", "s", " "].map((key) =>
    Object.assign(new EventTarget(), {
      dataset: { key },
      closest() { return this; },
      setPointerCapture(id) { this.captured = id; },
      toggleAttribute(name, on) {
        assert.equal(name, "data-held");
        this.pressed = on;
      },
    }),
  );
  const doc = Object.assign(new EventTarget(), {
    defaultView: new EventTarget(),
    elementFromPoint: (x) => buttons[x] ?? null,
  });
  const controls = touchDrive({ ownerDocument: doc, querySelectorAll: () => buttons });
  function fire(source, type, pointerId, x = source) {
    buttons[source].dispatchEvent(Object.assign(new Event(type), {
      button: 0, pointerId, clientX: x, clientY: 0,
    }));
  }
  function check(...active) {
    for (const button of buttons) {
      const key = button.dataset.key;
      assert.equal(controls.held(key), active.includes(key), key);
      assert.equal(button.pressed, active.includes(key), key);
    }
  }
  return { buttons, controls, doc, fire, check };
}

test("one thumb steers while the other slides from gas to brake", () => {
  const { fire, check, buttons } = setup();
  fire(0, "pointerdown", 11);
  fire(2, "pointerdown", 12);
  assert.equal(buttons[0].captured, 11);
  assert.equal(buttons[2].captured, 12);
  check("a", "w");
  fire(2, "pointermove", 12, 4);
  check("a", " ");
  fire(0, "pointermove", 11, 1);
  check("d", " ");
  fire(0, "pointerup", 11);
  check(" ");
  fire(2, "pointercancel", 12);
  check();
});

test("sliding off, returning and sharing a key preserve independent captures", () => {
  const { fire, check } = setup();
  fire(2, "pointerdown", 1);
  fire(3, "pointerdown", 2);
  fire(3, "pointermove", 2, 9);
  check("w");
  fire(3, "pointermove", 2, 2);
  fire(2, "lostpointercapture", 1);
  check("w");
  fire(3, "pointerup", 2);
  check();
});

test("focus loss or a reset clears every touch until a fresh press", () => {
  const { fire, check, controls, doc } = setup();
  for (const release of [
    controls.clear,
    () => doc.defaultView.dispatchEvent(new Event("blur")),
    () => { doc.hidden = true; doc.dispatchEvent(new Event("visibilitychange")); },
  ]) {
    fire(1, "pointerdown", 1);
    fire(3, "pointerdown", 2);
    check("d", "s");
    release();
    fire(3, "pointermove", 2, 2);
    check();
  }
});
