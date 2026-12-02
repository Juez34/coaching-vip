export default function manifest() {
  return {
    id: "/",
    name: "Coaching VIP",
    short_name: "Coaching VIP",
    description: "Application de coaching sportif et de suivi des entraînements.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#090b13",
    theme_color: "#090b13",
    icons: [
      {
        src: "/icons/coaching-vip-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/coaching-vip-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/coaching-vip-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
