"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

/** The main action is a button everywhere except on its own page, where the form's button takes over. */
export default function MainNav() {
  const path = usePathname();
  const here = (href: string) => (path === href ? "page" : undefined);
  if (path === "/confirm") return null; // A client who opens a link has one job there.
  return (
    <nav aria-label="Main">
      <Link href="/accuracy" aria-current={here("/accuracy")} className="nav-more">Accuracy</Link>
      <Link href="/review" aria-current={here("/review")} className={path === "/review" ? undefined : "btn btn-gold nav-cta"}>Review a request{path !== "/review" && <Icon name="next" />}</Link>
    </nav>
  );
}
