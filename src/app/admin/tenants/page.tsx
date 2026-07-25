"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ExternalLink, Plus, Store } from "lucide-react";

export default function TenantsPage() {
  const me = useQuery(api.users.me);
  const tenants = useQuery(api.tenants.list);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const canCreate = me?.role === "SUPER_ADMIN";

  function slugify(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Enter a brand name");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim() || slugify(name),
          withDefaults: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create tenant");
      toast.success(`Tenant created — store ready at ${data.storeUrl}`);
      setName("");
      setSlug("");
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Tenants</h1>
          <p className="mt-2 text-lg font-medium text-neutral-400">
            Create a brand and open its basic storefront
          </p>
        </div>
        {canCreate && (
          <Button className="rounded-xl" onClick={() => setOpen((v) => !v)}>
            <Plus className="mr-2 h-4 w-4" />
            {open ? "Close" : "New tenant"}
          </Button>
        )}
      </div>

      {open && canCreate && (
        <form
          onSubmit={onSubmit}
          className="max-w-xl space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm"
        >
          <div className="space-y-2">
            <Label htmlFor="name">Brand name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slug || slug === slugify(name)) {
                  setSlug(slugify(e.target.value));
                }
              }}
              placeholder="My Brand"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="slug">Store URL slug</Label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-neutral-400">/s/</span>
              <Input
                id="slug"
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="my-brand"
                required
              />
            </div>
          </div>
          <p className="text-sm text-neutral-500">
            Creates warehouse, a General category, and one sample product so the
            store works immediately.
          </p>
          <Button type="submit" className="rounded-xl" disabled={loading}>
            {loading ? "Creating…" : "Create tenant + store"}
          </Button>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(tenants ?? []).map((t) => (
          <div
            key={t.id}
            className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-900">{t.name}</p>
                <p className="text-sm text-neutral-400">/{t.slug}</p>
              </div>
              <Store className="h-5 w-5 text-neutral-400" />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild variant="outline" className="rounded-xl" size="sm">
                <Link href={`/s/${t.slug}`} target="_blank">
                  <ExternalLink className="mr-2 h-3.5 w-3.5" />
                  Open store
                </Link>
              </Button>
              <Button asChild variant="ghost" className="rounded-xl" size="sm">
                <Link href="/admin/settings">Settings</Link>
              </Button>
            </div>
          </div>
        ))}
        {tenants?.length === 0 && (
          <p className="text-sm text-neutral-400 sm:col-span-2">
            No tenants yet. Create your first brand above.
          </p>
        )}
      </div>
    </div>
  );
}
