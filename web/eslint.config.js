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
    languageOptions: {
      // fetch: dev-seed. window·document·getComputedStyle·SVGElement·CSSTransition: qa 의 page.evaluate 안 (브라우저에서 실행)
      globals: {
        console: "readonly", process: "readonly", Buffer: "readonly", fetch: "readonly", URL: "readonly", URLSearchParams: "readonly", Intl: "readonly", setTimeout: "readonly", clearTimeout: "readonly",
        window: "readonly", document: "readonly", navigator: "readonly", getComputedStyle: "readonly", SVGElement: "readonly", CSSTransition: "readonly",
      },
    },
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
  {
    files: ["src/client/components/ui/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [
          { group: ["**/server/**", "**/durable-objects/**"], message: "client 는 server 를 import 하지 않는다." },
          { group: ["**/features/**"], message: "components/ui 는 features 를 모른다 (도메인 단어가 든 부품은 ui 가 아니다)." },
        ],
      }],
    },
  },
  {
    files: ["src/client/**"],
    ignores: ["src/client/lib/api.ts"],
    rules: { "no-restricted-globals": ["error", { name: "fetch", message: "API 호출은 lib/api.ts 에서만." }] },
  },
);
