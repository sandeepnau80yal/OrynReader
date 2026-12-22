import { useDictionaryLookup } from "../../hooks/useDictionaryLookup";
import PronunciationButton from "./PronunciationButton";
import "../../styles/dictionary.css";

export default function DictionaryPopup({ selection, onClose }) {
  const { entry, loading, error, word, recordings } = useDictionaryLookup(selection.text);

  const meanings = entry?.meanings || [];
  const phonetic = entry?.phonetic || entry?.phonetics?.find((item) => item.text)?.text;
  const examples = meanings.flatMap((meaning) =>
    (meaning.definitions || [])
      .filter((definition) => definition.example)
      .map((definition) => ({ partOfSpeech: meaning.partOfSpeech, text: definition.example }))
  ).slice(0, 3);
  const { left, top, above } = selection.anchor;
  const popupStyle = {
    "--anchor": `${left}px`,
    [above ? "bottom" : "top"]: above ? window.innerHeight - top : top,
  };

  return (
    <div className="dictionary-popup" style={popupStyle} role="dialog" aria-label="Word definition">
      <button className="dictionary-popup__close" onClick={onClose} aria-label="Close">
        &times;
      </button>
      <strong>{word}</strong>
      {phonetic && <em className="dictionary-popup__pos"> {phonetic}</em>}
      {word && !loading && <PronunciationButton key={word} word={word} urls={recordings ?? []} />}
      {loading && <p>Looking it up...</p>}
      {error && <p>{error}</p>}
      {!loading && !error && meanings.slice(0, 3).map((meaning, index) => (
        <section className="dictionary-popup__meaning" key={index}>
          {meaning.partOfSpeech && <em className="dictionary-popup__pos">{meaning.partOfSpeech}</em>}
          <ol>
            {(meaning.definitions || []).slice(0, 3).map((definition) => (
              <li key={definition.definition}>{definition.definition}</li>
            ))}
          </ol>
        </section>
      ))}
      {!loading && !error && examples.length > 0 && (
        <div className="dictionary-popup__examples">
          <strong>Examples</strong>
          {examples.map((example) => <p key={example.text}>“{example.text}”</p>)}
        </div>
      )}
    </div>
  );
}
