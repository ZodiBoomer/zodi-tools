import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Google Docs Bridge",
  description: "Private, document-scoped Google Docs integration."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body style={{ margin: 0, background: "#f7f7fb", color: "#171923", fontFamily: "Arial, sans-serif" }}>{children}</body></html>;
}
