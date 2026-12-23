import { useRef, useState } from "react";
import { BookA, LibraryBig, MonitorSmartphone, MoveHorizontal, Pause, Play, SunMoon, ZoomIn } from "lucide-react";
import { useFeatureMotion } from "./useFeatureMotion";
import "../../styles/landing-features.css";

const features = [
  { icon: LibraryBig, name: "EPUB & PDF", title: "One library", text: "Keep EPUBs and PDFs together. Browse by cover or switch to a compact list." },
  { icon: MonitorSmartphone, name: "Progress sync", title: "Your place, saved", text: "Start a chapter on your laptop and continue from the same passage on your phone." },
  { icon: SunMoon, name: "Three themes", title: "Easy on the eyes", text: "Choose light, dark or sepia. Invert PDF colors for late-night reading." },
  { icon: ZoomIn, name: "Adjustable type", title: "Type and zoom", text: "Resize EPUB text to suit your eyes or zoom in on the fine details in a PDF." },
  { icon: BookA, name: "Built-in dictionary", title: "Look up a word", text: "Select a word in an EPUB to see its English definition and hear it pronounced." },
  { icon: MoveHorizontal, name: "Full page view", title: "Room to read", text: "Switch to Full page on desktop for longer lines in an EPUB or two PDF pages side by side." },
];

export function FeatureRibbon() {
  const [paused, setPaused] = useState(false);
  return (
    <div className="landing-ribbon" data-paused={paused}>
      <div className="landing-ribbon-window" aria-hidden="true">
        {[0, 1].map(copy => (
          <div key={copy} className="landing-ribbon-track">
            {features.map(({ icon: Icon, name }) => (
              <span key={name}><Icon size={23} strokeWidth={1.55} />{name}</span>
            ))}
          </div>
        ))}
      </div>
      <button aria-label={paused ? "Play feature highlights" : "Pause feature highlights"}
        onClick={() => setPaused(value => !value)}>
        {paused ? <Play size={15} /> : <Pause size={15} />}
      </button>
    </div>
  );
}

export default function FeatureList() {
  const section = useRef(null);
  useFeatureMotion(section);
  return (
    <section ref={section} className="landing-features landing-width" id="features" aria-labelledby="features-heading">
      <h2 id="features-heading">Inside Oryn</h2>
      <ul>
        {features.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <Icon size={25} strokeWidth={1.6} aria-hidden="true" />
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
