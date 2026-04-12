import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initializeAppStorageVersion, repairCorruptedAppStorage } from "./lib/storage";

initializeAppStorageVersion();
repairCorruptedAppStorage();

createRoot(document.getElementById("root")!).render(<App />);
