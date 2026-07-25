/** Structured product specs for Universal Flora botanical / seed pages */

export type ProductSpecField = {
  label: string
  value: string
}

export type ProductSpecBlock = {
  heading?: string
  items?: ProductSpecField[]
  prose?: string[]
}

export type ProductSpecSection = {
  id: string
  title: string
  tone: 'green' | 'cream' | 'white'
  blocks: ProductSpecBlock[]
}

export type ProductSpecBadge = {
  icon: 'bee' | 'butterfly' | 'bird' | 'leaf' | 'sun' | 'droplet'
  label: string
}

export type ProductSpecs = {
  latinName?: string
  commonNames?: string[]
  family?: string
  plantType?: string
  careLevel?: string
  highlights?: string[]
  /** First paragraphs shown in the hero panel (article lead) */
  introduction?: string[]
  /** Extended article body shown below the hero */
  article?: string[]
  badges?: ProductSpecBadge[]
  sections?: ProductSpecSection[]
  disclaimer?: string
}

export const PRODUCT_KINDS = [
  'graines-fleurs',
  'bulbes',
  'plante',
  'accessoire',
  'general',
] as const

export type ProductKind = (typeof PRODUCT_KINDS)[number]

export function parseProductSpecs(raw: unknown): ProductSpecs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return raw as ProductSpecs
}

export function inferProductKind(title: string, productType?: string): ProductKind {
  const t = `${title} ${productType || ''}`.toLowerCase()
  if (/graine|semence|seed/.test(t)) return 'graines-fleurs'
  if (/bulbe|tulipe|narcisse|glaïeul|allium/.test(t)) return 'bulbes'
  if (/engrais|terreau|piège|attache|étiquette|accessoire/.test(t)) return 'accessoire'
  if (/weigela|vaccinium|rubus|acer|plante|vivace|arbuste/.test(t)) return 'plante'
  return 'general'
}

/** Default section layout for flower seed products */
export function grainesFleursSpecTemplate(input: {
  latinName?: string
  commonNames?: string[]
  family?: string
  highlights?: string[]
  introduction?: string[]
  choixProse?: string[]
  semis?: ProductSpecField[]
  culture?: ProductSpecField[]
  floraison?: ProductSpecField[]
}): ProductSpecs {
  const choixProse =
    input.choixProse?.length
      ? input.choixProse
      : input.highlights?.length
        ? input.highlights
        : [
            'Semences sélectionnées pour une floraison généreuse en pot, jardinière ou massif.',
            'Idéal pour débuter un parterre fleuri ou compléter une collection de fleurs coupées.',
          ]

  return {
    latinName: input.latinName,
    commonNames: input.commonNames,
    family: input.family || 'Variées',
    plantType: 'Graines de fleurs',
    careLevel: 'Facile à modéré',
    introduction: input.introduction,
    highlights: input.highlights,
    badges: [
      { icon: 'bee', label: 'Attire les pollinisateurs' },
      { icon: 'butterfly', label: 'Favorise les papillons' },
      { icon: 'sun', label: 'Floraison estivale' },
    ],
    sections: [
      {
        id: 'choix',
        title: 'Bien choisir ces graines',
        tone: 'white',
        blocks: [
          {
            prose: choixProse,
          },
        ],
      },
      {
        id: 'semis',
        title: 'Semis et germination',
        tone: 'green',
        blocks: [
          {
            items: input.semis || [
              { label: 'Période de semis', value: 'Printemps (intérieur ou extérieur selon variété)' },
              { label: 'Profondeur', value: '0,5 à 1 cm' },
              { label: 'Germination', value: '7 à 21 jours' },
              { label: 'Température', value: '18–22 °C' },
            ],
          },
        ],
      },
      {
        id: 'culture',
        title: 'Lumière, sol et arrosage',
        tone: 'cream',
        blocks: [
          {
            items: input.culture || [
              { label: 'Exposition', value: 'Plein soleil à mi-ombre' },
              { label: 'Sol', value: 'Léger, fertile, bien drainé' },
              { label: 'Arrosage', value: 'Régulier — sol humide sans excès' },
              { label: 'Rusticité', value: 'Selon variété (annuelle ou vivace)' },
            ],
          },
        ],
      },
      {
        id: 'floraison',
        title: 'Floraison et récolte',
        tone: 'green',
        blocks: [
          {
            items: input.floraison || [
              { label: 'Floraison', value: 'Été à automne' },
              { label: 'Espacement', value: '20–30 cm' },
              { label: 'Hauteur', value: '30–80 cm selon variété' },
              { label: 'Récolte', value: 'Fleurs coupées dès l\'ouverture des boutons' },
            ],
          },
        ],
      },
    ],
    disclaimer:
      'Les conseils de culture peuvent varier selon le climat au Sénégal et en Côte d\'Ivoire. Adaptez les dates de semis à votre saison locale.',
  }
}

