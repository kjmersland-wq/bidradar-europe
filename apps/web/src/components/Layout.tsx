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
            <img src="/bidradar-europe-logo-compact-light.svg" alt="BidRadar Europe" width={145} height={30} className="logo-light h-8 w-auto" />
            <img src="/bidradar-europe-logo-compact-dark.svg" alt="BidRadar Europe" width={145} height={30} className="logo-dark h-8 w-auto" />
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

