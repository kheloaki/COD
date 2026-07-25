export default function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-3">
      <h1 className="text-3xl font-bold text-slate-800">{title}</h1>
      <p className="text-lg font-medium text-neutral-400">{description}</p>
      <p className="rounded-2xl border border-dashed border-neutral-200 bg-white/70 px-5 py-8 text-sm text-neutral-500">
        Ported next for COD CRM — scaffold is ready for Convex wiring.
      </p>
    </div>
  );
}
