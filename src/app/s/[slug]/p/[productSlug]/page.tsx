"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "../../../../../../convex/_generated/api";
import {
  StoreShell,
  formatMoney,
  ProductImageFallback,
} from "@/components/store/StoreShell";
import { useCart } from "@/components/store/cart";
import { toast } from "sonner";

function ProductBody({
  slug,
  productSlug,
}: {
  slug: string;
  productSlug: string;
}) {
  const product = useQuery(api.store.getProduct, { slug, productSlug });
  const { add } = useCart();

  if (product === undefined) {
    return <p className="dawn-page py-16 text-[#6b6b6b]">Loading…</p>;
  }
  if (product === null) {
    return <p className="dawn-page py-16 text-[#6b6b6b]">Product not found</p>;
  }

  const symbol =
    product.tenant.currencySymbol || product.tenant.currency || "DH";
  const position =
    product.tenant.currencyPosition === "before" ? "before" : "after";

  return (
    <div className="dawn-page dawn-product">
      <div className="dawn-card__media" style={{ aspectRatio: "1 / 1" }}>
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt={product.title} />
        ) : (
          <ProductImageFallback title={product.title} />
        )}
      </div>
      <div>
        <Link
          href={`/s/${slug}#featured`}
          className="text-[13px] text-[#6b6b6b] hover:underline"
        >
          ← Featured products
        </Link>
          <h1
            className="mt-4"
            style={{
              fontSize: "clamp(28px, 4vw, 40px)",
              fontWeight: 600,
              letterSpacing: "0.04em",
              marginBottom: "12px",
            }}
          >
            {product.title}
          </h1>
          <p style={{ fontSize: "18px", marginBottom: "20px" }}>
            {formatMoney(product.priceInt, symbol, position)}
          </p>
          {product.description && (
            <p
              style={{
                color: "#6b6b6b",
                fontSize: "15px",
                marginBottom: "24px",
                whiteSpace: "pre-wrap",
                maxWidth: "420px",
              }}
            >
              {product.description}
            </p>
          )}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="dawn-btn dawn-btn--solid"
            style={{ marginTop: 0 }}
            onClick={() => {
              add({
                productId: product.id,
                title: product.title,
                priceInt: product.priceInt,
                imageUrl: product.imageUrl,
              });
              toast.success("Added to cart");
            }}
          >
            Add to cart
          </button>
          <Link
            href={`/s/${slug}/cart`}
            className="dawn-btn dawn-btn--outline"
            style={{ marginTop: 0 }}
          >
            View cart
          </Link>
        </div>
        <p className="mt-6 text-[13px] text-[#6b6b6b]">
          Payment: Cash on delivery
        </p>
      </div>
    </div>
  );
}

export default function ProductPage() {
  const params = useParams<{ slug: string; productSlug: string }>();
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
      <ProductBody slug={params.slug} productSlug={params.productSlug} />
    </StoreShell>
  );
}
