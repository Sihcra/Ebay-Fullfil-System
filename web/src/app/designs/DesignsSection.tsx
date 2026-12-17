import { searchDesigns } from "@/lib/repo"
import { DesignsTable } from "./DesignsTable"

/** The design catalog is large (10k+ rows), so the table loads one page at a time. */
export function DesignsSection() {
  return <DesignsTable initial={searchDesigns("", 1)} />
}
