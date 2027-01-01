export type Phase =
  | "Préparation…"
  | "Accès au micro…"
  | "À l’écoute · FR"
  | "Transcription…"
  | "";

export function dictate(
  status: (phase: Phase) => void,
  preview: (text: string) => void,
  done: (error: string) => void,
) {
  const recognizerId = "fr";
  const worker = new Worker("/voice/speech.js");
  let audio: AudioContext | undefined;
  let stream: MediaStream | undefined;
  let processor: ScriptProcessorNode | undefined;
  let closed = false,
    recording = false;
  let committed = "";
  let timer = window.setTimeout(
    () => finish("Préparation trop longue. Réessaie."),
    45000,
  );
  function release() {
    recording = false;
    if (processor) {
      processor.onaudioprocess = null;
      processor.disconnect();
    }
    stream?.getTracks().forEach((t) => t.stop());
    if (audio) void audio.close().catch(() => {});
    audio = undefined;
  }
  function cancel() {
    closed = true;
    clearTimeout(timer);
    release();
    worker.terminate();
  }
  function finish(error = "") {
    if (closed) return;
    cancel();
    done(error);
  }
  function stop() {
    if (!recording) {
      finish();
      return;
    }
    release();
    clearTimeout(timer);
    status("Transcription…");
    worker.postMessage({ action: "remove", recognizerId });
    timer = window.setTimeout(() => finish("Transcription interrompue."), 6000);
  }
  async function listen() {
    status("Accès au micro…");
    try {
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, noiseSuppression: true },
      });
      if (closed || !audio) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = mic;
      const { sampleRate } = audio;
      worker.postMessage({ action: "create", recognizerId, sampleRate });
      const source = audio.createMediaStreamSource(stream);
      // ScriptProcessor also works in webviews without AudioWorklet on custom origins.
      processor = audio.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (e) => {
        if (!recording) return;
        const data = Float32Array.from(
          e.inputBuffer.getChannelData(0),
          (v) => v * 32768,
        );
        worker.postMessage(
          { action: "audioChunk", recognizerId, sampleRate, data },
          [data.buffer],
        );
      };
      source.connect(processor);
      processor.connect(audio.destination);
      stream.getAudioTracks()[0].onended = stop;
      recording = true;
      status("À l’écoute · FR");
      clearTimeout(timer);
      timer = window.setTimeout(stop, 60000);
    } catch (e) {
      finish(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Accès au micro refusé."
          : "Micro indisponible.",
      );
    }
  }
  const failed = () => finish("Dictée locale indisponible.");
  worker.onerror = failed;
  worker.onmessage = ({ data }) => {
    // The recognizer sends an empty acknowledgement on creation.
    if (closed || !data) return;
    const { event, result } = data;
    if (event === "error") {
      failed();
      return;
    }
    if (event === "load") {
      if (result) void listen();
      else failed();
    } else if (event === "partialresult") {
      preview([committed, result.partial].filter(Boolean).join(" "));
    } else if (event === "result" || event === "final") {
      committed = [committed, result.text].filter(Boolean).join(" ");
      preview(committed);
      if (event === "final") finish(committed ? "" : "Aucune parole détectée.");
    }
  };
  status("Préparation…");
  try {
    audio = new AudioContext();
    void audio.resume().catch(failed);
    worker.postMessage({
      action: "load",
      modelUrl: new URL("/voice/fr-022.bin", location.href).href,
    });
  } catch {
    cancel();
    throw new Error("Audio indisponible");
  }
  return { stop, cancel };
}