export function bulbesSpecTemplate(input: {
  latinName?: string
  commonNames?: string[]
  quantity?: string
  highlights?: string[]
  introduction?: string[]
  choixProse?: string[]
}): ProductSpecs {
  const choixProse =
    input.choixProse?.length
      ? input.choixProse
      : input.highlights?.length
        ? input.highlights
        : [
            'Bulbes de qualité pour une floraison éclatante au printemps.',
            'Parfaits en massif, bordure ou pot sur terrasse ensoleillée.',
          ]

  return {
    latinName: input.latinName,
    commonNames: input.commonNames,
    family: 'Liliaceae',
    plantType: 'Bulbes à planter',
    careLevel: 'Facile',
    introduction: input.introduction,
    highlights: input.highlights,
    badges: [
      { icon: 'sun', label: 'Plein soleil' },
      { icon: 'leaf', label: 'Floraison printanière' },
    ],
    sections: [
      {
        id: 'choix',
        title: 'Bien choisir ces bulbes',
        tone: 'white',
        blocks: [
          {
            prose: choixProse,
          },
        ],
      },
      {
        id: 'plantation',
        title: 'Plantation et culture',
        tone: 'green',
        blocks: [
          {
            items: [
              { label: 'Période', value: 'Automne (avant les gelées)' },
              { label: 'Profondeur', value: '10–15 cm' },
              { label: 'Espacement', value: '10–12 cm' },
              { label: 'Quantité', value: input.quantity || 'Selon emballage' },
              { label: 'Exposition', value: 'Plein soleil' },
              { label: 'Sol', value: 'Bien drainé, fertile' },
            ],
          },
        ],
      },
      {
        id: 'floraison',
        title: 'Floraison',
        tone: 'cream',
        blocks: [
          {
            items: [
              { label: 'Floraison', value: 'Printemps' },
              { label: 'Entretien', value: 'Laisser le feuillage faner avant de couper' },
              { label: 'Rusticité', value: 'Zone 3 et plus' },
            ],
          },
        ],
      },
    ],
    disclaimer:
      'Au Sénégal et en Côte d\'Ivoire, conservez les bulbes au frais et plantez selon votre saison locale.',
  }
}

export const UF_GEO_DISCLAIMER =
  'La disponibilité varie selon les arrivages et les saisons. Ces fiches vous guident dans vos choix pour le jardin, la culture en pot et les aménagements extérieurs au Sénégal et en Côte d\'Ivoire. Adaptez les conseils de rusticité et de plantation à votre climat local.'

/** Pepiniere-style fiche for live plants / shrubs */
export function planteSpecTemplate(input: Partial<ProductSpecs> & { sections?: ProductSpecSection[] }): ProductSpecs {
  return {
    careLevel: input.careLevel || 'Modéré',
    badges: input.badges?.length
      ? input.badges
      : [
          { icon: 'bee', label: 'Attire les pollinisateurs' },
          { icon: 'butterfly', label: 'Favorise les papillons' },
          { icon: 'bird', label: 'Favorable aux oiseaux' },
        ],
    disclaimer: input.disclaimer || UF_GEO_DISCLAIMER,
    ...input,
    sections: input.sections?.length ? input.sections : [],
  }
}

