import { Route, Routes } from "react-router-dom";
import { AppLayout, PublicLayout } from "./components/Layout";
import { Analytics, Competitors } from "./pages/Analytics";
import LinkReview from "./pages/LinkReview";
import Brief from "./pages/Brief";
import Overview from "./pages/Overview";
import Settings from "./pages/Settings";
import Opportunities from "./pages/Opportunities";
import RequireAuth from "./components/RequireAuth";
import { About, AppPage, Features, Home, Login, NotFound, Pricing, Register } from "./pages";

export default function App() {
  return (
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
  );
}
