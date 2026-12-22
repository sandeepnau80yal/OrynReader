import { useState, useEffect } from "react";
import { recordingUrls } from "../reader/pronunciation";

const DICTIONARY_API = "https://api.dictionaryapi.dev/api/v2/entries/en";

export function useDictionaryLookup(text) {
  const word = text.normalize("NFKC").trim().split(/\s+/)[0]
    .replace(/[’]/g, "'").replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!word) return;
    const controller = new AbortController();
    const missing = `No definition found for “${word}”`;
    fetch(`${DICTIONARY_API}/${encodeURIComponent(word)}`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(response.status === 404 ? missing : "Dictionary service is unavailable");
        return response.json();
      })
      .then(data => {
        const entry = Array.isArray(data) && data.find(item => item.meanings?.length);
        if (!entry) throw new Error(missing);
        if (!controller.signal.aborted) setResult({ word, entry, recordings: recordingUrls(data) });
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ word, error: error.message });
      });
    return () => controller.abort();
  }, [word]);

  if (!word) return { error: "Select a word to look it up." };
  return result?.word === word ? result : { loading: true, word };
}
