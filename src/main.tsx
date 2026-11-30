import React from "react"
import ReactDOM from "react-dom/client"
import { QueryClientProvider } from "@tanstack/react-query"
import App from "./App"
import { initTheme } from "./store/theme"
import { queryClient } from "./lib/caseData/client"
import "./lib/i18n"

import "./styles/base.css"
import "./styles/shell.css"
import "./styles/editor.css"
import "./styles/generators.css"
import "./styles/components.css"
import "./styles/intel.css"
import "./styles/forms.css"
import "./styles/canvas.css"
import "./styles/views.css"

initTheme()

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
)
