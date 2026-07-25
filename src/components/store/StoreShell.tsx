import Link from "next/link";
import { ReactNode } from "react";
import { CartProvider, useCart } from "@/components/store/cart";
import { Search, ShoppingBag } from "lucide-react";
import "./store.css";

function StoreHeader({ slug, name }: { slug: string; name: string }) {
  const { count } = useCart();
  return (
    <header className="dawn-header">
      <div className="dawn-page dawn-header-inner">
        <nav className="dawn-nav" aria-label="Main">
          <Link href={`/s/${slug}#featured`}>Catalog</Link>
          <Link href={`/s/${slug}/cart`}>Cart</Link>
        </nav>
        <Link href={`/s/${slug}`} className="dawn-logo">
          {name}
        </Link>
        <div className="flex items-center gap-1">
          <span className="dawn-icon-btn" aria-hidden>
            <Search className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <Link
            href={`/s/${slug}/cart`}
            className="dawn-icon-btn"
            aria-label={`Cart, ${count} items`}
          >
            <ShoppingBag className="h-5 w-5" strokeWidth={1.5} />
            {count > 0 && <span className="dawn-cart-count">{count}</span>}
          </Link>
        </div>
      </div>
    </header>
  );
}

function StoreFooter({ slug, name }: { slug: string; name: string }) {
  return (
    <footer className="dawn-footer">
      <div className="dawn-page dawn-footer-grid">
        <div>
          <h2>{name}</h2>
          <p>
            Order online and pay cash on delivery. We confirm every order by
            phone before shipping.
          </p>
        </div>
        <div>
          <h2>Quick links</h2>
          <ul>
            <li>
              <Link href={`/s/${slug}`}>Home</Link>
            </li>
            <li>
              <Link href={`/s/${slug}#featured`}>Catalog</Link>
            </li>
            <li>
              <Link href={`/s/${slug}/cart`}>Cart</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2>Policy</h2>
          <ul>
            <li>Cash on delivery</li>
            <li>Phone confirmation</li>
            <li>Easy returns</li>
          </ul>
        </div>
      </div>
      <div className="dawn-page dawn-footer-bottom">
        © {new Date().getFullYear()}, {name} · Powered by COD CRM
      </div>
    </footer>
  );
}

export function StoreShell({
  slug,
  name,
  children,
}: {
  slug: string;
  name: string;
  children: ReactNode;
  heroMode?: boolean;
}) {
  return (
    <CartProvider slug={slug}>
      <div className="store-root">
        <div className="dawn-announcement">
          Welcome to our store · Cash on delivery available
        </div>
        <StoreHeader slug={slug} name={name} />
        {children}
        <StoreFooter slug={slug} name={name} />
      </div>
    </CartProvider>
  );
}

export function formatMoney(
  amountInt: number,
  symbol = "DH",
  position: "before" | "after" = "after",
) {
  const value = (amountInt / 100).toLocaleString("fr-MA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return position === "before" ? `${symbol} ${value}` : `${value} ${symbol}`;
}

export function ProductImageFallback({ title }: { title: string }) {
  const initial = title.trim().charAt(0).toUpperCase() || "P";
  return <div className="dawn-fallback">{initial}</div>;
}

/** Default Dawn-style banner image when store has no product photos yet */
export const DAWN_BANNER_IMAGE =
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=2000&q=80";
