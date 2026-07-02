import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Push notifications simply won't be available — nothing else depends on this.
    });
  });
}

createRoot(document.getElementById("root")!).render(<App />);
