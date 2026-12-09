export async function readQuestion(text, premium, signal) {
  if (premium) {
    try {
      const response = await fetch("/api/voice", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }), signal,
      });
      if (response.ok) {
        const url = URL.createObjectURL(await response.blob());
        const audio = new Audio(url);
        try {
          signal.throwIfAborted();
          await new Promise((resolve, reject) => {
            audio.onended = resolve;
            audio.onerror = reject;
            signal.addEventListener("abort", () => { audio.pause(); resolve(); }, { once: true });
            audio.play().catch(reject);
          });
          return;
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    } catch {
      signal.throwIfAborted();
    }
  }
  signal.throwIfAborted();
  if (!window.speechSynthesis) throw new Error("Read the question below and press Record.");
  await new Promise((resolve, reject) => {
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.onend = resolve;
    speech.onerror = () => reject(new Error("Voice unavailable. Read the question and press Record."));
    signal.addEventListener("abort", () => { window.speechSynthesis.cancel(); resolve(); }, { once: true });
    window.speechSynthesis.speak(speech);
  });
}

// Stop after a sustained pause, with a manual stop for noisy rooms.
export async function recordAnswer(signal, onReady) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.AudioContext) {
    throw new Error("Recording is unavailable here. Type your answer below.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: {
    echoCancellation: true, noiseSuppression: true, autoGainControl: true,
  } });
  let context;
  let interval;
  try {
    signal.throwIfAborted();
    context = new AudioContext();
    await context.resume();
    signal.throwIfAborted();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 48000 });
    const chunks = [];
    const started = performance.now();
    let lastSpeech = 0;
    let voiced = 0;
    let floor = 0.004;
    return await new Promise((resolve, reject) => {
      const stop = () => {
        if (recorder.state === "recording") recorder.stop();
      };
      recorder.ondataavailable = event => chunks.push(event.data);
      recorder.onerror = () => reject(new Error("Recording interrupted. Please retry."));
      recorder.onstop = () => {
        if (voiced < 3 || !chunks.length) return reject(new Error("No speech detected. Record again or type your answer."));
        const type = recorder.mimeType.split(";")[0];
        const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
        resolve(new File(chunks, "answer." + ext, { type }));
      };
      signal.addEventListener("abort", stop, { once: true });
      recorder.start();
      onReady(stop);
      interval = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
        const now = performance.now();
        if (rms > Math.max(0.009, floor * 2.8)) {
          lastSpeech = now;
          voiced++;
        } else {
          floor = floor * 0.92 + rms * 0.08;
        }
        if ((voiced >= 3 && now - lastSpeech > 2000) || (!lastSpeech && now - started > 15000) || now - started > 120000) stop();
      }, 80);
    });
  } finally {
    clearInterval(interval);
    stream.getTracks().forEach(track => track.stop());
    context?.close();
  }
}
