import { redirect } from "next/navigation";

/** Cities are loaded from Ozon JSON — no admin page needed. */
export default function CitiesPage() {
  redirect("/admin/orders");
}
