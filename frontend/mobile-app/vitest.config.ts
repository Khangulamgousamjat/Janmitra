import path from "path";

export default {
  define: {
    __DEV__: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@janmitra/shared": path.resolve(__dirname, "../shared/src/index.ts"),
    },
  },
  test: {
    globals: false,
    environment: "node",
  },
};
