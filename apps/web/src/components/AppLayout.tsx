import { Link, NavLink, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ThemeToggle from "./ThemeToggle";

export default function AppLayout() {
  const { t } = useTranslation();
  const items = [["/app", "overview"], ["/app/opportunities", "opportunities"], ["/app/analytics", "analytics"], ["/app/competitors", "competitors"], ["/app/settings", "settings"], ["/app/links", "links"]];
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-border bg-surface md:w-56 md:border-b-0 md:border-r">
        <div className="flex items-center gap-3 p-3">
          <Link to="/"><img src="/bidradar-europe-icon.svg" alt="BidRadar Europe" width={32} height={32} className="h-8 w-8" /></Link>
          <div className="ml-auto md:ml-0"><ThemeToggle /></div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col">
          {items.map(([to, key]) => (
            <NavLink key={to} end={to === "/app"} to={to}
              className={({ isActive }) => `rounded-md px-3 py-2 text-sm whitespace-nowrap ${isActive ? "bg-brand text-on-brand font-semibold" : "hover:bg-bg"}`}>
              {t(`app.${key}`)}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-4 md:p-8"><Outlet /></main>
    </div>
  );
}
