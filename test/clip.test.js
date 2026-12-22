import { test } from "node:test";
import assert from "node:assert/strict";
import { recordClip } from "../public/clip.js";

test("capture saves the final video chunk and releases the game stream", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let stopped = 0;
  const canvas = {
    captureStream(rate) {
      assert.equal(rate, 30);
      return {
        getTracks: () => [
          {
            stop() {
              stopped++;
            },
          },
        ],
      };
    },
  };
  class Recorder {
    static isTypeSupported(type) {
      return type === "video/webm";
    }
    start() {
      this.state = "recording";
    }
    stop() {
      this.ondataavailable({ data: new Blob(["frame"]) });
      this.onstop();
    }
  }
  const clip = recordClip(canvas, Recorder);
  t.mock.timers.tick(5999);
  assert.equal(stopped, 0);
  t.mock.timers.tick(1);
  const blob = await clip;
  assert.equal(blob.type, "video/webm");
  assert.equal(await blob.text(), "frame");
  assert.equal(stopped, 1);
  class Failed extends Recorder {
    start() {
      throw Error("encoder");
    }
  }
  await assert.rejects(recordClip(canvas, Failed), /encoder/);
  assert.equal(stopped, 2);
});
