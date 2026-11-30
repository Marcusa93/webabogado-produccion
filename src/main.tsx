import { createRoot } from "react-dom/client";
import App from "./App.tsx";
// Montserrat servida desde el propio sitio (sin Google Fonts: más rápido y
// sin pasar la IP del visitante a Google antes del consentimiento).
import "@fontsource-variable/montserrat";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
