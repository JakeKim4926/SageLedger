// 화면(React)과 Worker(Hono)를 한 서버로 띄운다. Worker 설정은 wrangler.jsonc 를 그대로 읽는다.

import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  // dev:seed·qa 가 이 주소를 쓴다 (scripts/dev-constants.mjs). 다른 서버가 5173 을 쓰고 있으면 조용히 옮기지 말고 멈춘다.
  server: { port: 5173, strictPort: true },
});