export function mergeProductSpecs(base: ProductSpecs, overlay: ProductSpecs): ProductSpecs {
  return {
    ...base,
    ...overlay,
    commonNames: overlay.commonNames?.length ? overlay.commonNames : base.commonNames,
    introduction: overlay.introduction?.length ? overlay.introduction : base.introduction,
    article: overlay.article?.length ? overlay.article : base.article,
    highlights: overlay.highlights?.length ? overlay.highlights : base.highlights,
    sections: overlay.sections?.length ? overlay.sections : base.sections,
    badges: overlay.badges?.length ? overlay.badges : base.badges,
    disclaimer: overlay.disclaimer || base.disclaimer,
  }
}

const SECTION_ORDER = [
  'choix',
  'culture',
  'plantation',
  'semis',
  'traits',
  'floraison',
  'dimensions',
  'association',
  'entretien',
  'pourquoi',
  'fiche-technique',
]

/** Drop mangled parser rows (broken label/value splits) */
export function isValidSpecField(item: ProductSpecField): boolean {
  const { label, value } = item
  if (!label?.trim() || !value?.trim()) return false
  if (value.length < 2) return false
  if (/^[,.;\s—-]+/.test(value) && value.length < 40) return false
  if (label.length > 50 && value.length < 25) return false
  if (/^(tulipe|fleurs|ambiance|massifs|bordures|plantations|sol|plein)/i.test(label) && value.length < 30)
    return false
  return true
}

export function normalizeSpecsForDisplay(specs: ProductSpecs): ProductSpecs {
  const sections = (specs.sections || [])
    .map((section) => ({
      ...section,
      blocks: section.blocks
        .map((block) => ({
          ...block,
          items: block.items?.filter(isValidSpecField),
          prose: block.prose?.filter((p) => p.length >= 40),
        }))
        .filter((b) => (b.items?.length ?? 0) > 0 || (b.prose?.length ?? 0) > 0 || b.heading),
    }))
    .filter((section) => section.blocks.length > 0)
    .sort((a, b) => {
      const ai = SECTION_ORDER.indexOf(a.id)
      const bi = SECTION_ORDER.indexOf(b.id)
      const ar = ai === -1 ? 99 : ai
      const br = bi === -1 ? 99 : bi
      return ar - br
    })

  return { ...specs, sections }
}

/** All narrative paragraphs for the article band */
export function collectDisplayArticleParagraphs(
  specs: ProductSpecs,
  description?: string
): string[] {
  const seen = new Set<string>()
  const add = (text: string) => {
    const key = text.slice(0, 80)
    if (text.length >= 50 && !seen.has(key) && !/^✨|^🌿|^🔹|^✅/.test(text.trim())) {
      seen.add(key)
      paragraphs.push(text)
    }
  }

  const paragraphs: string[] = []
  for (const p of specs.introduction || []) add(p)
  for (const p of specs.article || []) add(p)

  const choix = specs.sections?.find((s) => s.id === 'choix')
  for (const block of choix?.blocks || []) {
    for (const item of block.items || []) {
      if (item.value.length >= 80 && /atout|utilisation|culture|entretien|pourquoi/i.test(item.label)) {
        add(item.value)
      }
    }
    for (const p of block.prose || []) add(p)
  }

  if (!paragraphs.length && description) {
    for (const p of description.split(/\n{2,}/)) add(p.trim())
  }

  return paragraphs
}

function splitIntoParagraphs(text: string, maxParagraphs = 5): string[] {
  if (!text?.trim()) return []
  if (text.includes('\n\n')) {
    return text
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 40)
      .slice(0, maxParagraphs)
  }

  const sentences = text.match(/[^.!?]+[.!?]+(?:\s|$)/g) || [text]
  const paragraphs: string[] = []
  let chunk = ''

  for (const sentence of sentences) {
    const next = chunk + sentence
    if (next.length > 220 && chunk.length >= 80) {
      paragraphs.push(chunk.trim())
      chunk = sentence
    } else {
      chunk = next
    }
  }
  if (chunk.trim().length >= 40) paragraphs.push(chunk.trim())

  return paragraphs.slice(0, maxParagraphs)
}

