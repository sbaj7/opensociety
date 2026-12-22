// Opt-in capture of the game canvas only. No microphone, page UI or uploads.
export function recordClip(canvas, Recorder = globalThis.MediaRecorder, format) {
  return new Promise((resolve, reject) => {
    if (!Recorder || !canvas.captureStream)
      return reject(Error("Recording unavailable"));
    // ?capture=1&format=webm bypasses unreliable H.264 encoders.
    const codecs = ["video/webm;codecs=vp9", "video/webm"];
    if (format !== "webm") codecs.unshift("video/mp4;codecs=avc1.42002a");
    const mimeType = codecs.find((type) => Recorder.isTypeSupported(type));
    if (!mimeType) return reject(Error("No supported video codec"));
    const stream = canvas.captureStream(30);
    const chunks = [];
    let timer,
      closed = false;
    function finish(error) {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      for (const track of stream.getTracks()) track.stop();
      if (error || !chunks.length) reject(error || Error("Empty recording"));
      else resolve(new Blob(chunks, { type: mimeType }));
    }
    try {
      const recorder = new Recorder(stream, {
        mimeType,
        videoBitsPerSecond: 8000000,
      });
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      recorder.onerror = (e) => finish(e.error || Error("Recording failed"));
      recorder.onstop = () => finish();
      recorder.start();
      timer = setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, 6000);
    } catch (error) {
      finish(error);
    }
  });
}

export function enableClips(canvas) {
  const button = document.createElement("button");
  button.textContent = "Record 6s";
  document.querySelector("#reset").before(button);
  button.onclick = async () => {
    button.blur();
    button.disabled = true;
    button.textContent = "Recording…";
    try {
      const format = new URLSearchParams(location.search).get("format");
      const clip = await recordClip(canvas, globalThis.MediaRecorder, format);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(clip);
      link.download =
        "opensociety-" +
        Date.now() +
        (clip.type.startsWith("video/mp4") ? ".mp4" : ".webm");
      link.textContent = "Save clip";
      link.style.cssText =
        "pointer-events:auto;color:white;background:#151921;padding:12px;border-radius:12px";
      link.onclick = () => {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      };
      button.before(link);
      button.textContent = "Record 6s";
    } catch {
      button.textContent = "Recording failed · Retry";
    } finally {
      button.disabled = false;
    }
  };
}
