import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EightTon",
  description: "AI Assistant",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          (function() {
            var theme = localStorage.getItem('theme') || 'dark';
            document.documentElement.setAttribute('data-theme', theme);
          })();
        ` }} />
      </head>
      <body className="antialiased" style={{ zoom: 0.9 }}>
        {children}
      </body>
    </html>
  );
}
