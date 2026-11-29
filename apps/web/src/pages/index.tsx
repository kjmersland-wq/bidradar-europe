import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

function Section({ k }: { k: "features" | "pricing" | "about" }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">{t(`${k}.title`)}</h1>
      <p className="mt-3 text-muted">{t(`${k}.lead`)}</p>
    </div>
  );
}
export const Features = () => <Section k="features" />;
export const Pricing = () => <Section k="pricing" />;
export const About = () => <Section k="about" />;

export function Home() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <h1 className="text-4xl font-bold leading-tight md:text-5xl">{t("home.title")}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{t("home.lead")}</p>
      <Link to="/register" className="mt-8 inline-block rounded-md bg-brand px-5 py-3 font-semibold text-on-brand">{t("home.cta")}</Link>
    </div>
  );
}

export function Login() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-2xl font-bold">{t("login.title")}</h1>
      <div className="mt-6 flex flex-col gap-3">
        <a className="rounded-md border border-border bg-surface px-4 py-2 text-center" href="/api/auth/google">{t("login.google")}</a>
        <a className="rounded-md border border-border bg-surface px-4 py-2 text-center" href="/api/auth/microsoft">{t("login.microsoft")}</a>
      </div>
    </div>
  );
}

export function Register() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-2xl font-bold">{t("register.title")}</h1>
      <div className="mt-6 flex flex-col gap-3">
        <a className="rounded-md border border-border bg-surface px-4 py-2 text-center" href="/api/auth/google">{t("login.google")}</a>
        <a className="rounded-md border border-border bg-surface px-4 py-2 text-center" href="/api/auth/microsoft">{t("login.microsoft")}</a>
      </div>
    </div>
  );
}

export function AppPage({ k }: { k: "overview" | "opportunities" | "analytics" | "competitors" | "settings" }) {
  const { t } = useTranslation();
  return (
    <div>
      <h1 className="text-2xl font-bold">{t(`app.${k}`)}</h1>
      <p className="mt-3 text-muted">{t("app.empty")}</p>
    </div>
  );
}

export const NotFound = () => {
  const { t } = useTranslation();
  return <div className="p-12 text-center">{t("notFound")}</div>;
};
