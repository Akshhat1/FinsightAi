"use client"

import { useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/dashboard-layout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ReferenceLine
} from 'recharts'
import { TrendingUp, TrendingDown, Activity, BrainCircuit } from 'lucide-react'

interface Bill { id: number; category: string; amount: string; uploadDate: string; isAnomaly: boolean }
interface ForecastPoint { ds: string; yhat: number; yhat_lower: number; yhat_upper: number }

const COLORS = ['#2c5aa0', '#3d9970', '#d4a574', '#e07a5f', '#5b8fbf', '#8b5a8e', '#f2cc8f']
const INR = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
const parseAmt = (s: string) => { try { return parseFloat(s?.replace(/[^0-9.]/g, '') || '0') || 0 } catch { return 0 } }

export default function AnalyticsPage() {
  const [bills, setBills] = useState<Bill[]>([])
  const [history, setHistory] = useState<{ month: string; total: number }[]>([])
  const [forecast, setForecast] = useState<ForecastPoint[]>([])
  const [forecastEngine, setForecastEngine] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('http://localhost:8080/api/bills')
      .then(r => r.json())
      .then(d => { if (d.status === 'success') setBills(d.data) })
      .catch(console.error)

    fetch('http://localhost:8080/api/forecast')
      .then(r => r.json())
      .then(d => {
        if (d.status === 'success') {
          setHistory((d.history || []).map((h: any) => ({
            month: h.ds?.slice(0, 7),
            total: h.y
          })))
          setForecast(d.forecast || [])
          setForecastEngine(d.engine || '')
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  // Category pie/bar data
  const catData: Record<string, number> = {}
  bills.forEach(b => { catData[b.category] = (catData[b.category] || 0) + parseAmt(b.amount) })
  const pieData = Object.entries(catData).map(([name, value]) => ({ name, value: parseFloat(value.toFixed(2)) })).sort((a, b) => b.value - a.value)

  const totalSpend = bills.reduce((s, b) => s + parseAmt(b.amount), 0)
  const anomalyCount = bills.filter(b => b.isAnomaly).length
  const avgTx = bills.length > 0 ? totalSpend / bills.length : 0
  const topCat = pieData[0]

  // Merge history + forecast for combined chart
  const combinedData = [
    ...history.map(h => ({ month: h.month, actual: h.total, predicted: null as number | null, lower: null as number | null, upper: null as number | null })),
    ...forecast.map(f => ({ month: f.ds?.slice(0, 7), actual: null as number | null, predicted: f.yhat, lower: f.yhat_lower, upper: f.yhat_upper }))
  ]

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Smart Analytics</h2>
          <p className="text-muted-foreground">AI + ML powered financial intelligence for Indian SMEs</p>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" /> Avg Transaction
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{INR(avgTx)}</div>
              <p className="text-xs text-muted-foreground">across {bills.length} receipts</p>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-accent" /> Top Category
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{topCat?.name || '—'}</div>
              <p className="text-xs text-muted-foreground">{INR(topCat?.value || 0)} total</p>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-red-500" /> ML Anomalies
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${anomalyCount > 0 ? 'text-red-500' : 'text-green-600'}`}>{anomalyCount}</div>
              <p className="text-xs text-muted-foreground">{anomalyCount === 0 ? 'All clear — normal spending' : 'Unusual transactions detected'}</p>
            </CardContent>
          </Card>
        </div>

        {/* Prophet Cash Flow Forecast */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BrainCircuit className="h-5 w-5 text-purple-500" />
              Cash Flow Forecast — Next 3 Months
            </CardTitle>
            <CardDescription>
              {forecastEngine
                ? `Powered by ${forecastEngine === 'prophet' ? 'Facebook Prophet ML' : forecastEngine === 'neuralprophet' ? 'NeuralProphet ML' : 'Linear Regression (install Prophet for better accuracy)'}`
                : 'Historical spend trend · Dashed = AI prediction'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-56 flex items-center justify-center text-muted-foreground">Loading forecast...</div>
            ) : combinedData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-muted-foreground text-sm">Upload more receipts to generate cash flow predictions.</div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={combinedData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" stroke="var(--foreground)" tick={{ fontSize: 11 }} />
                  <YAxis stroke="var(--foreground)" tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                  <Tooltip
                    formatter={(v: number, name: string) => [INR(v), name === 'actual' ? 'Actual Spend' : name === 'predicted' ? 'AI Prediction' : name]}
                    contentStyle={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.5rem' }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="actual" stroke="#3d9970" strokeWidth={2} dot={{ r: 4 }} name="Actual Spend" connectNulls={false} />
                  <Line type="monotone" dataKey="predicted" stroke="#8b5a8e" strokeWidth={2} strokeDasharray="6 3" dot={{ r: 4 }} name="AI Prediction" connectNulls={false} />
                  {forecast.length > 0 && (
                    <ReferenceLine x={combinedData.find(d => d.predicted !== null)?.month} stroke="#8b5a8e" strokeDasharray="4 4" label={{ value: 'Forecast →', fill: '#8b5a8e', fontSize: 11 }} />
                  )}
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Monthly Trend */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle>Monthly Spending Trend</CardTitle>
              <CardDescription>Actual expenses per month (₹)</CardDescription>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No data yet.</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="month" stroke="var(--foreground)" tick={{ fontSize: 10 }} />
                    <YAxis stroke="var(--foreground)" tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v: number) => [INR(v), 'Spend']} contentStyle={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.5rem' }} />
                    <Bar dataKey="total" radius={[6, 6, 0, 0]} fill="#3d9970" name="Monthly Spend" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Category Pie */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle>Spend by Category</CardTitle>
              <CardDescription>Gemini AI-classified expense distribution</CardDescription>
            </CardHeader>
            <CardContent>
              {pieData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No data yet.</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" outerRadius={85} dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                      {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => [INR(v), 'Amount']} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}
