import { matchPath, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { shellConfig } from "@/config";
import { UsgBanner } from "@/components/shell/UsgBanner";
import CatalogPage from "@/pages/CatalogPage";
import ProfilePage from "@/pages/ProfilePage";

export default function App() {
  const location = useLocation();
  const profileRoute = Boolean(
    matchPath(
      { path: shellConfig.routes.profilePath, end: true },
      location.pathname,
    ),
  );

  return (
    <div
      className={[
        "min-h-dvh bg-background",
        profileRoute
          ? "xl:flex xl:h-dvh xl:min-h-0 xl:flex-col xl:overflow-hidden"
          : "",
      ].join(" ")}
    >
      <UsgBanner collapseOnPlanScroll={profileRoute} />
      <div className={profileRoute ? "min-h-0 xl:flex-1" : undefined}>
        <Routes>
          <Route path="/" element={<Navigate to={shellConfig.routes.catalog()} replace />} />
          <Route path={shellConfig.routes.catalogPath} element={<CatalogPage />} />
          <Route path={shellConfig.routes.profilePath} element={<ProfilePage />} />
          <Route path="*" element={<Navigate to={shellConfig.routes.catalog()} replace />} />
        </Routes>
      </div>
    </div>
  );
}
