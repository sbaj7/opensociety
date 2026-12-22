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

test("explicit WebM capture avoids H.264 even when advertised first", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const canvas = { captureStream: () => ({ getTracks: () => [] }) };
  const mp4 = "video/mp4;codecs=avc1.42002a";
  class Recorder {
    static isTypeSupported() { return true; }
    constructor(stream, options) { this.mime = options.mimeType; }
    start() { this.state = "recording"; }
    stop() {
      this.ondataavailable({ data: new Blob([this.mime]) });
      this.onstop();
    }
  }
  const normal = recordClip(canvas, Recorder);
  const webm = recordClip(canvas, Recorder, "webm");
  t.mock.timers.tick(6000);
  assert.equal((await normal).type, mp4);
  const clip = await webm;
  assert.equal(clip.type, "video/webm;codecs=vp9");
  assert.equal(await clip.text(), clip.type);
  class MP4Only extends Recorder {
    static isTypeSupported(type) { return type === mp4; }
  }
  await assert.rejects(recordClip(canvas, MP4Only, "webm"), /No supported video codec/);
});
