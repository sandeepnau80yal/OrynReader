import { useLayoutEffect } from "react";
import { usePreference } from "../hooks/usePreference";
import { ThemeContext, themes } from "./theme";

export function ThemeProvider({ children }) {
  const [theme, setTheme] = usePreference("oryn-theme", "dark", value => themes.find(t => t === value));
  const [pdfInverted, setPdfInverted] = usePreference("oryn-pdf-inverted", false, value => value === "true");

  useLayoutEffect(() => {
    document.body.classList.add(theme);
    return () => document.body.classList.remove(theme);
  }, [theme]);

  function cycleTheme() {
    setTheme(current => themes[(themes.indexOf(current) + 1) % themes.length]);
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme, pdfInverted, setPdfInverted }}>
      {children}
    </ThemeContext.Provider>
  );
}
