import type { Metadata } from "next";
import localFont from "next/font/local";
import { Providers } from "./providers";
import "./globals.css";

// Bundled from Fontsource (OFL-1.1) rather than next/font/google, so builds never download fonts.
const noto = localFont({
  variable: "--font-noto",
  src: "../../node_modules/@fontsource-variable/noto-sans/files/noto-sans-latin-wght-normal.woff2",
  weight: "100 900",
});
const notoMyanmar = localFont({
  variable: "--font-myanmar",
  src: "../../node_modules/@fontsource-variable/noto-sans-myanmar/files/noto-sans-myanmar-myanmar-wght-normal.woff2",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "RetailPOS",
  description: "Point of sale and back office for retail shops",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${noto.variable} ${notoMyanmar.variable}`}>
      <body className="bg-muted antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
