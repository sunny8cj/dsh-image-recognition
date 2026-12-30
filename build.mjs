import { readFileSync, writeFileSync } from "node:fs";
import { transformSync } from "esbuild";
const read = (p) => readFileSync("src/" + p, "utf8");
const source = read("Workbench.jsx") + "\n" + read("editor.js");
const { code } = transformSync(source, {
  loader: "jsx",
  jsxFactory: "React.createElement",
  target: "es2020",
  define: {
    __CSS__: JSON.stringify(read("workbench.css")),
    __PHOTO__: JSON.stringify(
      "data:image/jpeg;base64," +
        readFileSync("src/site.jpg").toString("base64"),
    ),
  },
});
writeFileSync(
  "lib/client.js",
  read("client.js").replace("__REACT_WORKBENCH__", () => code),
);
