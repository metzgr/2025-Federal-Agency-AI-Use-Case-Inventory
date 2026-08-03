import { Component, lazy, Suspense, type ReactNode } from "react";
import { matchPath, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { shellConfig } from "@/config";
import { UsgBanner } from "@/components/shell/UsgBanner";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { loadApiDocsPage } from "@/lib/api-docs-page-loader";
import { loadProfilePage } from "@/lib/profile-page-loader";
import CatalogPage from "@/pages/CatalogPage";

const ProfilePage = lazy(loadProfilePage);
const ApiDocsPage = lazy(loadApiDocsPage);

function LazyPageFallback({
  label,
  showLabel = true,
}: {
  label: string;
  showLabel?: boolean;
}) {
  return (
    <div
      className="flex min-h-[50vh] items-center justify-center"
      role="status"
      aria-label={label}
    >
      <LoadingSpinner
        className="size-5"
        decorative
        label={label}
        showLabel={showLabel}
      />
    </div>
  );
}

class LazyRouteErrorBoundary extends Component<
  { children: ReactNode; message: string },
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
          {this.props.message}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => window.location.reload()}
        >
          {shellConfig.labels.retry}
        </Button>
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
            path={shellConfig.routes.apiDocsPath}
            element={
              <LazyRouteErrorBoundary message={shellConfig.labels.apiDocsError}>
                <Suspense
                  fallback={<LazyPageFallback label="Loading API documentation" />}
                >
                  <ApiDocsPage />
                </Suspense>
              </LazyRouteErrorBoundary>
            }
          />
          <Route
            path={shellConfig.routes.profilePath}
            element={
              <LazyRouteErrorBoundary message={shellConfig.labels.profileError}>
                <Suspense
                  fallback={<LazyPageFallback label="Loading" showLabel={false} />}
                >
                  <ProfilePage />
                </Suspense>
              </LazyRouteErrorBoundary>
            }
          />
          <Route path="*" element={<Navigate to={shellConfig.routes.catalog()} replace />} />
        </Routes>
      </div>
    </div>
  );
}
