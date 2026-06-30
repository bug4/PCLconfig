import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// base: "./" makes the build work on any path / static host
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
});
