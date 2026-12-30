import type { Status } from "@/lib/types";

/** One set: 24px box, 2px strokes. The three state marks match DESIGN.md. */
export function StateIcon({ status }: { status: Status }) {
  return (
    <svg className={`si si-${status}`} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="4" />
      {status === "confirmed" && <path d="M7 12.5l3.4 3.4L17 8.600" />}
      {status === "unclear" && <path d="M6 13.300c1.900-3.600 4-3.600 6-1.300s4.100 2.300 6-1.300" />}
    </svg>
  );
}
const paths = {
  copy: "M9 9h11v11H9zM15 9V4H4v11h5",
  down: "M12 4v11M7 11l5 5 5-5M5 20h14",
  up: "M12 16V5M7 9l5-5 5 5M5 20h14",
  close: "M6 6l12 12M18 6L6 18",
  next: "M5 12h14M13 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
};
export const Icon = ({ name }: { name: keyof typeof paths }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>;
export const STATUS_LABEL: Record<Status, string> = { confirmed: "Confirmed", unclear: "Unclear", missing: "Missing" };
