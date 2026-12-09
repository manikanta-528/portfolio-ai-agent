// ===== frontend/src/main.jsx =====
// Entry point of the React application (loaded by index.html).

// Core React library (needed for StrictMode).
import React from "react";
// ReactDOM connects React components to the real browser DOM.
import ReactDOM from "react-dom/client";
// Root UI component of our portfolio page.
import App from "./App.jsx";
// Global stylesheet applied across the entire app.
import "./App.css";

// 1. Find the <div id="root"></div> element inside index.html.
// 2. Create a React 18 root on that element.
// 3. Render <App /> inside <React.StrictMode> (StrictMode runs extra checks in dev to catch bugs early).
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
