"use client";

import Link from "next/link";
import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  COUNTRIES,
  CURRENCIES,
  STORE_CATEGORIES,
  slugify,
} from "@/lib/store-options";

type AuthMode = "signIn" | "signUp";

export function SignInForm({ mode }: { mode: AuthMode }) {
  const { signIn } = useAuthActions();
  const onboard = useMutation(api.tenants.onboardFromSignup);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [storeName, setStoreName] = useState("");
  const [storeSlug, setStoreSlug] = useState("");
  const [country, setCountry] = useState("MA");
  const [currency, setCurrency] = useState("MAD");
  const [storeCategory, setStoreCategory] = useState("fashion");
  const [confirmationFee, setConfirmationFee] = useState("10");
  const [shippingFee, setShippingFee] = useState("0");

  const countryMeta = useMemo(
    () => COUNTRIES.find((c) => c.value === country),
    [country],
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        setLoading(true);
        const formData = new FormData(event.currentTarget);

        void (async () => {
          try {
            const email = String(formData.get("email") ?? "").trim();
            const password = String(formData.get("password") ?? "");
            await signIn("password", { email, password, flow: mode });
            if (mode === "signUp") {
              await onboard({
                storeName: storeName.trim(),
                storeSlug: storeSlug.trim() || slugify(storeName),
                country,
                currency,
                storeCategory,
                confirmationFeePerDelivered: Number(confirmationFee) || 0,
                defaultShippingFee: Number(shippingFee) || 0,
              });
            }
            router.push("/admin/dashboard");
          } catch (err) {
            const raw =
              err instanceof Error ? err.message : "Authentication failed";
            const lower = raw.toLowerCase();
            if (
              lower.includes("invalidaccountid") ||
              lower.includes("invalid credentials")
            ) {
              setError(
                mode === "signIn"
                  ? "Invalid email or password. Production is a new database — create an account on Sign up first."
                  : "Could not create account. Try a different email.",
              );
            } else if (lower.includes("server error")) {
              setError(
                mode === "signIn"
                  ? "Sign-in failed. If this is your first time in production, use Sign up to create an account."
                  : "Sign-up failed on the server. Try again in a moment.",
              );
            } else if (lower.includes("already exists") || lower.includes("already used")) {
              setError("An account with this email already exists. Sign in instead.");
            } else {
              setError(raw);
            }
          } finally {
            setLoading(false);
          }
        })();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="you@company.com"
          required
          autoComplete="email"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          placeholder="••••••••"
          required
          autoComplete={mode === "signIn" ? "current-password" : "new-password"}
        />
      </div>

      {mode === "signUp" && (
        <div className="space-y-4 rounded-2xl border border-neutral-200 bg-neutral-50/80 p-4">
          <p className="text-sm font-semibold text-slate-800">Your store</p>

          <div className="space-y-2">
            <Label htmlFor="storeName">Store name</Label>
            <Input
              id="storeName"
              value={storeName}
              onChange={(e) => {
                setStoreName(e.target.value);
                if (!storeSlug || storeSlug === slugify(storeName)) {
                  setStoreSlug(slugify(e.target.value));
                }
              }}
              placeholder="My Brand"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="storeSlug">Store slug</Label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-neutral-400">/s/</span>
              <Input
                id="storeSlug"
                value={storeSlug}
                onChange={(e) => setStoreSlug(slugify(e.target.value))}
                placeholder="my-brand"
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Country</Label>
              <Select
                value={country}
                onValueChange={(v) => {
                  setCountry(v);
                  const meta = COUNTRIES.find((c) => c.value === v);
                  if (meta) setCurrency(meta.currency);
                }}
              >
                <SelectTrigger className="rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger className="rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Store category</Label>
            <Select value={storeCategory} onValueChange={setStoreCategory}>
              <SelectTrigger className="rounded-xl bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STORE_CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="confirmationFee">
                Confirmation fee / delivered
              </Label>
              <Input
                id="confirmationFee"
                type="number"
                min={0}
                step="0.01"
                value={confirmationFee}
                onChange={(e) => setConfirmationFee(e.target.value)}
                placeholder="10"
              />
              <p className="text-xs text-neutral-400">
                Default price credited per delivered order (
                {countryMeta?.symbol ?? currency})
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="shippingFee">Extra delivery fee (optional)</Label>
              <Input
                id="shippingFee"
                type="number"
                min={0}
                step="0.01"
                value={shippingFee}
                onChange={(e) => setShippingFee(e.target.value)}
                placeholder="0"
              />
              <p className="text-xs text-neutral-400">
                Leave 0 if delivery is included in product price. Call center can
                add extras per order.
              </p>
            </div>
          </div>
        </div>
      )}

      <input name="flow" type="hidden" value={mode} />

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <Button type="submit" className="w-full rounded-xl" disabled={loading}>
        {loading
          ? "Please wait…"
          : mode === "signIn"
            ? "Sign in"
            : "Create store & account"}
      </Button>

      <p className="w-full text-center text-sm text-neutral-500">
        {mode === "signIn" ? (
          <>
            Need an account?{" "}
            <Link
              href="/signup"
              className="font-medium text-neutral-800 hover:underline"
            >
              Sign up with your store
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link
              href="/signin"
              className="font-medium text-neutral-800 hover:underline"
            >
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
