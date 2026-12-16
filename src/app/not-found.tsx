import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="page-content">
      <h1 className="page-title">Page not found</h1>
      <p className="page-description">
        This route is not part of the XORN foundation.
      </p>
      <Link href="/" className={buttonVariants()}>
        Return to overview
      </Link>
    </div>
  );
}
