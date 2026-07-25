"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import {
  StoreShell,
  formatMoney,
  ProductImageFallback,
  DAWN_BANNER_IMAGE,
} from "@/components/store/StoreShell";

export default function StoreHomePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const tenant = useQuery(api.store.getBySlug, { slug });
  const products = useQuery(api.store.listProducts, { slug });

  if (tenant === undefined || products === undefined) {
    return (
      <div className="store-root flex min-h-screen items-center justify-center text-[#6b6b6b]">
        Loading…
      </div>
    );
  }

  if (tenant === null) {
    return (
      <div className="store-root flex min-h-screen items-center justify-center text-[#6b6b6b]">
        Store not found
      </div>
    );
  }

  const symbol = tenant.currencySymbol || tenant.currency || "DH";
  const position =
    tenant.currencyPosition === "before" ? "before" : "after";
  const bannerImage =
    products.find((p) => p.imageUrl)?.imageUrl || DAWN_BANNER_IMAGE;

  return (
    <StoreShell slug={slug} name={tenant.name}>
      {/* Image banner — Dawn default */}
      <section className="dawn-banner">
        <div className="dawn-banner__media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bannerImage} alt="" />
          <div className="dawn-banner__overlay" />
        </div>
        <div className="dawn-banner__box">
          <h1 className="dawn-banner__heading">Browse our latest products</h1>
          <p className="dawn-banner__text">
            {tenant.description ||
              "Discover products you’ll love — pay cash on delivery."}
          </p>
          <a href="#featured" className="dawn-btn">
            Shop all
          </a>
        </div>
      </section>

      {/* Featured collection */}
      <section id="featured" className="dawn-section">
        <div className="dawn-page">
          <h2 className="dawn-section__title">Featured products</h2>
          <div className="dawn-grid">
            {products.map((product) => (
              <Link
                key={product.id}
                href={`/s/${slug}/p/${product.slug}`}
                className="dawn-card"
              >
                <div className="dawn-card__media">
                  {product.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={product.imageUrl} alt={product.title} />
                  ) : (
                    <ProductImageFallback title={product.title} />
                  )}
                </div>
                <div className="dawn-card__info">
                  <h3 className="dawn-card__title">{product.title}</h3>
                  <p className="dawn-card__price">
                    {formatMoney(product.priceInt, symbol, position)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
          {products.length === 0 && (
            <p className="text-center text-[#6b6b6b]">
              No products yet. Add products from your admin catalog.
            </p>
          )}
        </div>
      </section>

      {/* Multicolumn — Dawn default-style info row */}
      <section className="dawn-section" style={{ paddingTop: 0 }}>
        <div className="dawn-page dawn-multicolumn">
          <div>
            <h3>Cash on delivery</h3>
            <p>Pay when your order arrives — no online payment needed.</p>
          </div>
          <div>
            <h3>Phone confirmation</h3>
            <p>We call to confirm every order before shipping.</p>
          </div>
          <div>
            <h3>Local delivery</h3>
            <p>Fast delivery across your city and nearby areas.</p>
          </div>
        </div>
      </section>
    </StoreShell>
  );
}
