// ===== frontend/vite.config.js =====
// Vite configuration file: tells Vite how to build and serve this project.

// Helper function from Vite that provides type checking and editor autocomplete for config options.
import { defineConfig } from "vite";

// Official Vite plugin that compiles React JSX syntax into standard JavaScript and enables Fast Refresh.
import react from "@vitejs/plugin-react";

// Export the configuration with the React plugin enabled.
export default defineConfig({ plugins: [react()] });
