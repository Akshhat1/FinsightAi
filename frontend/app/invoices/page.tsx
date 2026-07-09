"use client"

import { useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/dashboard-layout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Search, FileText, Sparkles } from 'lucide-react'

interface Bill {
  id: number
  filename: string
  vendor: string
  category: string
  amount: string
  isTaxDeductible: boolean
  aiSummary: string
  extractedText: string
  uploadDate: string
  isAnomaly: boolean
  confidence: number
}

export default function InvoicesPage() {
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [appliedFilters, setAppliedFilters] = useState<Record<string, any> | null>(null)

  const fetchAll = async () => {
    setLoading(true)
    try {
      const r = await fetch('http://localhost:8080/api/bills')
      const d = await r.json()
      if (d.status === 'success') setBills(d.data)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => { fetchAll() }, [])

  const handleSearch = async () => {
    if (!query.trim()) { fetchAll(); setAppliedFilters(null); return }
    setSearching(true)
    try {
      const r = await fetch('http://localhost:8080/api/bills/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      })
      const d = await r.json()
      if (d.status === 'success') {
        setBills(d.data)
        setAppliedFilters(d.appliedFilters)
      }
    } catch (e) { console.error(e) }
    finally { setSearching(false) }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Enter') handleSearch() }

  const clearSearch = () => { setQuery(''); setAppliedFilters(null); fetchAll() }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Invoices & Receipts</h2>
          <p className="text-muted-foreground">Search and manage all your AI-processed documents.</p>
        </div>

        {/* NLP Search Bar */}
        <Card className="border-border">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-accent" />
              Natural Language Search
            </CardTitle>
            <CardDescription>Ask anything — "show food bills", "travel over $100", "all deductible expenses"</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder='e.g. "Show me all food expenses" or "travel bills over $50"'
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                />
              </div>
              <Button onClick={handleSearch} disabled={searching}>
                {searching ? 'Searching...' : 'Ask AI'}
              </Button>
              {appliedFilters && (
                <Button variant="outline" onClick={clearSearch}>Clear</Button>
              )}
            </div>
            {appliedFilters && (
              <div className="mt-2 flex gap-2 flex-wrap">
                <span className="text-xs text-muted-foreground">Applied filters:</span>
                {Object.entries(appliedFilters).map(([k, v]) => v && (
                  <Badge key={k} variant="outline" className="text-xs bg-accent/10 border-accent/30">
                    {k}: {String(v)}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Invoices Table */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Document Vault
            </CardTitle>
            <CardDescription>{bills.length} documents found</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center py-6 text-muted-foreground">Loading invoices...</p>
            ) : bills.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>No invoices found. Try a different search, or upload receipts from the Dashboard.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="pb-2 text-muted-foreground">Date</th>
                      <th className="pb-2 text-muted-foreground">Vendor</th>
                      <th className="pb-2 text-muted-foreground">Category</th>
                      <th className="pb-2 text-muted-foreground">Amount</th>
                      <th className="pb-2 text-muted-foreground">AI Summary</th>
                      <th className="pb-2 text-muted-foreground">Flags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills.map(b => (
                      <tr key={b.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-3 text-muted-foreground whitespace-nowrap">
                          {new Date(b.uploadDate).toLocaleDateString()}
                        </td>
                        <td className="py-3 font-medium">{b.vendor || b.filename}</td>
                        <td className="py-3">
                          <Badge variant="outline" className="text-xs">{b.category}</Badge>
                        </td>
                        <td className="py-3 font-semibold">{b.amount ? `$${b.amount}` : '—'}</td>
                        <td className="py-3 text-muted-foreground max-w-xs truncate text-xs">{b.aiSummary}</td>
                        <td className="py-3">
                          <div className="flex gap-1 flex-wrap">
                            {b.isTaxDeductible && <Badge variant="outline" className="text-xs bg-green-100 text-green-800 border-0">Deductible</Badge>}
                            {b.isAnomaly && <Badge variant="outline" className="text-xs bg-red-100 text-red-800 border-0">⚠ Anomaly</Badge>}
                            {b.confidence && b.confidence > 0.8 && <Badge variant="outline" className="text-xs bg-blue-100 text-blue-800 border-0">High Confidence</Badge>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
