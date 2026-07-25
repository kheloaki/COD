import { redirect } from "next/navigation";

export default function AddStockPage() {
  redirect("/admin/stock?tab=add");
}
