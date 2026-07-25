'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus, Trash2, ChevronDown, ChevronUp, Sparkles } from 'lucide-react'
import {
  PRODUCT_KINDS,
  type ProductKind,
  type ProductSpecBadge,
  type ProductSpecField,
  type ProductSpecSection,
  type ProductSpecs,
} from '@/lib/store-frontend/product-specs'
import {
  type ProductFicheFormData,
  FICHE_SECTION_PRESETS,
  BADGE_ICON_OPTIONS,
  CHOIX_FIELD_PRESETS,
  applyFicheTemplate,
  slugifySectionId,
} from '@/lib/store-frontend/product-specs-admin'

type Props = {
  value: ProductFicheFormData
  onChange: (next: ProductFicheFormData) => void
  productTitle?: string
}

function linesFromArray(items: string[] | undefined): string {
  return (items || []).join('\n')
}

function arrayFromLines(text: string): string[] {
  return text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}

function updateSpecs(value: ProductFicheFormData, specs: ProductSpecs): ProductFicheFormData {
  return { ...value, specs }
}

export function ProductFicheEditor({ value, onChange, productTitle }: Props) {
  const specs = value.specs

  const setSpecs = (patch: Partial<ProductSpecs>) => {
    onChange(updateSpecs(value, { ...specs, ...patch }))
  }

  const setField = <K extends keyof ProductFicheFormData>(key: K, fieldValue: ProductFicheFormData[K]) => {
    onChange({ ...value, [key]: fieldValue })
  }

  const applyTemplate = () => {
    const kind = (value.productKind || 'plante') as ProductKind
    setSpecs(applyFicheTemplate(kind, productTitle || specs.latinName || 'Produit', specs))
  }

  const addIntroduction = () => {
    const intro = [...(specs.introduction || []), '']
    setSpecs({ introduction: intro })
  }

  const updateIntroduction = (index: number, text: string) => {
    const intro = [...(specs.introduction || [])]
    intro[index] = text
    setSpecs({ introduction: intro })
  }

  const removeIntroduction = (index: number) => {
    setSpecs({ introduction: (specs.introduction || []).filter((_, i) => i !== index) })
  }

  const addSection = (preset?: (typeof FICHE_SECTION_PRESETS)[number]) => {
    const section: ProductSpecSection = preset
      ? {
          id: preset.id,
          title: preset.title,
          tone: preset.tone,
          blocks: [
            preset.id === 'choix'
              ? { items: CHOIX_FIELD_PRESETS.map((f) => ({ ...f })) }
              : { items: [{ label: '', value: '' }] },
          ],
        }
      : {
          id: `section-${Date.now()}`,
          title: 'Nouvelle section',
          tone: 'cream',
          blocks: [{ items: [{ label: '', value: '' }] }],
        }

    setSpecs({ sections: [...(specs.sections || []), section] })
  }

  const updateSection = (index: number, patch: Partial<ProductSpecSection>) => {
    const sections = [...(specs.sections || [])]
    const current = sections[index]
    const next = { ...current, ...patch }
    if (patch.title) next.id = slugifySectionId(patch.title)
    sections[index] = next
    setSpecs({ sections })
  }

  const removeSection = (index: number) => {
    setSpecs({ sections: (specs.sections || []).filter((_, i) => i !== index) })
  }

  const moveSection = (index: number, dir: -1 | 1) => {
    const sections = [...(specs.sections || [])]
    const target = index + dir
    if (target < 0 || target >= sections.length) return
    ;[sections[index], sections[target]] = [sections[target], sections[index]]
    setSpecs({ sections })
  }

  const updateSectionItem = (sectionIndex: number, itemIndex: number, patch: Partial<ProductSpecField>) => {
    const sections = [...(specs.sections || [])]
    const block = { ...sections[sectionIndex].blocks[0] }
    const items = [...(block.items || [])]
    items[itemIndex] = { ...items[itemIndex], ...patch }
    block.items = items
    sections[sectionIndex] = { ...sections[sectionIndex], blocks: [block, ...sections[sectionIndex].blocks.slice(1)] }
    setSpecs({ sections })
  }

  const addSectionItem = (sectionIndex: number) => {
    const sections = [...(specs.sections || [])]
    const block = sections[sectionIndex].blocks[0] || { items: [] }
    block.items = [...(block.items || []), { label: '', value: '' }]
    sections[sectionIndex] = { ...sections[sectionIndex], blocks: [block] }
    setSpecs({ sections })
  }

  const removeSectionItem = (sectionIndex: number, itemIndex: number) => {
    const sections = [...(specs.sections || [])]
    const block = { ...sections[sectionIndex].blocks[0] }
    block.items = (block.items || []).filter((_, i) => i !== itemIndex)
    sections[sectionIndex] = { ...sections[sectionIndex], blocks: [block] }
    setSpecs({ sections })
  }

  const addBadge = () => {
    setSpecs({
      badges: [...(specs.badges || []), { icon: 'leaf', label: '' }],
    })
  }

  const updateBadge = (index: number, patch: Partial<ProductSpecBadge>) => {
    const badges = [...(specs.badges || [])]
    badges[index] = { ...badges[index], ...patch }
    setSpecs({ badges })
  }

  const removeBadge = (index: number) => {
    setSpecs({ badges: (specs.badges || []).filter((_, i) => i !== index) })
  }

  const addDetail = () => setField('details', [...value.details, ''])
  const updateDetail = (index: number, text: string) => {
    const details = [...value.details]
    details[index] = text
    setField('details', details)
  }
  const removeDetail = (index: number) => {
    setField('details', value.details.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Fiche produit & SEO</CardTitle>
            <CardDescription>
              Contenu détaillé affiché sur la page produit (fiche botanique, conseils d&apos;entretien, attributs).
            </CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={applyTemplate}>
            <Sparkles className="h-4 w-4 mr-2" />
            Appliquer un modèle
          </Button>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Type de produit</Label>
            <Select
              value={value.productKind || 'general'}
              onValueChange={(v) => setField('productKind', v as ProductKind)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choisir…" />
              </SelectTrigger>
              <SelectContent>
                {PRODUCT_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {k}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="fiche-subtitle">Sous-titre</Label>
            <Input
              id="fiche-subtitle"
              value={value.subtitle}
              onChange={(e) => setField('subtitle', e.target.value)}
              placeholder="Nom commun ou variété"
            />
          </div>
          <div>
            <Label htmlFor="fiche-origin">Origine / fournisseur</Label>
            <Input
              id="fiche-origin"
              value={value.origin}
              onChange={(e) => setField('origin', e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="fiche-material">Catégorie / matériau</Label>
            <Input
              id="fiche-material"
              value={value.material}
              onChange={(e) => setField('material', e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="fiche-sale">Étiquette promo</Label>
            <Input
              id="fiche-sale"
              value={value.saleLabel}
              onChange={(e) => setField('saleLabel', e.target.value)}
              placeholder="Promo, -20%, etc."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Identité botanique</CardTitle>
          <CardDescription>Grille meta de la fiche (nom latin, famille, type…)</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="latin-name">Nom latin</Label>
            <Input
              id="latin-name"
              value={specs.latinName || ''}
              onChange={(e) => setSpecs({ latinName: e.target.value })}
              placeholder="Rubus idaeus 'Heritage'"
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="common-names">Noms communs (un par ligne)</Label>
            <Textarea
              id="common-names"
              value={linesFromArray(specs.commonNames)}
              onChange={(e) => setSpecs({ commonNames: arrayFromLines(e.target.value) })}
              rows={4}
              placeholder={"Framboisier 'Heritage'\nFramboisier remontant"}
            />
          </div>
          <div>
            <Label htmlFor="family">Famille</Label>
            <Input
              id="family"
              value={specs.family || ''}
              onChange={(e) => setSpecs({ family: e.target.value })}
              placeholder="Rosaceae"
            />
          </div>
          <div>
            <Label htmlFor="plant-type">Type</Label>
            <Input
              id="plant-type"
              value={specs.plantType || ''}
              onChange={(e) => setSpecs({ plantType: e.target.value })}
              placeholder="Arbuste fruitier"
            />
          </div>
          <div>
            <Label htmlFor="care-level">Niveau d&apos;entretien</Label>
            <Input
              id="care-level"
              value={specs.careLevel || ''}
              onChange={(e) => setSpecs({ careLevel: e.target.value })}
              placeholder="Modéré"
            />
          </div>
          <div>
            <Label htmlFor="highlights">Points forts (un par ligne)</Label>
            <Textarea
              id="highlights"
              value={linesFromArray(specs.highlights)}
              onChange={(e) => setSpecs({ highlights: arrayFromLines(e.target.value) })}
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Introduction (hero)</CardTitle>
            <CardDescription>Paragraphes affichés dans le panneau vert de la fiche</CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addIntroduction}>
            <Plus className="h-4 w-4 mr-1" />
            Paragraphe
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {(specs.introduction || []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun paragraphe — la description courte sera utilisée.</p>
          ) : null}
          {(specs.introduction || []).map((paragraph, i) => (
            <div key={i} className="flex gap-2">
              <Textarea
                value={paragraph}
                onChange={(e) => updateIntroduction(i, e.target.value)}
                rows={4}
                placeholder="Description narrative riche en mots-clés…"
                className="flex-1"
              />
              <Button type="button" variant="ghost" size="icon" onClick={() => removeIntroduction(i)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Sections de la fiche</CardTitle>
            <CardDescription>Bandes Conseils d&apos;entretien, culture, dimensions…</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {FICHE_SECTION_PRESETS.map((preset) => (
              <Button
                key={preset.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addSection(preset)}
              >
                + {preset.title.split(' ').slice(0, 2).join(' ')}…
              </Button>
            ))}
            <Button type="button" variant="secondary" size="sm" onClick={() => addSection()}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {(specs.sections || []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Ajoutez des sections pour enrichir la page (recommandé pour le SEO).
            </p>
          ) : null}
          {(specs.sections || []).map((section, sectionIndex) => (
            <div key={`${section.id}-${sectionIndex}`} className="rounded-lg border p-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={section.title}
                  onChange={(e) => updateSection(sectionIndex, { title: e.target.value })}
                  className="flex-1 min-w-[200px] font-medium"
                />
                <Select
                  value={section.tone}
                  onValueChange={(v) =>
                    updateSection(sectionIndex, { tone: v as ProductSpecSection['tone'] })
                  }
                >
                  <SelectTrigger className="w-[130px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="green">Vert</SelectItem>
                    <SelectItem value="cream">Crème</SelectItem>
                    <SelectItem value="white">Blanc</SelectItem>
                  </SelectContent>
                </Select>
                <Button type="button" variant="ghost" size="icon" onClick={() => moveSection(sectionIndex, -1)}>
                  <ChevronUp className="h-4 w-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => moveSection(sectionIndex, 1)}>
                  <ChevronDown className="h-4 w-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => removeSection(sectionIndex)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>

              <div className="space-y-3">
                {(section.blocks[0]?.items || []).map((item, itemIndex) => (
                  <div key={itemIndex} className="grid gap-2 sm:grid-cols-[180px_1fr_auto]">
                    <Input
                      value={item.label}
                      onChange={(e) => updateSectionItem(sectionIndex, itemIndex, { label: e.target.value })}
                      placeholder="Label (ex. Exposition)"
                    />
                    <Textarea
                      value={item.value}
                      onChange={(e) => updateSectionItem(sectionIndex, itemIndex, { value: e.target.value })}
                      rows={2}
                      placeholder="Valeur détaillée"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeSectionItem(sectionIndex, itemIndex)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => addSectionItem(sectionIndex)}>
                  <Plus className="h-4 w-4 mr-1" />
                  Champ
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Badges écologiques</CardTitle>
            <CardDescription>Pollinisateurs, papillons, etc.</CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addBadge}>
            <Plus className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {(specs.badges || []).map((badge, i) => (
            <div key={i} className="flex flex-wrap gap-2">
              <Select
                value={badge.icon}
                onValueChange={(v) => updateBadge(i, { icon: v as ProductSpecBadge['icon'] })}
              >
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BADGE_ICON_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                value={badge.label}
                onChange={(e) => updateBadge(i, { label: e.target.value })}
                placeholder="Libellé"
                className="flex-1 min-w-[160px]"
              />
              <Button type="button" variant="ghost" size="icon" onClick={() => removeBadge(i)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Points clés (liste courte)</CardTitle>
          <CardDescription>Puces techniques sous la description</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {value.details.map((detail, i) => (
            <div key={i} className="flex gap-2">
              <Input
                value={detail}
                onChange={(e) => updateDetail(i, e.target.value)}
                placeholder="Ex. Rusticité zone 9-11"
                className="flex-1"
              />
              <Button type="button" variant="ghost" size="icon" onClick={() => removeDetail(i)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={addDetail}>
            <Plus className="h-4 w-4 mr-1" />
            Point
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Note de disponibilité</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={specs.disclaimer || ''}
            onChange={(e) => setSpecs({ disclaimer: e.target.value })}
            rows={3}
            placeholder="La disponibilité varie selon les saisons…"
          />
        </CardContent>
      </Card>
    </div>
  )
}
