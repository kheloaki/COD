import * as React from "react"

import { cn } from "@/lib/utils"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-sm transition-all duration-200",
          "placeholder:text-neutral-400",
          "file:border-0 file:bg-transparent file:text-sm file:font-semibold file:text-slate-800",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/10 focus-visible:ring-offset-0 focus-visible:border-neutral-300 focus-visible:shadow-md",
          "hover:border-neutral-300 hover:shadow-sm",
          "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-neutral-50 disabled:border-neutral-100",
          "aria-invalid:border-rose-300 aria-invalid:ring-rose-500/20",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }

