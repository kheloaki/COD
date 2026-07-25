import { redirect } from "next/navigation";

export default function StockHistoryRoutePage() {
  redirect("/admin/stock?tab=history");
}
