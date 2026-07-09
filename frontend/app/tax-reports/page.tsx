"use client"

import { useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/dashboard-layout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Calculator, Download, TrendingUp, AlertCircle, FileSpreadsheet } from 'lucide-react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'

interface Bill {
  id: number; vendor: string; category: string; amount: string; taxAmount: string
  isTaxDeductible: boolean; aiSummary: string; uploadDate: string; isAnomaly: boolean
  cgst: string; sgst: string; igst: string; gstSlab: number; taxableAmount: string
}
interface GstSummary {
  totalTaxableAmount: number; totalCgst: number; totalSgst: number; totalIgst: number
  totalGstPaid: number; itcEligible: number; slabBreakdown: Record<string, number>
  totalBills: number; state: string
}

const INR = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n)
const parseAmt = (s: string) => { try { return parseFloat(s?.replace(/[^0-9.]/g, '') || '0') || 0 } catch { return 0 } }
const COLORS = ['#2c5aa0', '#3d9970', '#d4a574', '#e07a5f', '#5b8fbf']

export default function TaxReportsPage() {
  const [bills, setBills] = useState<Bill[]>([])
  const [gstSummary, setGstSummary] = useState<GstSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('http://localhost:8080/api/bills').then(r => r.json()),
      fetch('http://localhost:8080/api/gst/summary').then(r => r.json()),
    ]).then(([billsData, gstData]) => {
      if (billsData.status === 'success') setBills(billsData.data)
      if (gstData.status === 'success') setGstSummary(gstData.data)
    }).catch(console.error).finally(() => setLoading(false))
  }, [])

  const totalExpenses = bills.reduce((s, b) => s + parseAmt(b.amount), 0)
  const deductibleTotal = bills.filter(b => b.isTaxDeductible).reduce((s, b) => s + parseAmt(b.amount), 0)

  const byCategory: Record<string, { total: number; count: number; deductible: number }> = {}
  bills.forEach(b => {
    if (!byCategory[b.category]) byCategory[b.category] = { total: 0, count: 0, deductible: 0 }
    byCategory[b.category].total += parseAmt(b.amount)
    byCategory[b.category].count += 1
    if (b.isTaxDeductible) byCategory[b.category].deductible += parseAmt(b.amount)
  })

  const slabData = gstSummary?.slabBreakdown
    ? Object.entries(gstSummary.slabBreakdown).map(([slab, amount]) => ({ name: `${slab}% GST`, value: amount as number }))
    : []

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">GST Reports</h2>
            <p className="text-muted-foreground">
              AI-powered GST compliance for Uttar Pradesh (State Code: 09)
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => window.open('http://localhost:8080/api/bills/report/csv', '_blank')}>
              <Download className="h-4 w-4 mr-2" /> CSV Report
            </Button>
            <Button onClick={() => window.open('http://localhost:8080/api/gst/report/gstr1', '_blank')} className="bg-green-700 hover:bg-green-800 text-white">
              <FileSpreadsheet className="h-4 w-4 mr-2" /> Download GSTR-1
            </Button>
            <Button onClick={() => window.open('http://localhost:8080/api/gst/report/gstr3b', '_blank')} className="bg-blue-700 hover:bg-blue-800 text-white">
              <FileSpreadsheet className="h-4 w-4 mr-2" /> Download GSTR-3B
            </Button>
          </div>
        </div>

        {/* Top metric cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-primary" /> Total Expenses
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{INR(totalExpenses)}</div>
              <p className="text-xs text-muted-foreground">{bills.length} receipts · UP state</p>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-accent" /> Total GST Paid
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-500">{INR(gstSummary?.totalGstPaid || 0)}</div>
              <p className="text-xs text-muted-foreground">CGST + SGST + IGST</p>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <Calculator className="h-4 w-4 text-accent" /> ITC Eligible
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{INR(gstSummary?.itcEligible || 0)}</div>
              <p className="text-xs text-muted-foreground">Input Tax Credit claimable</p>
            </CardContent>
          </Card>
        </div>

        {/* GST Breakdown */}
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="border-border">
            <CardHeader>
              <CardTitle>GST Component Breakdown</CardTitle>
              <CardDescription>CGST / SGST / IGST totals (UP intra-state default)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { label: 'Taxable Amount', value: gstSummary?.totalTaxableAmount || 0, color: 'text-foreground' },
                { label: 'CGST (Central)', value: gstSummary?.totalCgst || 0, color: 'text-blue-600' },
                { label: 'SGST (UP State)', value: gstSummary?.totalSgst || 0, color: 'text-purple-600' },
                { label: 'IGST (Inter-state)', value: gstSummary?.totalIgst || 0, color: 'text-orange-500' },
                { label: 'ITC Eligible', value: gstSummary?.itcEligible || 0, color: 'text-green-600' },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-center border-b border-border/40 pb-2">
                  <span className="text-sm text-muted-foreground">{row.label}</span>
                  <span className={`font-semibold text-sm ${row.color}`}>{INR(row.value)}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader>
              <CardTitle>GST by Rate Slab</CardTitle>
              <CardDescription>Tax collected across 0%, 5%, 12%, 18%, 28% slabs</CardDescription>
            </CardHeader>
            <CardContent>
              {slabData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No GST data yet.</div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={slabData} cx="50%" cy="50%" outerRadius={80} dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                      {slabData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => [INR(v), 'GST Paid']} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Category table */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle>Tax Deductions by Category</CardTitle>
            <CardDescription>AI-classified spending with ITC eligibility</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? <p className="text-center text-muted-foreground py-4">Loading...</p>
              : Object.keys(byCategory).length === 0
              ? <p className="text-center text-muted-foreground py-4">No receipts yet. Upload from Dashboard!</p>
              : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="pb-2 text-muted-foreground">Category</th>
                      <th className="pb-2 text-muted-foreground">Bills</th>
                      <th className="pb-2 text-muted-foreground">Total (₹)</th>
                      <th className="pb-2 text-muted-foreground">Deductible (₹)</th>
                      <th className="pb-2 text-muted-foreground">Est. Tax Saving</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(byCategory).map(([cat, d]) => (
                      <tr key={cat} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-3 font-medium">{cat}</td>
                        <td className="py-3 text-muted-foreground">{d.count}</td>
                        <td className="py-3">{INR(d.total)}</td>
                        <td className="py-3 text-green-600">{INR(d.deductible)}</td>
                        <td className="py-3 font-semibold text-accent">{INR(d.deductible * 0.10)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
          </CardContent>
        </Card>

        {/* Per-receipt AI analysis */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle>AI Receipt Analysis</CardTitle>
            <CardDescription>Gemini AI summaries with GST flags</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {bills.slice(0, 10).map(b => (
                <div key={b.id} className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-muted/30">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-medium text-sm">{b.vendor || 'Unknown'}</span>
                      <Badge variant="outline" className="text-xs">{b.category}</Badge>
                      {b.gstSlab != null && <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">GST {b.gstSlab}%</Badge>}
                      {b.isTaxDeductible && <Badge variant="outline" className="text-xs bg-green-50 text-green-800 border-0">ITC Eligible</Badge>}
                      {b.isAnomaly && <Badge variant="outline" className="text-xs bg-red-50 text-red-800 border-0">⚠ Anomaly</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{b.aiSummary}</p>
                    {(b.cgst || b.sgst) && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Taxable: {INR(parseAmt(b.taxableAmount))} · CGST: {INR(parseAmt(b.cgst))} · SGST: {INR(parseAmt(b.sgst))}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-sm">{b.amount ? INR(parseAmt(b.amount)) : '—'}</div>
                    <div className="text-xs text-muted-foreground">{new Date(b.uploadDate).toLocaleDateString('en-IN')}</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
