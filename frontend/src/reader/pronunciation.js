export function recordingUrls(entries) {
  const urls = new Set();
  for (const entry of entries) {
    for (const { audio } of entry.phonetics ?? []) {
      if (typeof audio !== "string" || !audio.trim()) continue;
      try {
        const url = new URL(audio.trim(), "https://api.dictionaryapi.dev");
        if (url.protocol === "http:") url.protocol = "https:";
        if (url.protocol === "https:") urls.add(url.href);
      } catch {
        // An invalid recording must not discard a usable dictionary entry.
      }
    }
  }
  return [...urls];
}

function playRecording(url, signal, onPlaying) {
  return new Promise(resolve => {
    const audio = new Audio(url);
    const timer = setTimeout(() => finish(false), 3500);
    function cancel() {
      finish(false);
    }
    function finish(played) {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      audio.onplaying = audio.onerror = audio.onended = null;
      audio.pause();
      audio.removeAttribute("src");
      resolve(played);
    }
    signal.addEventListener("abort", cancel);
    audio.onplaying = () => {
      clearTimeout(timer);
      onPlaying();
    };
    audio.onerror = () => finish(false);
    audio.onended = () => finish(true);
    audio.play().catch(() => finish(false));
  });
}

function speak(word, signal) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
  return new Promise(resolve => {
    const speech = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(word);
    const english = speech.getVoices().filter(voice => /^en(-|$)/i.test(voice.lang));
    const voice = english.find(item => item.localService && item.default)
      ?? english.find(item => item.localService) ?? english[0];
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || "en-US";

    const timer = setTimeout(cancel, 8000);
    function cancel() {
      finish(false);
      speech.cancel();
    }
    function finish(played) {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      utterance.onend = utterance.onerror = null;
      resolve(played);
    }
    signal.addEventListener("abort", cancel);
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);
    speech.speak(utterance);
  });
}

export async function pronounce(word, urls, signal, setStatus) {
  for (const url of urls) {
    if (signal.aborted) return;
    setStatus("loading");
    const played = await playRecording(url, signal, () => setStatus("playing"));
    if (signal.aborted || played) return;
  }
  if (signal.aborted) return;
  setStatus("speaking");
  const spoken = await speak(word, signal);
  if (!signal.aborted && !spoken) throw new Error("No playable pronunciation");
}
