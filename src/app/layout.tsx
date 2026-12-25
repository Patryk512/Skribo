import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Skribo — Twórz. Publikuj. Bądź sobą.",
  description: "Odkrywaj opowiadania, fotografie i ilustracje.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  );
}
