import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { PublicLayout } from "./components/Layout";
import { About, Features, Home, Login, NotFound, Pricing, Register } from "./pages";

// The signed-in app is loaded on demand so visitors to the public pages never download it.
const RequireAuth = lazy(() => import("./components/RequireAuth"));
const AppLayout = lazy(() => import("./components/AppLayout"));
const Overview = lazy(() => import("./pages/Overview"));
const Opportunities = lazy(() => import("./pages/Opportunities"));
const Settings = lazy(() => import("./pages/Settings"));
const Brief = lazy(() => import("./pages/Brief"));
const LinkReview = lazy(() => import("./pages/LinkReview"));
const Analytics = lazy(() => import("./pages/Analytics").then((m) => ({ default: m.Analytics })));
const Competitors = lazy(() => import("./pages/Analytics").then((m) => ({ default: m.Competitors })));

export default function App() {
  return (
    <Suspense fallback={<div className="p-8 text-muted" role="status">…</div>}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="features" element={<Features />} />
          <Route path="pricing" element={<Pricing />} />
          <Route path="about" element={<About />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route path="app" element={<AppLayout />}>
            <Route index element={<Overview />} />
            <Route path="opportunities" element={<Opportunities />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="competitors" element={<Competitors />} />
            <Route path="settings" element={<Settings />} />
            <Route path="links" element={<LinkReview />} />
            <Route path="brief/:id" element={<Brief />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
