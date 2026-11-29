import { Link, NavLink, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ThemeToggle from "./ThemeToggle";

const link = "px-2 py-1 text-sm hover:text-accent";

export function PublicLayout() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Link to="/" aria-label="BidRadar Europe">
            <img src="/bidradar-europe-logo-compact-light.svg" alt="BidRadar Europe" className="logo-light h-8" />
            <img src="/bidradar-europe-logo-compact-dark.svg" alt="BidRadar Europe" className="logo-dark h-8" />
          </Link>
          <nav className="ml-auto flex flex-wrap items-center gap-1">
            <NavLink className={link} to="/features">{t("nav.features")}</NavLink>
            <NavLink className={link} to="/pricing">{t("nav.pricing")}</NavLink>
            <NavLink className={link} to="/about">{t("nav.about")}</NavLink>
            <NavLink className={link} to="/login">{t("nav.login")}</NavLink>
            <Link className="rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-on-brand" to="/register">{t("nav.register")}</Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-border px-4 py-6 text-center text-sm text-muted">
        © BidRadar Europe · {t("tagline")}
      </footer>
    </div>
  );
}

export function AppLayout() {
  const { t } = useTranslation();
  const items = [["/app", "overview"], ["/app/opportunities", "opportunities"], ["/app/analytics", "analytics"], ["/app/competitors", "competitors"], ["/app/settings", "settings"], ["/app/links", "links"]];
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-border bg-surface md:w-56 md:border-b-0 md:border-r">
        <div className="flex items-center gap-3 p-3">
          <Link to="/"><img src="/bidradar-europe-icon.svg" alt="BidRadar Europe" className="h-8 w-8" /></Link>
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
