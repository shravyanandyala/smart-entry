/**
 * Runs ESLint with structuredClone polyfill so config works on Node 16.
 * Usage: node scripts/run-lint.cjs [eslint args...]
 */
const path = require("path");

// Polyfill so eslint-config-next (which uses structuredClone) works on Node 16
if (typeof globalThis.structuredClone === "undefined") {
  globalThis.structuredClone = function structuredClone(value) {
    return JSON.parse(JSON.stringify(value));
  };
}

// Run ESLint in this same process with correct argv
const eslintPath = path.resolve(__dirname, "../node_modules/eslint/bin/eslint.js");
process.argv = [process.argv[0], eslintPath, ...process.argv.slice(2)];
require(eslintPath);
