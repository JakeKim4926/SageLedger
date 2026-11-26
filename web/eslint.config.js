// 의존 방향과 명명 규칙을 에러로 막는다 (.claude/skills/web-conventions).

import js from "@eslint/js";
import tseslint from "typescript-eslint";

const noDefaultExport = {
  selector: "ExportDefaultDeclaration",
  message: "named export 만 쓴다 (web-conventions). Worker 진입점만 예외.",
};

export default tseslint.config(
  { ignores: ["node_modules", ".wrangler", "dist", "public"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    rules: { "no-restricted-syntax": ["error", noDefaultExport] },
  },
  { files: ["src/server/index.ts"], rules: { "no-restricted-syntax": "off" } },
  {
    files: ["scripts/**"], // Node 로 실행하는 도구 스크립트
    languageOptions: { globals: { console: "readonly", process: "readonly", Buffer: "readonly" } },
  },
  {
    files: ["src/shared/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["**/server/**", "**/client/**", "**/durable-objects/**", "hono", "hono/*"],
          message: "shared 는 아무것도 import 하지 않는다 (순수 TypeScript)." }],
      }],
    },
  },
  {
    files: ["src/server/routes/**", "src/server/middleware/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["**/storage/**"], message: "routes·middleware → services → storage 순서로만." }],
      }],
    },
  },
  {
    files: ["src/server/services/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["**/routes/**", "**/middleware/**"], message: "services 는 routes·middleware 를 모른다." }],
      }],
    },
  },
  {
    files: ["src/server/storage/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["**/services/**", "**/routes/**", "**/middleware/**"],
          message: "storage 는 shared 만 import 한다 (routes → services → storage → shared)." }],
      }],
    },
  },
  {
    files: ["src/client/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["**/server/**", "**/durable-objects/**"], message: "client 는 server 를 import 하지 않는다." }],
      }],
    },
  },
);
