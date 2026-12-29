import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["vendor/", "dist/", "shots/", "node_modules/"] },
  js.configs.recommended,
  { languageOptions: { ecmaVersion: 2025, sourceType: "module", globals: globals.node } },
  { files: ["src/player/**", "src/check/in-page.js", "browser-tests/**", "lessons/**/scene.mjs", "skills/**/scene.mjs", "src/drawing/**"], languageOptions: { globals: globals.browser } },
];
