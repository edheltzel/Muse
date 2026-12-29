import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: { ignorePatterns: ["plugins/Muse/vendor/**", "plugins/Muse/design/patterns/**", "plugins/Muse/components/*.generated.*", "plugins/Muse/components/*/README.md", "tests/fixtures/review/**"] },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
});
