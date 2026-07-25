import { z } from 'zod'

export const createCategorySchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase with hyphens'),
  description: z.string().optional(),
  imageUrl: z.string().url().optional().or(z.literal('')),
  position: z.number().int().nonnegative().optional(),
})

export const updateCategorySchema = createCategorySchema.partial()

export type ProductCategorySummary = {
  id: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  position: number
  _count?: { products: number }
}

/** Default storefront categories — seeded per tenant when missing */
export const DEFAULT_STORE_CATEGORIES = [
  {
    slug: 'graines-fleurs',
    name: 'Graines de fleurs',
    description: 'Semences florales adaptées aux climats chauds et aux saisons des pluies.',
    position: 1,
  },
  {
    slug: 'potager',
    name: 'Graines et potager',
    description: 'Légumes, aromatiques et cultures comestibles.',
    position: 2,
  },
  {
    slug: 'annuelles',
    name: 'Plantes annuelles',
    description: 'Massifs, bordures et jardinières.',
    position: 3,
  },
  {
    slug: 'vivaces',
    name: 'Plantes vivaces',
    description: 'Variétés pérennes pour jardins tropicaux et subtropicaux.',
    position: 4,
  },
  {
    slug: 'bulbes',
    name: 'Bulbes et oignons',
    description: 'Plantation selon les saisons.',
    position: 5,
  },
  {
    slug: 'arbustes',
    name: 'Arbustes',
    description: 'Haies, massifs et structure du jardin.',
    position: 6,
  },
  {
    slug: 'arbres',
    name: 'Arbres',
    description: 'Ombrage, fruitiers et ornementaux.',
    position: 7,
  },
  {
    slug: 'interieur',
    name: "Plantes d'intérieur",
    description: 'Vert déco pour maisons et bureaux.',
    position: 8,
  },
  {
    slug: 'materiel',
    name: 'Matériel de jardinage',
    description: 'Terreaux, outils, godets et accessoires.',
    position: 9,
  },
  {
    slug: 'cadeaux',
    name: 'Idées cadeaux',
    description: 'Semences, kits et accessoires pour passionnés.',
    position: 10,
  },
] as const

export function categorySlugFromProductKind(productKind?: string | null): string | null {
  switch (productKind) {
    case 'graines-fleurs':
      return 'graines-fleurs'
    case 'bulbes':
      return 'bulbes'
    case 'plante':
      return 'vivaces'
    case 'accessoire':
      return 'materiel'
    default:
      return null
  }
}
