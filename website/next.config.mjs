import path from "node:path";
export default {
  output: "export",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  devIndicators: false,
  turbopack: { root: path.resolve(".") },
};
