import { useState } from "react";
import { BookOpen, FileUp, LogIn, Minus, Plus } from "lucide-react";

const steps = [
  { icon: LogIn, title: "Sign in", text: "Use the same Google account on your phone, tablet and computer to keep one library." },
  { icon: FileUp, title: "Add a book", text: "Choose Add book in your library and select an EPUB or PDF from your device." },
  { icon: BookOpen, title: "Start reading", text: "Open a book and turn the page. Oryn saves your place so you can return to it on any device." },
];

export default function ReadingSteps() {
  const [active, setActive] = useState(0);
  return (
    <section className="landing-steps landing-width" id="how-it-works" aria-labelledby="guide-heading">
      <h2 id="guide-heading">How it works</h2>
      <ol>
        {steps.map(({ icon: Icon, title, text }, index) => {
          const selected = active === index;
          return (
            <li key={title} data-selected={selected}
              onPointerEnter={event => {
                if (event.pointerType === "mouse" && !event.currentTarget.parentNode.querySelector(":focus-visible")) {
                  setActive(index);
                }
              }}>
              <button aria-expanded={selected} aria-controls={`step-${index}`}
                aria-disabled={selected} onClick={() => setActive(index)}>
                <Icon size={30} strokeWidth={1.5} />
                <span>{title}</span>
                {selected ? <Minus size={20} /> : <Plus size={20} />}
              </button>
              <p id={`step-${index}`} hidden={!selected}>{text}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
