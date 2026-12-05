import "../globals.css";

// The resume keeps its own Tailwind styles and faces, separate from the site's design.
export default function ResumeLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen font-sans antialiased">{children}</div>;
}
