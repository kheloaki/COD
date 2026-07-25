"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import { StoreShell } from "@/components/store/StoreShell";
import { Suspense } from "react";

function SuccessBody({ slug }: { slug: string }) {
  const search = useSearchParams();
  const orderNumber = search.get("order");

  return (
    <div className="dawn-page py-24 text-center">
      <h1
        style={{
          fontSize: "clamp(28px, 4vw, 40px)",
          fontWeight: 600,
          letterSpacing: "0.04em",
        }}
      >
        Thank you for your order
      </h1>
      <p className="mx-auto mt-4 max-w-lg text-[15px] text-[#6b6b6b]">
        We’ll call you to confirm. Pay cash on delivery when your order arrives.
      </p>
      {orderNumber && (
        <p className="mt-8 text-[14px] tracking-wide">
          Order <strong>{orderNumber}</strong>
        </p>
      )}
      <Link
        href={`/s/${slug}`}
        className="dawn-btn dawn-btn--solid"
        style={{ marginTop: "28px" }}
      >
        Continue shopping
      </Link>
    </div>
  );
}

export default function SuccessPage() {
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
      <Suspense>
        <SuccessBody slug={params.slug} />
      </Suspense>
    </StoreShell>
  );
}
