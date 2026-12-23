import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NITSU SHAPEWEAR",
    short_name: "NITSU",
    description: "Sculpting silhouettes & second-skin shapewear.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf5ef",
    theme_color: "#faf5ef",
    icons: [
      {
        src: "/nitsu-logo.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
