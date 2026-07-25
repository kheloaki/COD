"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import {
  StoreShell,
  formatMoney,
  ProductImageFallback,
} from "@/components/store/StoreShell";
import { useCart } from "@/components/store/cart";
import { toast } from "sonner";

function CartCheckout({ slug }: { slug: string }) {
  const router = useRouter();
  const tenant = useQuery(api.store.getBySlug, { slug });
  const placeOrder = useMutation(api.store.placeOrder);
  const { items, subtotal, setQty, remove, clear } = useCart();
  const [loading, setLoading] = useState(false);

  if (tenant === undefined) {
    return <p className="dawn-page py-16 text-[#6b6b6b]">Loading…</p>;
  }
  if (tenant === null) {
    return <p className="dawn-page py-16 text-[#6b6b6b]">Store not found</p>;
  }

  const symbol = tenant.currencySymbol || tenant.currency || "DH";
  const position =
    tenant.currencyPosition === "before" ? "before" : "after";
  // Product price includes livraison by default.
  const total = subtotal;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (items.length === 0) {
      toast.error("Your cart is empty");
      return;
    }
    const form = new FormData(event.currentTarget);
    setLoading(true);
    try {
      const result = await placeOrder({
        slug,
        customer: {
          fullName: String(form.get("fullName") || ""),
          phone: String(form.get("phone") || ""),
          city: String(form.get("city") || "") || undefined,
          address1: String(form.get("address1") || ""),
          address2: String(form.get("address2") || "") || undefined,
          notes: String(form.get("notes") || "") || undefined,
        },
        items: items.map((item) => ({
          productId: item.productId as Id<"products">,
          quantity: item.quantity,
        })),
      });
      clear();
      toast.success(`Order ${result.orderNumber} placed`);
      router.push(`/s/${slug}/success?order=${result.orderNumber}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Checkout failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="dawn-page dawn-product">
      <div>
        <h1
          style={{
            fontSize: "clamp(28px, 4vw, 36px)",
            fontWeight: 600,
            letterSpacing: "0.04em",
            marginBottom: "20px",
          }}
        >
          Your cart
        </h1>

        {items.length === 0 ? (
          <div>
            <p className="text-[#6b6b6b]" style={{ fontSize: "15px" }}>
              Your cart is empty
            </p>
            <Link
              href={`/s/${slug}#featured`}
              className="dawn-btn dawn-btn--solid"
            >
              Continue shopping
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <div
                key={item.productId}
                className="flex items-center gap-4 border-b border-[#e3e3e3] pb-4"
              >
                <div className="h-24 w-24 shrink-0 overflow-hidden bg-[#f3f3f3]">
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ProductImageFallback title={item.title} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p style={{ fontWeight: 600, fontSize: "15px" }}>
                    {item.title}
                  </p>
                  <p className="text-[#6b6b6b]" style={{ fontSize: "14px" }}>
                    {formatMoney(item.priceInt, symbol, position)}
                  </p>
                </div>
                <input
                  className="dawn-qty"
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) =>
                    setQty(item.productId, Number(e.target.value) || 1)
                  }
                />
                <button
                  type="button"
                  className="text-[13px] text-[#6b6b6b] hover:underline"
                  onClick={() => remove(item.productId)}
                >
                  Remove
                </button>
              </div>
            ))}

            <div className="space-y-2 pt-4" style={{ fontSize: "15px" }}>
              <div className="flex justify-between text-[#6b6b6b]">
                <span>Subtotal</span>
                <span>{formatMoney(subtotal, symbol, position)}</span>
              </div>
              <div className="flex justify-between text-[#6b6b6b]">
                <span>Shipping</span>
                <span>Included</span>
              </div>
              <div
                className="flex justify-between border-t border-[#e3e3e3] pt-3"
                style={{ fontWeight: 600 }}
              >
                <span>Total</span>
                <span>{formatMoney(total, symbol, position)}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={onSubmit}>
        <h2
          style={{
            fontSize: "24px",
            fontWeight: 600,
            letterSpacing: "0.04em",
            marginBottom: "8px",
          }}
        >
          Checkout
        </h2>
        <p className="mb-6 text-[14px] text-[#6b6b6b]">
          Cash on delivery — we’ll confirm by phone.
        </p>
        <label className="dawn-field">
          Full name
          <input name="fullName" required />
        </label>
        <label className="dawn-field">
          Phone
          <input name="phone" required />
        </label>
        <label className="dawn-field">
          City
          <input name="city" />
        </label>
        <label className="dawn-field">
          Address
          <input name="address1" required />
        </label>
        <label className="dawn-field">
          Order notes (optional)
          <textarea name="notes" rows={3} />
        </label>
        <button
          type="submit"
          className="dawn-btn dawn-btn--solid w-full"
          style={{ marginTop: "0.8rem", width: "100%" }}
          disabled={loading || items.length === 0}
        >
          {loading ? "Placing order…" : "Place order"}
        </button>
      </form>
    </div>
  );
}

export default function CartPage() {
  const params = useParams<{ slug: string }>();
  const tenant = useQuery(api.store.getBySlug, { slug: params.slug });

  if (!tenant) {
    return (
      <div className="store-root flex min-h-screen items-center justify-center text-[#6b6b6b]">
        Loading…
      </div>
    );
  }

  return (
    <StoreShell slug={params.slug} name={tenant.name}>
      <CartCheckout slug={params.slug} />
    </StoreShell>
  );
}
