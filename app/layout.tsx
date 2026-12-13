import type { Metadata } from "next";
import { headers } from "next/headers";
import { Archivo, Geist_Mono, Titillium_Web } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// ponytail: JS-disabled visitors fall back to the light palette regardless of OS preference —
// acceptable, the app is a JS-dependent PWA already.

// Display face: condensed (wdth axis) uppercase poster type, see .font-display in globals.css.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const titillium = Titillium_Web({
  variable: "--font-titillium",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Fatto",
  description: "Le nostre ricette, sempre a portata di mano",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport = {
  // browser chrome follows the OS scheme (an in-app theme override can't reach this meta tag)
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eceeee" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1012" },
  ],
  viewportFit: "cover" as const,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="it"
      suppressHydrationWarning
      className={`${titillium.variable} ${geistMono.variable} ${archivo.variable} h-full antialiased`}
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
