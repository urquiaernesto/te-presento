import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Te Presento · Builder Day San Salvador",
  description: "Descubrí quién en esta sala necesita lo que vos ofrecés y, si ambos quieren, conocelo.",
};

export const viewport: Viewport = { themeColor: "#f7f2df", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-SV">
      <body>{children}</body>
    </html>
  );
}
