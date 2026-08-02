import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "@/App";
import { TooltipProvider } from "@/components/ui/tooltip";
import { UiShellDataProvider, federalInventoryDataSource } from "@/data";
import "@/index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <UiShellDataProvider dataSource={federalInventoryDataSource}>
        <TooltipProvider delayDuration={150}>
          <App />
        </TooltipProvider>
      </UiShellDataProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
