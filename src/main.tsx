import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "@/App";
import { shellConfig } from "@/config";
import { UiShellDataProvider } from "@/data/data-source-provider";
import {
  lazyFederalInventoryDataSource,
  preloadLazyFederalInventoryData,
} from "@/data/lazy-federal-inventory-data-source";
import "@/index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <UiShellDataProvider dataSource={lazyFederalInventoryDataSource}>
        <App />
      </UiShellDataProvider>
    </BrowserRouter>
  </React.StrictMode>,
);

const pathnameWithoutTrailingSlash =
  window.location.pathname.replace(/\/+$/, "") || "/";

if (pathnameWithoutTrailingSlash !== shellConfig.routes.apiDocsPath) {
  preloadLazyFederalInventoryData();
}
