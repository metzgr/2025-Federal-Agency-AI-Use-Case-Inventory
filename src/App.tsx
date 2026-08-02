import { lazy, Suspense } from "react";
import { matchPath, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { shellConfig } from "@/config";
import { UsgBanner } from "@/components/shell/UsgBanner";
import { loadProfilePage } from "@/lib/profile-page-loader";
import CatalogPage from "@/pages/CatalogPage";

const ProfilePage = lazy(loadProfilePage);

function ProfilePageFallback() {
  return (
    <div
      className="flex min-h-[50vh] items-center justify-center"
      role="status"
      aria-label="Loading profile"
    >
      <span
        className="size-5 animate-spin rounded-full border-2 border-muted border-t-foreground motion-reduce:animate-none"
        aria-hidden="true"
      />
    </div>
  );
}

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
          <Route
            path={shellConfig.routes.profilePath}
            element={
              <Suspense fallback={<ProfilePageFallback />}>
                <ProfilePage />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to={shellConfig.routes.catalog()} replace />} />
        </Routes>
      </div>
    </div>
  );
}
