import { Link } from "react-router-dom";
import { useTheme } from "../../context/theme";
import { useAuth } from "../../context/auth";

const themeIcon = { dark: "🌙", light: "☀️", sepia: "🎨" };

export default function Header({ showHome = false, showLogout = false, title }) {
  const { theme, cycleTheme } = useTheme();
  const { logout } = useAuth();

  return (
    <header>
      <Link to="/library" className="logo" aria-label="Oryn Reader library">
        <span aria-hidden="true"> Oryn Reader </span> 
      </Link>
      {title && <h1 className="reader-title" title={title}>{title}</h1>}
      <div className="nav-buttons">
        {showHome && <Link className="library-link" to="/library">Library</Link>}
        {showLogout && <button onClick={logout}>Logout</button>}
        <button onClick={cycleTheme} aria-label={`Cycle site theme, currently ${theme}`}>
          {themeIcon[theme]}
        </button>
      </div>
    </header>
  );
}
