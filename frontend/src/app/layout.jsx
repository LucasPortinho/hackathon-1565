import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist/700.css";
import "@fontsource/geist-mono/400.css";
import "@fontsource/geist-mono/500.css";
import "../design/tokens.css";
import "./globals.css";

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")),
  title: "Emprio — o copiloto do MEI carioca",
  description: "Assistente para o MEI do Rio de Janeiro: notas, clientes, finanças e o teto do ano, num só lugar.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Emprio",
    title: "Emprio — o copiloto do MEI carioca",
    description: "Assistente para o MEI do Rio de Janeiro: notas, clientes, finanças e o teto do ano, num só lugar.",
    images: [{ url: "/img/86f43de7812393ead5aae256baeb816c.jpg", alt: "Cabeleireira sorrindo enquanto usa o celular no salão" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#FFFFFF" };

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
