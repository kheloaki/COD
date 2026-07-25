"use client";

import { useParams } from "next/navigation";
import { OrderDetails } from "@/components/admin/OrderDetails";

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  return <OrderDetails orderId={params.id} />;
}
