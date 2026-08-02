import { Component, lazy, Suspense, type ReactNode } from "react";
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

class ProfileRouteErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-6 text-center"
        role="alert"
      >
        <p className="text-sm text-muted-foreground">
          {shellConfig.labels.profileError}
        </p>
        <button
          type="button"
          className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium shadow-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => window.location.reload()}
        >
          {shellConfig.labels.retry}
        </button>
      </div>
    );
  }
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
              <ProfileRouteErrorBoundary>
                <Suspense fallback={<ProfilePageFallback />}>
                  <ProfilePage />
                </Suspense>
              </ProfileRouteErrorBoundary>
            }
          />
          <Route path="*" element={<Navigate to={shellConfig.routes.catalog()} replace />} />
        </Routes>
      </div>
    </div>
  );
}
