'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus as PlusIcon, Trash2, Sparkles, X, Image as ImageIcon, Palette, Ruler, Type } from 'lucide-react'
import Image from 'next/image'
import { useCurrency } from '@/hooks/use-currency'

interface ProductOption {
  id?: string
  name: string
  type?: OptionType
  values: (string | { name: string; colorHex?: string; image?: string; images?: string[] })[]
  position: number
}

interface Media {
  id: string
  url: string
  filename: string | null
  alt: string | null
  position: number
}

interface ProductVariant {
  id?: string
  name: string
  sku: string | null
  priceInt: number
  stockQty: number
  image: string | null // Legacy field, kept for backward compatibility
  media?: Media[] // New field for multiple images
  optionValues: Record<string, string>
  position: number
}

interface VariantManagerProps {
  productId: string
  basePrice: number
  productImages: string[] // URLs for backward compatibility
  productMedia: Media[] // Media objects with IDs
}

type OptionType = 'color' | 'size' | 'image' | 'text'

const OPTION_TEMPLATES = {
  color: {
    name: 'Color',
    icon: Palette,
    presetValues: ['Red', 'Blue', 'Green', 'Yellow', 'Black', 'White', 'Gray', 'Pink', 'Purple', 'Orange'],
  },
  size: {
    name: 'Size',
    icon: Ruler,
    presetValues: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  },
  image: {
    name: 'Image',
    icon: ImageIcon,
    presetValues: [],
  },
  text: {
    name: 'Custom',
    icon: Type,
    presetValues: [],
  },
}

const COLOR_MAP: Record<string, string> = {
  'Red': '#EF4444',
  'Blue': '#3B82F6',
  'Green': '#10B981',
  'Yellow': '#F59E0B',
  'Purple': '#8B5CF6',
  'Pink': '#EC4899',
  'Black': '#000000',
  'White': '#FFFFFF',
  'Gray': '#6B7280',
  'Grey': '#6B7280',
  'Orange': '#F97316',
  'Brown': '#92400E',
  'Navy': '#1E3A8A',
  'Beige': '#F5F5DC',
}

