import { useEffect, useState } from "react";
import { ArrowUp, Coffee, Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "../context/theme";
import GoogleSignIn from "../components/landing/GoogleSignIn";
import BookCovers from "../components/landing/BookCovers";
import FeatureList, { FeatureRibbon } from "../components/landing/FeatureList";
import ReadingSteps from "../components/landing/ReadingSteps";
import "../styles/landing.css";

const palettes = [
  { name: "dark", icon: Moon },
  { name: "light", icon: Sun },
  { name: "sepia", icon: Coffee },
];

function ThemePicker() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="landing-themes" role="group" aria-label="Site theme">
      {palettes.map(({ name, icon: Icon }) => (
        <button key={name} aria-label={`Use ${name} theme`} title={`Use ${name} theme`}
          aria-pressed={theme === name} onClick={() => setTheme(name)}>
          <Icon size={17} />
        </button>
      ))}
    </div>
  );
}

function Wordmark() {
  return (
    <a href="#top" className="landing-wordmark">
      <svg width="36" height="34" viewBox="0 0 36 34" aria-hidden="true" fill="currentColor">
        <path d="M17 13C14 9 10 7 5 6v17c5 .5 9 2.5 12 6zm2 0c3-4 7-6 12-7v17c-5 .5-9 2.5-12 6z"/>
        <path d="M2 11v15c5 0 10 1.8 14 4M34 11v15c-5 0-10 1.8-14 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/>
        <path d="M18 0q.6 5 5 5.5Q18.6 6 18 11q-.6-5-5-5.5Q17.4 5 18 0"/>
      </svg>
      Oryn Reader
    </a>
  );
}

function Navigation() {
  const [open, setOpen] = useState(false);
  return (
    <header className="landing-header" onKeyDown={event => {
      if (event.key === "Escape") {
        setOpen(false);
        event.currentTarget.querySelector(".landing-menu").focus();
      }
    }} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <div className="landing-width">
        <Wordmark />
        <ThemePicker />
        <button className="landing-menu" aria-label="Menu" aria-controls="landing-nav"
          aria-expanded={open} onClick={() => setOpen(value => !value)}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav id="landing-nav" aria-label="Explore Oryn" data-open={open} onClick={() => setOpen(false)}>
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="landing-hero landing-width" aria-labelledby="welcome">
      <div className="landing-intro">
        <h1 id="welcome">A quiet place<br /> to read.</h1>
        <p className="landing-description">
          Bring your EPUBs and PDFs together in one library. Pick up where you left off on any device.
        </p>
        <GoogleSignIn />
      </div>
      <BookCovers />
    </section>
  );
}

export default function Landing() {
  useEffect(() => {
    const original = document.title;
    document.title = "Oryn Reader · Read your EPUBs and PDFs online";
    return () => { document.title = original; };
  }, []);

  return (
    <div id="top" className="landing">
      <meta name="description" content="Explore Oryn Reader, a personal library for reading EPUBs and PDFs across devices." />
      <Navigation />
      <main>
        <Hero />
        <FeatureRibbon />
        <FeatureList />
        <ReadingSteps />
      </main>
      <footer className="landing-footer landing-width">
        <Wordmark />
        <a href="#top">Back to top <ArrowUp size={16} /></a>
      </footer>
    </div>
  );
}
