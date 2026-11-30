import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";

export default function RequireAuth() {
  const [state, setState] = useState<"loading" | "in" | "out">("loading");
  useEffect(() => {
    // Only a JSON answer with an email counts as signed in. A 200 HTML page (the SPA fallback when the API is not deployed) must not.
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(async (r) => {
        const ok = r.ok && (r.headers.get("content-type") ?? "").includes("application/json") && typeof (await r.json()).email === "string";
        setState(ok ? "in" : "out");
      })
      .catch(() => setState("out"));
  }, []);
  if (state === "loading") return <div className="p-8 text-muted" role="status">…</div>;
  return state === "in" ? <Outlet /> : <Navigate to="/login" replace />;
}