export function VariantManager({ productId, basePrice: _basePrice, productImages, productMedia }: VariantManagerProps) {
  const { symbol } = useCurrency()
  const [options, setOptions] = useState<ProductOption[]>([])
  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddOption, setShowAddOption] = useState(false)
  const [_newOptionType, setNewOptionType] = useState<OptionType | null>(null)
  const [customColorInputs, setCustomColorInputs] = useState<Record<number, { name: string; hex: string }>>({})

  useEffect(() => {
    if (productId) {
      fetchOptions()
      fetchVariants()
    }
  }, [productId])

  const fetchOptions = async () => {
    try {
      const res = await fetch(`/api/admin/products/${productId}/options`)
      if (res.ok) {
        const data = await res.json()
        setOptions(data.options || [])
      }
    } catch (error) {
      console.error('Failed to fetch options:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchVariants = async () => {
    try {
      const res = await fetch(`/api/admin/products/${productId}/variants`)
      if (res.ok) {
        const data = await res.json()
        const variantsWithMedia = await Promise.all(
          (data.variants || []).map(async (variant: ProductVariant) => {
            if (variant.id) {
              // Fetch media for this variant
              const mediaRes = await fetch(`/api/admin/media?variantId=${variant.id}`)
              if (mediaRes.ok) {
                const mediaData = await mediaRes.json()
                return { ...variant, media: mediaData.media || [] }
              }
            }
            return { ...variant, media: [] }
          })
        )
        setVariants(variantsWithMedia)
      }
    } catch (error) {
      console.error('Failed to fetch variants:', error)
    }
  }

  const addOptionFromTemplate = (type: OptionType) => {
    const template = OPTION_TEMPLATES[type]
    const newOption: ProductOption = {
      name: template.name,
      type,
      values: type === 'image' ? [] : [...template.presetValues],
      position: options.length,
    }
    setOptions([...options, newOption])
    setShowAddOption(false)
    setNewOptionType(null)
  }

  const updateOption = (index: number, field: 'name' | 'type' | 'values', value: any) => {
    const updated = [...options]
    if (field === 'values') {
      updated[index].values = typeof value === 'string' ? value.split(',').map(v => v.trim()).filter(Boolean) : value
    } else {
      updated[index][field] = value
    }
    setOptions(updated)
  }

  const toggleOptionValue = async (optionIndex: number, value: string | { name: string; colorHex?: string; image?: string; images?: string[] }) => {
    const updated = [...options]
    const currentValues = updated[optionIndex].values
    const option = updated[optionIndex]
    
    // Helper to compare values (handles both string and object)
    const valueEquals = (v1: any, v2: any): boolean => {
      if (typeof v1 === 'string' && typeof v2 === 'string') {
        return v1 === v2
      }
      if (typeof v1 === 'object' && typeof v2 === 'object' && v1 && v2) {
        return v1.name === v2.name
      }
      if (typeof v1 === 'string' && typeof v2 === 'object' && v2) {
        return v1 === v2.name
      }
      if (typeof v1 === 'object' && typeof v2 === 'string' && v1) {
        return v1.name === v2
      }
      return false
    }
    
    const isIncluded = currentValues.some(v => valueEquals(v, value))
    if (isIncluded) {
      updated[optionIndex].values = currentValues.filter(v => !valueEquals(v, value))
    } else {
      updated[optionIndex].values = [...currentValues, value]
    }
    setOptions(updated)
    
    // If option is saved, update it and auto-generate variants
    if (option.id) {
      try {
        const res = await fetch(`/api/admin/products/${productId}/options/${option.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated[optionIndex]),
        })
        if (res.ok) {
          await fetchOptions()
          await autoGenerateVariants()
        }
      } catch (error) {
        console.error('Failed to update option:', error)
      }
    }
  }

  const addCustomValue = async (optionIndex: number, value: string) => {
    if (!value.trim()) return
    const updated = [...options]
    const trimmedValue = value.trim()
    const option = updated[optionIndex]
    
    // Check if value already exists (handles both string and object values)
    const exists = updated[optionIndex].values.some(v => {
      if (typeof v === 'string') return v === trimmedValue
      if (v && typeof v === 'object' && 'name' in v) return v.name === trimmedValue
      return false
    })
    if (!exists) {
      updated[optionIndex].values.push(trimmedValue)
      setOptions(updated)
      
      // If option is saved, update it and auto-generate variants
      if (option.id) {
        try {
          const res = await fetch(`/api/admin/products/${productId}/options/${option.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updated[optionIndex]),
          })
          if (res.ok) {
            await fetchOptions()
            await autoGenerateVariants()
          }
        } catch (error) {
          console.error('Failed to update option:', error)
        }
      }
    }
  }

  const removeOptionValue = async (optionIndex: number, valueIndex: number) => {
    const updated = [...options]
    const option = updated[optionIndex]
    updated[optionIndex].values.splice(valueIndex, 1)
    setOptions(updated)
    
    // If option is saved, update it and auto-generate variants
    if (option.id) {
      try {
        const res = await fetch(`/api/admin/products/${productId}/options/${option.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated[optionIndex]),
        })
        if (res.ok) {
          await fetchOptions()
          await autoGenerateVariants()
        }
      } catch (error) {
        console.error('Failed to update option:', error)
      }
    }
  }

  const saveOption = async (option: ProductOption, index: number) => {
    if (!option.name || option.values.length === 0) {
      alert('Option name and at least one value required')
      return
    }

    try {
      if (option.id) {
        const res = await fetch(`/api/admin/products/${productId}/options/${option.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(option),
        })
        if (res.ok) {
          await fetchOptions()
          // Auto-generate variants after saving option
          await autoGenerateVariants()
        }
      } else {
        const res = await fetch(`/api/admin/products/${productId}/options`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(option),
        })
        if (res.ok) {
          await fetchOptions()
          // Auto-generate variants after saving new option
          await autoGenerateVariants()
        }
      }
    } catch (error) {
      console.error('Failed to save option:', error)
    }
  }

  const autoGenerateVariants = async () => {
    // Only generate if all options are saved (have IDs) and have values
    const allOptionsSaved = options.every(opt => opt.id && opt.values.length > 0)
    if (!allOptionsSaved || options.length === 0) {
      return
    }

    try {
      const res = await fetch(`/api/admin/products/${productId}/variants/generate`, {
        method: 'POST',
      })
      if (res.ok) {
        await fetchVariants()
        // Silent success - no alert needed for auto-generation
      }
    } catch (error) {
      console.error('Failed to auto-generate variants:', error)
      // Silent failure - don't interrupt user workflow
    }
  }

  const deleteOption = async (optionId: string) => {
    try {
      const res = await fetch(`/api/admin/products/${productId}/options/${optionId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        await fetchOptions()
      }
    } catch (error) {
      console.error('Failed to delete option:', error)
    }
  }

  const generateVariants = async () => {
    if (options.length === 0 || options.some(opt => !opt.id || opt.values.length === 0)) {
      alert('Please save all options with values first')
      return
    }

    try {
      const res = await fetch(`/api/admin/products/${productId}/variants/generate`, {
        method: 'POST',
      })
      if (res.ok) {
        await fetchVariants()
        alert('Variants generated successfully!')
      } else {
        const error = await res.json()
        alert(error.error || 'Failed to generate variants')
      }
    } catch (error) {
      console.error('Failed to generate variants:', error)
      alert('Failed to generate variants')
    }
  }

  const updateVariant = (variantIndex: number, field: keyof ProductVariant, value: any) => {
    const updated = [...variants]
    updated[variantIndex] = { ...updated[variantIndex], [field]: value }
    setVariants(updated)
  }

  const saveVariant = async (variant: ProductVariant) => {
    if (!variant.id) return

    try {
      const res = await fetch(`/api/admin/products/${productId}/variants/${variant.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: variant.name,
          sku: variant.sku,
          priceInt: variant.priceInt,
          stockQty: variant.stockQty,
          image: variant.image,
          optionValues: variant.optionValues,
          mediaIds: variant.media?.map(m => m.id) || [], // Send media IDs to link
        }),
      })
      if (res.ok) {
        await fetchVariants()
      }
    } catch (error) {
      console.error('Failed to save variant:', error)
    }
  }

  const toggleVariantImage = async (variantIndex: number, mediaId: string) => {
    const variant = variants[variantIndex]
    if (!variant || !variant.id) return

    const currentMediaIds = variant.media?.map(m => m.id) || []
    const isSelected = currentMediaIds.includes(mediaId)
    
    let newMediaIds: string[]
    if (isSelected) {
      // Remove image
      newMediaIds = currentMediaIds.filter(id => id !== mediaId)
    } else {
      // Add image
      newMediaIds = [...currentMediaIds, mediaId]
    }

    // Update local state immediately
    const updated = [...variants]
    // Update the media array with selected media from productMedia
    updated[variantIndex] = { 
      ...variant, 
      media: productMedia.filter(m => newMediaIds.includes(m.id))
    }
    setVariants(updated)

    // Save to backend
    try {
      const res = await fetch(`/api/admin/products/${productId}/variants/${variant.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaIds: newMediaIds,
        }),
      })
      if (res.ok) {
        await fetchVariants() // Refresh to get updated media
      } else {
        // Revert on error
        await fetchVariants()
      }
    } catch (error) {
      console.error('Failed to update variant images:', error)
      await fetchVariants() // Revert on error
    }
  }

  if (loading) {
    return <div className="text-muted-foreground">Loading variants...</div>
  }

  return (
    <div className="space-y-6">
      {/* Options Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Variation Options</CardTitle>
              <CardDescription>Add options like Color, Size, etc. to create product variants</CardDescription>
            </div>
            {!showAddOption && (
              <Button onClick={() => setShowAddOption(true)} variant="outline" size="sm">
                <PlusIcon className="h-4 w-4 mr-2" />
                Add Option
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Quick Add Options */}
          {showAddOption && (
            <div className="border-2 border-dashed border-neutral-200 rounded-2xl p-6 bg-neutral-50/40">
              <Label className="text-sm font-semibold mb-3 block">Choose an option type:</Label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {Object.entries(OPTION_TEMPLATES).map(([type, template]) => {
                  const Icon = template.icon
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => addOptionFromTemplate(type as OptionType)}
                      className="flex flex-col items-center gap-2 p-4 border-2 border-neutral-200 rounded-xl hover:border-primary hover:bg-primary/5 transition-all"
                    >
                      <Icon className="h-6 w-6 text-primary" />
                      <span className="text-sm font-medium">{template.name}</span>
                    </button>
                  )
                })}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setShowAddOption(false)
                  setNewOptionType(null)
                }}
              >
                Cancel
              </Button>
            </div>
          )}

          {/* Existing Options */}
          {options.length === 0 && !showAddOption ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="mb-4">No options yet. Click "Add Option" to get started.</p>
            </div>
          ) : (
            options.map((option, index) => {
              const template = option.type ? OPTION_TEMPLATES[option.type] : null
              const Icon = template?.icon || Type

              return (
                <div key={option.id || index} className="border rounded-lg p-4 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-md">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <Input
                        value={option.name}
                        onChange={(e) => updateOption(index, 'name', e.target.value)}
                        placeholder="Option name"
                        className="font-semibold"
                        onBlur={() => option.id && saveOption(option, index)}
                      />
                    </div>
                    {option.id && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteOption(option.id!)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {/* Color Option */}
                  {option.type === 'color' && (
                    <div className="space-y-3">
                      <Label className="text-sm">Select colors:</Label>
                      <div className="space-y-3">
                        {/* Preset Colors */}
                        <div className="flex flex-wrap gap-2">
                          {OPTION_TEMPLATES.color.presetValues.map((color) => {
                            // Handle both string and object values
                            const isSelected = option.values.some(v => {
                              if (typeof v === 'string') {
                                return v === color || v.startsWith(color + ' (')
                              } else if (v && typeof v === 'object' && 'name' in v) {
                                return v.name === color || (typeof v.name === 'string' && v.name.startsWith(color + ' ('))
                              }
                              return false
                            })
                            const colorHex = COLOR_MAP[color] || '#6B7280'
                            // Check if this color exists in values (might be with hex code)
                            const existingValue = option.values.find(v => {
                              if (typeof v === 'string') {
                                return v === color || v.startsWith(color + ' (')
                              } else if (v && typeof v === 'object' && 'name' in v) {
                                return v.name === color || (typeof v.name === 'string' && v.name.startsWith(color + ' ('))
                              }
                              return false
                            })
                            
                            // Use existing value if found, otherwise create object format for color
                            const actualValue = existingValue || { name: color, colorHex }
                            
                            return (
                              <button
                                key={color}
                                type="button"
                                onClick={() => toggleOptionValue(index, actualValue)}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition-all ${
                                  isSelected
                                    ? 'border-primary bg-primary/10 shadow-sm'
                                    : 'border-neutral-200 hover:border-neutral-300'
                                }`}
                                onBlur={() => option.id && saveOption(option, index)}
                              >
                                <div
                                  className="w-6 h-6 rounded-full border-2 border-neutral-300 shadow-sm"
                                  style={{ backgroundColor: colorHex }}
                                />
                                <span className="text-sm font-medium">{color}</span>
                              </button>
                            )
                          })}
                        </div>
                        {/* Custom Color Input with Hex Code */}
                        <div className="space-y-2 pt-2 border-t">
                          <Label className="text-xs text-muted-foreground">Add custom color:</Label>
                          <div className="flex gap-2">
                            <Input
                              placeholder="Color name (e.g., Teal)"
                              value={customColorInputs[index]?.name || ''}
                              onChange={(e) => {
                                setCustomColorInputs({
                                  ...customColorInputs,
                                  [index]: {
                                    name: e.target.value,
                                    hex: customColorInputs[index]?.hex || '#6B7280',
                                  },
                                })
                              }}
                              className="flex-1"
                            />
                            <div className="flex gap-2">
                              <div className="relative">
                                <Input
                                  type="color"
                                  value={customColorInputs[index]?.hex || '#6B7280'}
                                  onChange={(e) => {
                                    setCustomColorInputs({
                                      ...customColorInputs,
                                      [index]: {
                                        name: customColorInputs[index]?.name || '',
                                        hex: e.target.value.toUpperCase(),
                                      },
                                    })
                                  }}
                                  className="w-12 h-10 p-1 border rounded cursor-pointer"
                                  title="Pick a color"
                                />
                              </div>
                              <Input
                                placeholder="#HEX"
                                value={customColorInputs[index]?.hex?.replace('#', '') || ''}
                                onChange={(e) => {
                                  const hexValue = e.target.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6)
                                  if (hexValue.length <= 6) {
                                    setCustomColorInputs({
                                      ...customColorInputs,
                                      [index]: {
                                        name: customColorInputs[index]?.name || '',
                                        hex: hexValue ? `#${hexValue.toUpperCase()}` : '#6B7280',
                                      },
                                    })
                                  }
                                }}
                                className="w-20"
                                maxLength={6}
                              />
                            </div>
                            <Button
                              type="button"
                              onClick={async () => {
                                const customColor = customColorInputs[index]
                                if (customColor?.name && customColor?.hex && customColor.hex.length === 7) {
                                  // Store color name with hex code
                                  const colorValue = `${customColor.name} (${customColor.hex})`
                                  await addCustomValue(index, colorValue)
                                  // Update COLOR_MAP for display
                                  COLOR_MAP[customColor.name] = customColor.hex
                                  COLOR_MAP[colorValue] = customColor.hex
                                  // Clear input
                                  setCustomColorInputs({
                                    ...customColorInputs,
                                    [index]: { name: '', hex: '#6B7280' },
                                  })
                                }
                              }}
                              disabled={!customColorInputs[index]?.name || !customColorInputs[index]?.hex || customColorInputs[index]?.hex.length !== 7}
                            >
                              <PlusIcon className="h-4 w-4" />
                            </Button>
                          </div>
                          {customColorInputs[index]?.hex && customColorInputs[index]?.hex.length === 7 && (
                            <div className="flex items-center gap-2 text-xs">
                              <div
                                className="w-5 h-5 rounded-full border-2 border-neutral-300"
                                style={{ backgroundColor: customColorInputs[index]?.hex }}
                              />
                              <span className="text-muted-foreground">
                                Preview: {customColorInputs[index]?.name || 'Custom Color'} ({customColorInputs[index]?.hex})
                              </span>
                            </div>
                          )}
                        </div>
                        {/* Selected Colors Display */}
                        {option.values.length > 0 && (
                          <div className="pt-2 border-t">
                            <p className="text-xs text-muted-foreground mb-2">
                              Selected: {option.values.length} color{option.values.length !== 1 ? 's' : ''}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {option.values.map((value, valIndex) => {
                                // Handle both string and object values
                                let colorHex = '#6B7280'
                                let displayName = ''
                                let hexMatch: RegExpMatchArray | null = null
                                
                                if (typeof value === 'string') {
                                  displayName = value
                                  // Extract hex code from value if it exists (format: "Color Name (#HEX)")
                                  hexMatch = value.match(/\(#([0-9A-Fa-f]{6})\)/)
                                  if (hexMatch) {
                                    colorHex = `#${hexMatch[1]}`
                                    displayName = value.split(' (')[0]
                                  } else {
                                    // Try to find hex in COLOR_MAP
                                    colorHex = COLOR_MAP[value] || COLOR_MAP[displayName] || '#6B7280'
                                  }
                                } else if (value && typeof value === 'object' && 'name' in value) {
                                  displayName = value.name
                                  colorHex = value.colorHex || COLOR_MAP[value.name] || '#6B7280'
                                }
                                
                                return (
                                  <div
                                    key={valIndex}
                                    className="flex items-center gap-2 px-2 py-1 bg-muted rounded-md"
                                  >
                                    <div
                                      className="w-4 h-4 rounded-full border border-neutral-300"
                                      style={{ backgroundColor: colorHex }}
                                    />
                                    <span className="text-xs">{displayName}</span>
                                    {hexMatch && (
                                      <span className="text-xs text-muted-foreground">({colorHex})</span>
                                    )}
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-4 w-4 p-0"
                                      onClick={async () => {
                                        await removeOptionValue(index, valIndex)
                                      }}
                                    >
                                      <X className="h-3 w-3" />
                                    </Button>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Size Option */}
                  {option.type === 'size' && (
                    <div className="space-y-3">
                      <Label className="text-sm">Select sizes:</Label>
                      <div className="space-y-3">
                        {/* Preset Sizes */}
                        <div className="flex flex-wrap gap-2">
                          {OPTION_TEMPLATES.size.presetValues.map((size) => {
                            const isSelected = option.values.includes(size)
                            return (
                              <button
                                key={size}
                                type="button"
                                onClick={() => toggleOptionValue(index, size)}
                                className={`px-4 py-2 rounded-lg border-2 font-semibold transition-all ${
                                  isSelected
                                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                                    : 'border-neutral-200 hover:border-neutral-300'
                                }`}
                                onBlur={() => option.id && saveOption(option, index)}
                              >
                                {size}
                              </button>
                            )
                          })}
                        </div>
                        {/* Custom Size Input */}
                        <div className="flex gap-2">
                          <Input
                            placeholder="Add custom size (e.g., 2XL, 3XL)"
                            className="flex-1"
                          onKeyDown={async (e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              const value = e.currentTarget.value
                              e.currentTarget.value = ''
                              await addCustomValue(index, value)
                            }
                          }}
                          />
                        </div>
                        {/* Selected Sizes Display */}
                        {option.values.length > 0 && (
                          <div className="pt-2 border-t">
                            <p className="text-xs text-muted-foreground mb-2">
                              Selected: {option.values.join(', ')}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Image Option */}
                  {option.type === 'image' && (
                    <div className="space-y-3">
                      <Label className="text-sm">Select images:</Label>
                      {productImages.length > 0 ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-4 gap-2">
                            {productImages.map((imgUrl) => {
                              const isSelected = option.values.includes(imgUrl)
                              return (
                                <button
                                  key={imgUrl}
                                  type="button"
                                  onClick={async () => {
                                    await toggleOptionValue(index, imgUrl)
                                  }}
                                  className={`relative aspect-square rounded-md border-2 overflow-hidden transition-all ${
                                    isSelected
                                      ? 'border-primary ring-2 ring-primary'
                                      : 'border-neutral-200 hover:border-primary'
                                  }`}
                                >
                                  <Image
                                    src={imgUrl}
                                    alt="Product image"
                                    fill
                                    className="object-cover"
                                    unoptimized={imgUrl.includes('supabase.co')}
                                  />
                                  {isSelected && (
                                    <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                                      <div className="bg-primary text-primary-foreground rounded-full p-1">
                                        <ImageIcon className="h-4 w-4" />
                                      </div>
                                    </div>
                                  )}
                                </button>
                              )
                            })}
                          </div>
                          {option.values.length > 0 && (
                            <div className="pt-2 border-t">
                              <p className="text-xs text-muted-foreground mb-2">
                                Selected: {option.values.length} image{option.values.length !== 1 ? 's' : ''}
                              </p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          Upload product images first to use them as variant options
                        </p>
                      )}
                    </div>
                  )}

                  {/* Text/Custom Option */}
                  {(!option.type || option.type === 'text') && (
                    <div className="space-y-2">
                      <Label className="text-sm">Add values:</Label>
                      <div className="flex flex-wrap gap-2">
                        {option.values.map((value, valIndex) => {
                          const displayValue = typeof value === 'string' ? value : (value?.name || String(value))
                            return (
                            <div
                            key={valIndex}
                            className="flex items-center gap-2 border border-neutral-200 rounded-md px-3 py-1 bg-neutral-50"
                          >
                            <span className="text-sm">{displayValue}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-5 w-5 p-0"
                              onClick={async () => {
                                await removeOptionValue(index, valIndex)
                              }}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                          )
                        })}
                        <Input
                          placeholder="Add value and press Enter"
                          className="w-48"
                          onKeyDown={async (e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              const value = e.currentTarget.value
                              e.currentTarget.value = ''
                              await addCustomValue(index, value)
                            }
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Save Button for New Options */}
                  {!option.id && (
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setOptions(options.filter((_, i) => i !== index))
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={() => saveOption(option, index)}
                        disabled={!option.name || option.values.length === 0}
                      >
                        Save Option
                      </Button>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      {/* Info Card - Variants are auto-generated */}
      {options.length > 0 && options.every(opt => opt.id && opt.values.length > 0) && (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center space-y-2">
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Sparkles className="h-4 w-4" />
                <span>Variants are automatically generated when you add or modify options</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {options.reduce((acc, opt) => acc * opt.values.length, 1)} variant{options.reduce((acc, opt) => acc * opt.values.length, 1) !== 1 ? 's' : ''} will be created
              </p>
              <Button 
                onClick={generateVariants} 
                variant="outline" 
                size="sm" 
                className="mt-2"
              >
                Regenerate Variants
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Variants Section */}
      {variants.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Variants ({variants.length})</CardTitle>
            <CardDescription>Manage individual variant details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {variants.map((variant, index) => (
              <div key={variant.id || index} className="border rounded-lg p-4 space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2 space-y-3">
                    <div>
                      <Label>Variant Name</Label>
                      <Input
                        value={variant.name}
                        onChange={(e) => updateVariant(index, 'name', e.target.value)}
                        onBlur={() => variant.id && saveVariant(variant)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label>SKU</Label>
                        <Input
                          value={variant.sku || ''}
                          onChange={(e) => updateVariant(index, 'sku', e.target.value)}
                          onBlur={() => variant.id && saveVariant(variant)}
                        />
                      </div>
                      <div>
                        <Label>Price ({symbol})</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={(variant.priceInt / 100).toFixed(2)}
                          onChange={(e) =>
                            updateVariant(
                              index,
                              'priceInt',
                              Math.round((parseFloat(e.target.value) || 0) * 100)
                            )
                          }
                          onBlur={() => variant.id && saveVariant(variant)}
                        />
                      </div>
                    </div>
                    <div>
                      <Label>Stock Quantity</Label>
                      <Input
                        type="number"
                        value={variant.stockQty}
                        onChange={(e) => updateVariant(index, 'stockQty', parseInt(e.target.value) || 0)}
                        onBlur={() => variant.id && saveVariant(variant)}
                      />
                    </div>
                  </div>

                  {/* Variant Images - Select from product images */}
                  <div className="lg:col-span-1 space-y-2">
                    <Label>Variant Images</Label>
                    <p className="text-xs text-muted-foreground mb-2">
                      Select from product images (multiple selection)
                    </p>
                    {productMedia.length > 0 ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto p-2 border rounded-md">
                          {productMedia.map((media) => {
                            const isSelected = variant.media?.some(m => m.id === media.id) || false
                            return (
                              <button
                                key={media.id}
                                type="button"
                                onClick={() => toggleVariantImage(index, media.id)}
                                className={`relative aspect-square rounded border-2 transition-all overflow-hidden ${
                                  isSelected
                                    ? 'border-primary ring-2 ring-primary'
                                    : 'border-neutral-200 hover:border-primary'
                                }`}
                              >
                                <Image
                                  src={media.url}
                                  alt={media.alt || 'Product image'}
                                  fill
                                  className="object-cover"
                                  unoptimized={media.url.includes('supabase.co') || media.url.includes('utfs.io') || media.url.includes('uploadthing')}
                                />
                                {isSelected && (
                                  <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                                    <div className="bg-primary text-primary-foreground rounded-full p-1">
                                      <ImageIcon className="h-4 w-4" />
                                    </div>
                                  </div>
                                )}
                              </button>
                            )
                          })}
                        </div>
                        {variant.media && variant.media.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-xs text-muted-foreground">
                              {variant.media.length} image{variant.media.length !== 1 ? 's' : ''} selected - Drag to reorder
                            </div>
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                              {variant.media
                                .sort((a, b) => (a.position || 0) - (b.position || 0))
                                .map((media, mediaIndex) => (
                                <div
                                  key={media.id}
                                  draggable
                                  onDragStart={(e) => {
                                    e.dataTransfer.setData('text/plain', mediaIndex.toString())
                                    e.currentTarget.style.opacity = '0.5'
                                  }}
                                  onDragEnd={(e) => {
                                    e.currentTarget.style.opacity = '1'
                                  }}
                                  onDragOver={(e) => {
                                    e.preventDefault()
                                    e.currentTarget.style.borderTop = '2px solid #3b82f6'
                                  }}
                                  onDragLeave={(e) => {
                                    e.currentTarget.style.borderTop = 'none'
                                  }}
                                  onDrop={async (e) => {
                                    e.preventDefault()
                                    e.currentTarget.style.borderTop = 'none'
                                    const draggedIndex = parseInt(e.dataTransfer.getData('text/plain'))
                                    if (draggedIndex === mediaIndex) return
                                    
                                    // Reorder media array
                                    const reorderedMedia = [...variant.media!]
                                    const [draggedItem] = reorderedMedia.splice(draggedIndex, 1)
                                    reorderedMedia.splice(mediaIndex, 0, draggedItem)
                                    
                                    // Update positions
                                    const updatedMedia = reorderedMedia.map((m, idx) => ({
                                      ...m,
                                      position: idx,
                                    }))
                                    
                                    // Update local state
                                    const updated = [...variants]
                                    updated[index] = { ...variant, media: updatedMedia }
                                    setVariants(updated)
                                    
                                    // Save new positions to backend
                                    if (variant.id) {
                                      try {
                                        await Promise.all(
                                          updatedMedia.map((m, idx) =>
                                            fetch(`/api/admin/media/${m.id}`, {
                                              method: 'PATCH',
                                              headers: { 'Content-Type': 'application/json' },
                                              body: JSON.stringify({ position: idx }),
                                            })
                                          )
                                        )
                                        await fetchVariants() // Refresh to get updated positions
                                      } catch (error) {
                                        console.error('Failed to update image order:', error)
                                        await fetchVariants() // Revert on error
                                      }
                                    }
                                  }}
                                  className="flex items-center gap-2 p-1 border rounded hover:bg-muted cursor-move"
                                >
                                  <div className="flex-shrink-0 w-4 h-4 text-xs text-muted-foreground">
                                    {mediaIndex + 1}
                                  </div>
                                  <div className="relative w-12 h-12 flex-shrink-0">
                                    <Image
                                      src={media.url}
                                      alt={media.alt || 'Variant image'}
                                      fill
                                      className="object-cover rounded"
                                      unoptimized={media.url.includes('supabase.co') || media.url.includes('utfs.io') || media.url.includes('uploadthing')}
                                    />
                                  </div>
                                  <div className="flex-1 text-xs truncate">
                                    {media.filename || 'Image'}
                                  </div>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 w-6 p-0"
                                    onClick={async () => {
                                      await toggleVariantImage(index, media.id)
                                    }}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Upload product images first to assign them to variants
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
