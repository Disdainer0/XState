import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "XState - Enter your state.",
  description: "A quieter workspace for your next deep-focus session.",
  icons: {
    icon: "/XState/favicon/faviconxstate.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uk">
      <body className="app-shell">{children}</body>
    </html>
  );
}