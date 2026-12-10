// Test setup for the parser. Run with: npm test
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["parser/tests/**/*.test.ts"],
  },
});
