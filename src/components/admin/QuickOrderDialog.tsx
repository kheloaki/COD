"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { getTenantSelection } from "@/lib/tenant-client";
import { getFrenchOzonCityOptions } from "@/lib/ozon-city-options";
import { useCurrency } from "@/hooks/use-currency";
import { toast } from "sonner";
import { Plus } from "lucide-react";

type ProductVariant = {
  id: string;
  name: string;
  priceInt: number;
  stockQty: number;
  sku?: string | null;
};

type Product = {
  id: string;
  title: string;
  priceInt: number;
  stockQty?: number;
  variants?: ProductVariant[];
};
type Tenant = { id: string; name: string };

const ORDER_SOURCES = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "website", label: "Website" },
  { value: "phone", label: "Phone" },
  { value: "social_media", label: "Social Media" },
  { value: "email", label: "Email" },
  { value: "walk_in", label: "Walk-in" },
  { value: "manual", label: "Manual" },
  { value: "other", label: "Other" },
] as const;

const CITY_OPTIONS = getFrenchOzonCityOptions().map((c) => ({
  value: c.value,
  label: c.label,
}));

export function QuickOrderDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { formatCurrency } = useCurrency();
  const [products, setProducts] = useState<Product[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [me, setMe] = useState<{ role: string; tenantId: string | null } | null>(
    null,
  );
  const [tenantId, setTenantId] = useState("");
  const [productId, setProductId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [source, setSource] = useState("whatsapp");
  const [loading, setLoading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address1, setAddress1] = useState("");

  const cityOptions = useMemo(() => CITY_OPTIONS, []);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId],
  );
  const variants = selectedProduct?.variants ?? [];
  const hasVariants = variants.length > 0;
  const selectedVariant = useMemo(
    () => variants.find((v) => v.id === variantId) ?? null,
    [variants, variantId],
  );
  const unitPrice =
    selectedVariant?.priceInt ?? selectedProduct?.priceInt ?? 0;

  const selectProduct = (id: string) => {
    setProductId(id);
    const product = products.find((p) => p.id === id);
    const firstVariant = product?.variants?.[0];
    setVariantId(firstVariant?.id ?? "");
  };

  useEffect(() => {
    if (!open) return;
    void (async () => {
      const meRes = await fetch("/api/admin/me");
      const meData = meRes.ok ? await meRes.json() : null;
      setMe(meData?.user ?? null);

      if (meData?.user?.role === "SUPER_ADMIN") {
        const tRes = await fetch("/api/admin/tenants");
        const tData = tRes.ok ? await tRes.json() : { tenants: [] };
        setTenants(tData.tenants ?? []);
        const sel = getTenantSelection();
        if (sel.mode === "one") setTenantId(sel.tenantId);
      } else if (meData?.user?.tenantId) {
        setTenantId(meData.user.tenantId);
      }

      const params = new URLSearchParams({ limit: "100", status: "ACTIVE" });
      const sel = getTenantSelection();
      if (sel.mode === "one") params.set("tenantId", sel.tenantId);
      const pRes = await fetch(`/api/admin/products?${params}`);
      const pData = pRes.ok ? await pRes.json() : { products: [] };
      const list = (pData.products ?? []) as Product[];
      setProducts(list);
      if (list[0]) {
        setProductId(list[0].id);
        setVariantId(list[0].variants?.[0]?.id ?? "");
      }
    })();
  }, [open]);

  useEffect(() => {
    if (!open || !tenantId || me?.role !== "SUPER_ADMIN") return;
    void (async () => {
      const params = new URLSearchParams({
        limit: "100",
        status: "ACTIVE",
        tenantId,
      });
      const pRes = await fetch(`/api/admin/products?${params}`);
      const pData = pRes.ok ? await pRes.json() : { products: [] };
      const list = (pData.products ?? []) as Product[];
      setProducts(list);
      setProductId(list[0]?.id ?? "");
      setVariantId(list[0]?.variants?.[0]?.id ?? "");
    })();
  }, [tenantId, open, me?.role]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!fullName.trim() || !phone.trim() || !address1.trim()) {
      toast.error("Name, phone and address are required");
      return;
    }
    if (!city.trim()) {
      toast.error("Select a city");
      return;
    }
    if (!productId) {
      toast.error("Select a product");
      return;
    }
    if (hasVariants && !variantId) {
      toast.error("Select a product variant");
      return;
    }

    let resolvedTenant = tenantId;
    if (!resolvedTenant) {
      if (me?.role === "SUPER_ADMIN") {
        toast.error("Select a store / tenant");
        return;
      }
      resolvedTenant = me?.tenantId ?? "";
    }
    if (!resolvedTenant) {
      toast.error("No tenant assigned");
      return;
    }

    setLoading(true);
    try {
      const body: Record<string, unknown> = {
        customer: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          city: city.trim(),
          address1: address1.trim(),
        },
        items: [
          {
            productId,
            quantity,
            ...(variantId ? { variantId } : {}),
          },
        ],
        source,
      };
      if (me?.role === "SUPER_ADMIN") body.tenantId = resolvedTenant;

      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create order");

      toast.success("Commande créée");
      onOpenChange(false);
      setFullName("");
      setPhone("");
      setCity("");
      setAddress1("");
      setQuantity(1);
      setVariantId("");
      setSource("whatsapp");
      router.push(`/admin/orders/${data.order.id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Nouvelle commande</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          {me?.role === "SUPER_ADMIN" && (
            <div className="space-y-2">
              <Label>Store</Label>
              <Select value={tenantId} onValueChange={setTenantId}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Select store" />
                </SelectTrigger>
                <SelectContent>
                  {tenants.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Source</Label>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Select source" />
              </SelectTrigger>
              <SelectContent>
                {ORDER_SOURCES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Full name</Label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Ville</Label>
            <SearchableSelect
              options={cityOptions}
              value={city}
              onValueChange={setCity}
              placeholder="Rechercher une ville…"
              searchPlaceholder="Tapez pour trouver la ville…"
              emptyText="Aucune ville"
              className="rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label>Address</Label>
            <Input
              value={address1}
              onChange={(e) => setAddress1(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
            <div className="space-y-2">
              <Label>Product</Label>
              <Select value={productId} onValueChange={selectProduct}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title}
                      {p.variants && p.variants.length > 0
                        ? ` (${p.variants.length} variants)`
                        : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Qty</Label>
              <Input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value) || 1)}
              />
            </div>
          </div>

          {hasVariants && (
            <div className="space-y-2">
              <Label>Variant *</Label>
              <Select value={variantId} onValueChange={setVariantId}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Select variant" />
                </SelectTrigger>
                <SelectContent>
                  {variants.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name}
                      {v.sku ? ` · ${v.sku}` : ""} — {formatCurrency(v.priceInt)}
                      {typeof v.stockQty === "number" ? ` (stock ${v.stockQty})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {selectedProduct && (
            <p className="text-sm text-neutral-500">
              Unit price:{" "}
              <span className="font-semibold text-slate-800">
                {formatCurrency(unitPrice)}
              </span>
              {" · "}
              Line total:{" "}
              <span className="font-semibold text-slate-800">
                {formatCurrency(unitPrice * quantity)}
              </span>
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" className="rounded-xl" disabled={loading}>
              {loading ? "Creating…" : "Create commande"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function QuickOrderButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        className="rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold shadow-sm"
        onClick={() => setOpen(true)}
      >
        <Plus className="mr-2 h-4 w-4" />
        Nouvelle commande
      </Button>
      <QuickOrderDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
