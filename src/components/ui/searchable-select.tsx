'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { Input } from '@/components/ui/input'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export function SearchableSelect({
  options,
  value,
  onValueChange,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'No results',
  className,
  disabled,
}: {
  options: { value: string; label: string }[]
  value: string
  onValueChange: (v: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  className?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const fn = (e: MouseEvent) => {
      const t = e.target as Node
      if (!rootRef.current?.contains(t)) {
        setOpen(false)
        setQ('')
      }
    }
    document.addEventListener('mousedown', fn)
    return () => document.removeEventListener('mousedown', fn)
  }, [])

  const selectedLabel = options.find((o) => o.value === value)?.label ?? ''

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase()
    if (!qq) return options.slice(0, 800)
    return options
      .filter((o) => o.label.toLowerCase().includes(qq))
      .slice(0, 800)
  }, [options, q])

  const inputValue = open ? q : selectedLabel

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <div className="relative">
        <Input
          ref={inputRef}
          disabled={disabled}
          value={inputValue}
          placeholder={searchPlaceholder || placeholder}
          className="h-10 pr-9"
          autoComplete="off"
          onFocus={() => {
            if (disabled) return
            setOpen(true)
            setQ('')
          }}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false)
              setQ('')
              inputRef.current?.blur()
            }
            if (e.key === 'Enter') {
              e.preventDefault()
              const first = filtered[0]
              if (first) {
                onValueChange(first.value)
                setOpen(false)
                setQ('')
              }
            }
          }}
        />
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
      </div>

      {open && !disabled ? (
        <ul className="absolute left-0 right-0 top-[calc(100%+4px)] z-[100] max-h-52 overflow-y-auto rounded-md border border-slate-200 bg-white p-1 shadow-md">
          {filtered.length === 0 ? (
            <li className="px-2 py-3 text-center text-sm text-muted-foreground">
              {emptyText}
            </li>
          ) : (
            filtered.map((o) => (
              <li key={o.value}>
                <button
                  type="button"
                  className={cn(
                    'flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent',
                    o.value === value && 'bg-accent',
                  )}
                  onMouseDown={(e) => {
                    // Keep focus so click isn't lost to blur/dialog trap
                    e.preventDefault()
                    onValueChange(o.value)
                    setOpen(false)
                    setQ('')
                  }}
                >
                  {o.value === value ? (
                    <Check className="h-4 w-4 shrink-0" />
                  ) : (
                    <span className="w-4 shrink-0" />
                  )}
                  <span className="truncate">{o.label}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
