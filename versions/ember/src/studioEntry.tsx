import { deferred } from "./deferred";
export const PortraitStudio = deferred(() =>
  import("./PortraitStudio").then((m) => m.PortraitStudio),
);
export const Sprite = deferred(() =>
  import("./PortraitStudio").then((m) => m.Sprite),
);
