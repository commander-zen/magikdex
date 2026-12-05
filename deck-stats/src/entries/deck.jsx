import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/styles.css";
import DeckPage from "@/pages/DeckPage";

createRoot(document.getElementById("root")).render(<StrictMode><DeckPage /></StrictMode>);
