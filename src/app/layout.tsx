import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AtlasFeed | Geofeed operations",
  description: "Multi-user network geofeed management and publication.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
