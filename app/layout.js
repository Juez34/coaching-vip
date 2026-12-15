import "./globals.css";
import ChristmasDecor from "../components/ChristmasDecor";

export const metadata = {
  title: "Coaching VIP",
  description: "Application de coaching sportif personnalisé",
  appleWebApp: {
    capable: true,
    title: "Coaching VIP",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/coaching-vip-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/coaching-vip-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body className="text-slate-100 antialiased min-h-screen">
        <ChristmasDecor />
        {children}
      </body>
    </html>
  );
}