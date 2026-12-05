import "./site.css";
import Motion from "@/components/site/Motion";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <div className="cursor" aria-hidden="true"><span /></div>
      <div className="toast" role="status" aria-live="polite" />
      <div className="grain" aria-hidden="true" />
      <Motion />
    </>
  );
}
