import { NavLink, Outlet } from "react-router-dom";

export default function App() {
  return (
    <div className="appShell">
      <nav className="topNav">
        <div className="brandBlock">
          <p className="eyebrow">Incubatory</p>
          <strong>Визуальное сезонное планирование</strong>
        </div>
        <div className="navLinks">
          <NavLink to="/" end className={({ isActive }) => `navLink ${isActive ? "navLinkActive" : ""}`}>
            Планирование
          </NavLink>
          <NavLink to="/heatmap" className={({ isActive }) => `navLink ${isActive ? "navLinkActive" : ""}`}>
            Heatmap
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `navLink ${isActive ? "navLinkActive" : ""}`}>
            Настройки
          </NavLink>
        </div>
      </nav>
      <Outlet />
    </div>
  );
}
