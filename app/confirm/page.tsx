import type { Metadata } from "next";
import ConfirmForm from "@/components/ConfirmForm";
export const metadata: Metadata = { title: "Check your project brief", robots: { index: false }, referrer: "no-referrer" };
export default function Page() { return <main id="main"><ConfirmForm /></main>; }
