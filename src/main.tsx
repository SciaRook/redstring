import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import { initTheme } from "./store/theme"
import "./lib/i18n"
import "./styles.css"

initTheme()

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
