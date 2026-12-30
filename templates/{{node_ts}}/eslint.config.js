import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import js from "@eslint/js";
import vitest from "@vitest/eslint-plugin";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

import packageJson from "./package.json" with { type: "json" };
import commentRules, { githubRepository } from "./scripts/eslint-comment-rules.js";

const repository = githubRepository(packageJson.repository);

export default defineConfig(
  globalIgnores(["dist/", "coverage/"]),
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  js.configs.recommended,
  {
    plugins: { "@eslint-community/eslint-comments": eslintComments },
    rules: {
      "@eslint-community/eslint-comments/require-description": [
        "error",
        { ignore: ["eslint-enable"] },
      ],
      complexity: "error",
    },
  },
  {
    plugins: { comments: commentRules },
    rules: {
      "comments/no-history-comment": ["error", { repository }],
      "comments/max-comment-lines": "error",
      "comments/no-history-title": ["error", { repository }],
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      "@typescript-eslint/no-unsafe-type-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { considerDefaultExhaustiveForUnions: true },
      ],
    },
  },
  {
    files: ["tests/**/*.{ts,tsx}"],
    extends: [vitest.configs.recommended],
    // Passing a mocked method to `expect` does not call it.
    rules: { "@typescript-eslint/unbound-method": "off" },
  },
);
