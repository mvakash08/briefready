import type { Metadata } from "next";
import Workspace from "@/components/Workspace";
export const metadata: Metadata = { title: "Review a request" };
export default function Page() { return <main id="main">
  {/* Hides the empty form while a saved review loads, so it does not flash. */}
  <script dangerouslySetInnerHTML={{ __html: `try{if(/"messages":\\[\\{/.test(localStorage.getItem("briefready:v1")))document.documentElement.dataset.saved=""}catch{}` }} />
  <Workspace /></main>; }
