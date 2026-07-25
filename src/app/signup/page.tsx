import { SignInForm } from "@/components/auth/SignInForm";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-3xl border border-neutral-200 bg-white/90 p-8 shadow-sm backdrop-blur">
        <div className="mb-8 space-y-2 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-neutral-400">
            COD CRM
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            Create your store
          </h1>
          <p className="text-sm text-neutral-500">
            Sign up, set up your brand, then manage COD orders.
          </p>
        </div>
        <SignInForm mode="signUp" />
      </div>
    </div>
  );
}
