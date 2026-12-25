window.__ModuleLoader__.load({
  id: "dsh-image-recognition",
  factory(require) {
    const h = require("react").createElement;
    function Icon({ size = 18 } = {}) {
      return h(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          stroke: "currentColor",
          fill: "none",
          strokeWidth: 1.8,
          strokeLinejoin: "round",
        },
        h("path", { d: "M2 16h20v3H2zM4 16a8 8 0 0 1 16 0M10 12V5h4v7" }),
      );
    }
    function Page() {
      return h("iframe", {
        title: "图像识别",
        srcDoc: __WORKBENCH_HTML__,
        style: {
          display: "block",
          width: "100%",
          height: "100%",
          flex: 1,
          border: 0,
          minWidth: 0,
        },
      });
    }
    return {
      isPlugin: true,
      inject: ["slots"],
      apply(ctx) {
        ctx.slots.inject("sidebar.panellist", () =>
          ctx.slots.register(
            {
              name: "sidebar.panellist",
              id: "image-recognition",
              order: 8,
              label: () => "图像识别",
            },
            Icon,
          ),
        );
        ctx.slots.inject("main", () =>
          ctx.slots.register({ name: "main", key: "image-recognition" }, Page),
        );
      },
    };
  },
});
