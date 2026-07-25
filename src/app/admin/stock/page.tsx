import { Suspense } from "react";
import { StockPageContent } from "@/components/admin/StockPageContent";

export default function StockPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-neutral-500">Loading stock…</div>}>
      <StockPageContent />
    </Suspense>
  );
}