function choixTitle(productKind?: string | null): string {
  if (productKind === 'graines-fleurs') return 'Bien choisir ces graines'
  if (productKind === 'bulbes') return 'Bien choisir ces bulbes'
  return 'Bien choisir cette plante'
}

const UF_CULTURE_NOTE =
  'Au Sénégal et en Côte d\'Ivoire, privilégiez une plantation en saison des pluies ou un arrosage régulier en saison sèche. Adaptez l\'exposition et la protection du sol à votre microclimat local (littoral, intérieur, terrasse).'

const UF_ASSOCIATION_NOTE =
  'Associez avec des plantes aux besoins hydriques similaires. En pot, vérifiez le drainage et rempotez tous les 2 à 3 ans selon la croissance.'

/** Build full pepiniere-style fiche from sparse specs + UF personalization */
export function enrichSpecsForUniversalFlora(
  specs: ProductSpecs,
  opts?: { description?: string; productKind?: string | null; title?: string }
): ProductSpecs {
  const normalized = normalizeSpecsForDisplay(specs)
  const rawIntro =
    normalized.introduction?.join(' ') ||
    splitIntoParagraphs(opts?.description || '').join(' ') ||
    ''
  const introParagraphs = splitIntoParagraphs(rawIntro, 4)
  const heroIntro = introParagraphs.slice(0, 3)
  const overflowIntro = introParagraphs.slice(3)
  const extraArticle = (normalized.article || []).filter(
    (p) => p.length >= 40 && !heroIntro.some((h) => h.slice(0, 60) === p.slice(0, 60))
  )

  let sections = [...(normalized.sections || [])]

  if (!sections.some((s) => s.id === 'choix') && heroIntro.length > 0) {
    const items: ProductSpecField[] = []

    if (heroIntro[0]) {
      items.push({ label: 'Atout principal', value: heroIntro[0] })
    }
    if (heroIntro[1]) {
      items.push({ label: 'Utilisation au jardin', value: heroIntro[1] })
    }
    if (heroIntro[2]) {
      items.push({ label: 'Culture et entretien', value: heroIntro[2] })
    } else if (heroIntro[0]) {
      items.push({
        label: 'Culture et entretien',
        value: heroIntro[0],
      })
    }

    items.push({
      label: 'Conseils Universal Flora',
      value: UF_CULTURE_NOTE,
    })

    sections.unshift({
      id: 'choix',
      title: choixTitle(opts?.productKind),
      tone: 'white',
      blocks: [{ items: items.filter((i) => i.value.length >= 40) }],
    })
  }

  if (!sections.some((s) => s.id === 'association')) {
    const culture = sections.find((s) => s.id === 'culture')
    const espacement = culture?.blocks.flatMap((b) => b.items || []).find((i) =>
      /espacement/i.test(i.label)
    )?.value

    sections.push({
      id: 'association',
      title: 'Association, espacement et récolte',
      tone: 'cream',
      blocks: [
        {
          items: [
            ...(espacement
              ? [{ label: 'Espacement recommandé', value: espacement }]
              : [{ label: 'Espacement recommandé', value: 'Selon variété — voir fiche technique' }]),
            {
              label: 'Plantes compagnes et conseils',
              value: UF_ASSOCIATION_NOTE,
            },
            {
              label: 'Disponibilité Universal Flora',
              value:
                'Variété proposée par Universal Flora pour le Sénégal et la Côte d\'Ivoire. Stock et format selon arrivage.',
            },
          ],
        },
      ],
    })
  }

  sections = sections.sort((a, b) => {
    const ai = SECTION_ORDER.indexOf(a.id)
    const bi = SECTION_ORDER.indexOf(b.id)
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
  })

  return normalizeSpecsForDisplay({
    ...normalized,
    latinName: normalized.latinName || opts?.title,
    introduction: heroIntro.length ? heroIntro : normalized.introduction,
    article: [...overflowIntro, ...extraArticle],
    sections,
    disclaimer: normalized.disclaimer || UF_GEO_DISCLAIMER,
  })
}
