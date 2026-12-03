import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores([
    "dist",
    "node_modules",
    "functions/node_modules",
    "_APS_PATCH_BACKUP_*/",
    "_APS_PATCH_BACKUPS/",
    "source/",
  ]),
  {
    files: ["**/*.{js,jsx}"],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: "latest",
        ecmaFeatures: { jsx: true },
      },
    },
    rules: {
      // JSX component names and motion are referenced from JSX tags, which
      // eslint's core no-unused-vars rule does not count as ordinary reads.
      "no-unused-vars": ["error", {
        varsIgnorePattern: "^(?:[A-Z_]|motion$)",
        argsIgnorePattern: "^[A-Z_]",
      }],
    },
  },
  {
    files: ["src/**/*.{js,jsx}"],
    extends: [
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    rules: {
      // Keep these React Compiler diagnostics visible while the existing
      // components are migrated incrementally; fundamental Hook rules remain errors.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
    },
  },
  {
    files: ["functions/**/*.js"],
    languageOptions: {
      sourceType: "commonjs",
      globals: globals.node,
    },
  },
]);
