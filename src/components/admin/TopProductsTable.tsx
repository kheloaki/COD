'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Filter, Edit, Trash2, ChevronLeft, ChevronRight, ChevronDown, Star } from 'lucide-react'
import Link from 'next/link'

interface Product {
  code: string
  product: string
  brand: string
  price: string
  rating: number
  reviews: number
  category: string
  categoryColor: string
}

const mockProducts: Product[] = [
  {
    code: 'DEWYDGW',
    product: 'Ergonomic Chair',
    brand: 'Dyran',
    price: '$43.74',
    rating: 4.3,
    reviews: 13636,
    category: 'Chair',
    categoryColor: 'bg-pink-100 text-pink-800',
  },
  {
    code: 'ERDYDGW',
    product: 'Vyome Wardrobe',
    brand: 'Vyome',
    price: '$43.74',
    rating: 4.4,
    reviews: 6324,
    category: 'Wardrobe',
    categoryColor: 'bg-orange-100 text-orange-800',
  },
  {
    code: 'FWEHFHW',
    product: 'Multipurpose Desk',
    brand: 'Dyran',
    price: '$43.74',
    rating: 4.8,
    reviews: 3312,
    category: 'Table',
    categoryColor: 'bg-purple-100 text-purple-800',
  },
  {
    code: 'EWHDEFE',
    product: 'Exclusive Dining',
    brand: 'Dyran',
    price: '$43.74',
    rating: 4.6,
    reviews: 4323,
    category: 'Dining',
    categoryColor: 'bg-blue-100 text-blue-800',
  },
  {
    code: 'WERWEGN',
    product: 'Ergonomic Momento Chairs',
    brand: 'Generous',
    price: '$43.74',
    rating: 4.5,
    reviews: 12214,
    category: 'Chair',
    categoryColor: 'bg-pink-100 text-pink-800',
  },
]

export function TopProductsTable() {
  const [currentPage, setCurrentPage] = useState(1)
  const totalPages = 26
  const itemsPerPage = 5
  const totalItems = 120

  return (
    <Card className="rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-100 px-8 pt-8 pb-4">
        <CardTitle className="text-lg font-semibold">Top Products</CardTitle>
        <Button variant="outline" className="border-neutral-200 bg-neutral-50 rounded-xl font-semibold text-slate-700">
          <Filter className="h-4 w-4 mr-2" />
          Filter
        </Button>
      </CardHeader>
      <CardContent className="px-8 pb-8">
        <div className="border border-neutral-100 rounded-2xl overflow-hidden bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-neutral-50 hover:bg-neutral-50 border-b border-neutral-100">
                <TableHead className="font-semibold text-gray-900 py-4">
                  <div className="flex items-center gap-1">
                    Product Code
                    <ChevronDown className="h-4 w-4 text-gray-400" />
                  </div>
                </TableHead>
                <TableHead className="font-semibold text-gray-900 py-4">
                  <div className="flex items-center gap-1">
                    PRODUCT
                    <ChevronDown className="h-4 w-4 text-gray-400" />
                  </div>
                </TableHead>
                <TableHead className="font-semibold text-gray-900 py-4">
                  <div className="flex items-center gap-1">
                    BRAND
                    <ChevronDown className="h-4 w-4 text-gray-400" />
                  </div>
                </TableHead>
                <TableHead className="font-semibold text-gray-900 py-4">
                  <div className="flex items-center gap-1">
                    PRICE
                    <ChevronDown className="h-4 w-4 text-gray-400" />
                  </div>
                </TableHead>
                <TableHead className="font-semibold text-gray-900 py-4">
                  <div className="flex items-center gap-1">
                    RATING
                    <ChevronDown className="h-4 w-4 text-gray-400" />
                  </div>
                </TableHead>
                <TableHead className="font-semibold text-gray-900 py-4">
                  <div className="flex items-center gap-1">
                    REVIEWS
                    <ChevronDown className="h-4 w-4 text-gray-400" />
                  </div>
                </TableHead>
                <TableHead className="font-semibold text-gray-900 py-4">
                  <div className="flex items-center gap-1">
                    CATEGORY
                    <ChevronDown className="h-4 w-4 text-gray-400" />
                  </div>
                </TableHead>
                <TableHead className="font-semibold text-gray-900 py-4">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {mockProducts.map((product) => (
              <TableRow key={product.code} className="hover:bg-neutral-50 border-b border-neutral-50">
                  <TableCell className="py-4 font-medium text-gray-900">{product.code}</TableCell>
                  <TableCell className="py-4 text-gray-900">{product.product}</TableCell>
                  <TableCell className="py-4 text-gray-600">{product.brand}</TableCell>
                  <TableCell className="py-4 text-gray-900">{product.price}</TableCell>
                  <TableCell className="py-4">
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      <span className="text-gray-900">{product.rating}</span>
                    </div>
                  </TableCell>
                  <TableCell className="py-4 text-gray-900">
                    {product.reviews.toLocaleString()}
                  </TableCell>
                  <TableCell className="py-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${product.categoryColor}`}>
                      {product.category}
                    </span>
                  </TableCell>
                  <TableCell className="py-4">
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <Edit className="h-4 w-4 text-gray-600" />
                      </Button>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-gray-600">
            Showing {((currentPage - 1) * itemsPerPage) + 1} of {totalItems}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="border-neutral-200 bg-neutral-50 rounded-xl"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-1">
              {currentPage > 1 && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(1)}
                    className="border-neutral-200 bg-neutral-50 rounded-xl min-w-[40px]"
                  >
                    1
                  </Button>
                  {currentPage > 2 && <span className="px-2 text-gray-400">...</span>}
                </>
              )}
              <Button
                variant="default"
                size="sm"
                className="bg-[#D97706] hover:bg-[#B45309] text-white min-w-[40px]"
              >
                {currentPage}
              </Button>
              {currentPage < totalPages && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(2)}
                    className="border-neutral-200 bg-neutral-50 rounded-xl min-w-[40px]"
                  >
                    2
                  </Button>
                  {currentPage < totalPages - 1 && <span className="px-2 text-gray-400">...</span>}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(totalPages)}
                    className="border-neutral-200 bg-neutral-50 rounded-xl min-w-[40px]"
                  >
                    {totalPages}
                  </Button>
                </>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="border-neutral-200 bg-neutral-50 rounded-xl"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

