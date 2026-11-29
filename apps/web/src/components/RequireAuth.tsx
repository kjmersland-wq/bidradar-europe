import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";

export default function RequireAuth() {
  const [state, setState] = useState<"loading" | "in" | "out">("loading");
  useEffect(() => {
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((r) => setState(r.ok ? "in" : "out"))
      .catch(() => setState("out"));
  }, []);
  if (state === "loading") return <div className="p-8 text-muted" role="status">…</div>;
  return state === "in" ? <Outlet /> : <Navigate to="/login" replace />;
}
