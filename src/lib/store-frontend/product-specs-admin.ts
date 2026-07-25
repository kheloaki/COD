import {
  PRODUCT_KINDS,
  type ProductKind,
  type ProductSpecBadge,
  type ProductSpecField,
  type ProductSpecSection,
  type ProductSpecs,
  parseProductSpecs,
  planteSpecTemplate,
  grainesFleursSpecTemplate,
  bulbesSpecTemplate,
} from './product-specs'

export type ProductFicheFormData = {
  subtitle: string
  productKind: ProductKind | ''
  origin: string
  material: string
  saleLabel: string
  details: string[]
  specs: ProductSpecs
}

export function emptyFicheFormData(): ProductFicheFormData {
  return {
    subtitle: '',
    productKind: '',
    origin: '',
    material: '',
    saleLabel: '',
    details: [],
    specs: {},
  }
}

export function ficheFormFromProduct(product: {
  subtitle?: string | null
  productKind?: string | null
  origin?: string | null
  material?: string | null
  saleLabel?: string | null
  details?: unknown
  specs?: unknown
  title?: string
}): ProductFicheFormData {
  const specs = parseProductSpecs(product.specs)
  const kind = PRODUCT_KINDS.includes(product.productKind as ProductKind)
    ? (product.productKind as ProductKind)
    : ''

  return {
    subtitle: product.subtitle || '',
    productKind: kind,
    origin: product.origin || '',
    material: product.material || '',
    saleLabel: product.saleLabel || '',
    details: Array.isArray(product.details) ? (product.details as string[]) : [],
    specs: {
      ...specs,
      latinName: specs.latinName || product.title,
    },
  }
}

export function cleanSpecsForSave(specs: ProductSpecs): ProductSpecs {
  const out: ProductSpecs = {}

  if (specs.latinName?.trim()) out.latinName = specs.latinName.trim()
  if (specs.family?.trim()) out.family = specs.family.trim()
  if (specs.plantType?.trim()) out.plantType = specs.plantType.trim()
  if (specs.careLevel?.trim()) out.careLevel = specs.careLevel.trim()
  if (specs.disclaimer?.trim()) out.disclaimer = specs.disclaimer.trim()

  const commonNames = specs.commonNames?.map((s) => s.trim()).filter(Boolean)
  if (commonNames?.length) out.commonNames = commonNames

  const highlights = specs.highlights?.map((s) => s.trim()).filter(Boolean)
  if (highlights?.length) out.highlights = highlights

  const introduction = specs.introduction?.map((s) => s.trim()).filter((s) => s.length >= 20)
  if (introduction?.length) out.introduction = introduction

  const article = specs.article?.map((s) => s.trim()).filter((s) => s.length >= 20)
  if (article?.length) out.article = article

  const badges = specs.badges?.filter((b) => b.label?.trim())
  if (badges?.length) out.badges = badges

  const sections = specs.sections
    ?.map((section) => cleanSection(section))
    .filter((s) => s.blocks.some((b) => (b.items?.length ?? 0) > 0 || (b.prose?.length ?? 0) > 0))
  if (sections?.length) out.sections = sections

  return out
}

function cleanSection(section: ProductSpecSection): ProductSpecSection {
  return {
    id: section.id || slugifySectionId(section.title),
    title: section.title.trim() || 'Section',
    tone: section.tone || 'cream',
    blocks: section.blocks
      .map((block) => ({
        heading: block.heading?.trim() || undefined,
        items: block.items
          ?.map((item) => ({ label: item.label.trim(), value: item.value.trim() }))
          .filter((item) => item.label && item.value),
        prose: block.prose?.map((p) => p.trim()).filter((p) => p.length >= 10),
      }))
      .filter((b) => (b.items?.length ?? 0) > 0 || (b.prose?.length ?? 0) > 0),
  }
}

export function slugifySectionId(title: string): string {
  const map: Record<string, string> = {
    'bien choisir cette plante': 'choix',
    'bien choisir ces bulbes': 'choix',
    'bien choisir ces graines': 'choix',
    'lumière, sol, eau et rusticité': 'culture',
    'floraison, feuillage et forme': 'floraison',
    'dimensions et croissance': 'dimensions',
    'association, espacement et récolte': 'association',
  }
  const key = title.toLowerCase().trim()
  if (map[key]) return map[key]
  return key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'section'
}

export function applyFicheTemplate(kind: ProductKind, title: string, current: ProductSpecs): ProductSpecs {
  const base = {
    latinName: current.latinName || title,
    commonNames: current.commonNames?.length ? current.commonNames : [title],
    introduction: current.introduction,
    highlights: current.highlights,
  }

  const template =
    kind === 'graines-fleurs'
      ? grainesFleursSpecTemplate(base)
      : kind === 'bulbes'
        ? bulbesSpecTemplate(base)
        : planteSpecTemplate({ ...base, careLevel: current.careLevel || 'Modéré' })

  return {
    ...template,
    ...current,
    latinName: current.latinName || template.latinName,
    commonNames: current.commonNames?.length ? current.commonNames : template.commonNames,
    introduction: current.introduction?.length ? current.introduction : template.introduction,
    sections: current.sections?.length ? current.sections : template.sections,
    badges: current.badges?.length ? current.badges : template.badges,
    careLevel: current.careLevel || template.careLevel,
    disclaimer: current.disclaimer || template.disclaimer,
  }
}

export const FICHE_SECTION_PRESETS: { title: string; id: string; tone: ProductSpecSection['tone'] }[] = [
  { title: 'Bien choisir cette plante', id: 'choix', tone: 'white' },
  { title: 'Lumière, sol, eau et rusticité', id: 'culture', tone: 'green' },
  { title: 'Floraison, feuillage et forme', id: 'floraison', tone: 'cream' },
  { title: 'Dimensions et croissance', id: 'dimensions', tone: 'green' },
  { title: 'Association, espacement et récolte', id: 'association', tone: 'cream' },
]

export const BADGE_ICON_OPTIONS: { value: ProductSpecBadge['icon']; label: string }[] = [
  { value: 'bee', label: 'Pollinisateurs' },
  { value: 'butterfly', label: 'Papillons' },
  { value: 'bird', label: 'Oiseaux / animaux' },
  { value: 'leaf', label: 'Feuillage' },
  { value: 'sun', label: 'Soleil' },
  { value: 'droplet', label: 'Eau' },
]

export const CHOIX_FIELD_PRESETS: ProductSpecField[] = [
  { label: 'Atout principal', value: '' },
  { label: 'Utilisation au jardin', value: '' },
  { label: 'Culture en pot', value: '' },
  { label: 'Entretien saisonnier', value: '' },
]
