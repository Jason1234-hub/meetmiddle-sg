import type { MetadataRoute } from "next";

/** Lets people add the app to their home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Meet in the middle",
    short_name: "meetmiddle",
    description: "A fair spot by MRT and bus, and a place to go.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5f0",
    theme_color: "#0f766e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
