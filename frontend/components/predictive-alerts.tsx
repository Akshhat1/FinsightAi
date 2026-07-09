"use client"

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertTriangle, CheckCircle, TrendingUp } from 'lucide-react'

interface Bill {
  id: number
  vendor: string
  category: string
  amount: string
  anomalyReason: string
  uploadDate: string
}

interface BudgetStatus {
  category: string
  limit: number
  spent: number
  percentUsed: number
  isOverBudget: boolean
  isNearLimit: boolean
}

export function PredictiveAlerts() {
  const [anomalies, setAnomalies] = useState<Bill[]>([])
  const [budgetAlerts, setBudgetAlerts] = useState<BudgetStatus[]>([])

  useEffect(() => {
    fetch('http://localhost:8080/api/bills/anomalies')
      .then(r => r.json())
      .then(d => { if (d.status === 'success') setAnomalies(d.data) })
      .catch(console.error)

    fetch('http://localhost:8080/api/budgets/status')
      .then(r => r.json())
      .then(d => {
        if (d.status === 'success') {
          setBudgetAlerts(d.data.filter((b: BudgetStatus) => b.isNearLimit || b.isOverBudget))
        }
      })
      .catch(console.error)

    const handleUpload = () => {
      fetch('http://localhost:8080/api/bills/anomalies')
        .then(r => r.json())
        .then(d => { if (d.status === 'success') setAnomalies(d.data) })
        .catch(console.error)
    }
    window.addEventListener('billUploaded', handleUpload)
    return () => window.removeEventListener('billUploaded', handleUpload)
  }, [])

  const totalAlerts = anomalies.length + budgetAlerts.length

  return (
    <Card className="border-border h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          AI Watchdog
        </CardTitle>
        <CardDescription>
          {totalAlerts === 0 ? 'All spending looks normal' : `${totalAlerts} alert${totalAlerts > 1 ? 's' : ''} detected`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {totalAlerts === 0 ? (
          <div className="flex items-center gap-2 text-sm text-green-600">
            <CheckCircle className="h-4 w-4" />
            No anomalies or budget issues detected. Great job!
          </div>
        ) : (
          <>
            {anomalies.slice(0, 3).map(a => (
              <div key={a.id} className="flex items-start gap-2 p-2 rounded-lg bg-red-50 border border-red-100">
                <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-red-700">{a.vendor || a.category} — Unusual Spend</p>
                  <p className="text-xs text-red-600">{a.anomalyReason}</p>
                </div>
              </div>
            ))}
            {budgetAlerts.map(b => (
              <div key={b.category} className={`flex items-start gap-2 p-2 rounded-lg ${b.isOverBudget ? 'bg-red-50 border border-red-100' : 'bg-yellow-50 border border-yellow-100'}`}>
                <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${b.isOverBudget ? 'text-red-500' : 'text-yellow-500'}`} />
                <div>
                  <p className={`text-xs font-semibold ${b.isOverBudget ? 'text-red-700' : 'text-yellow-700'}`}>
                    {b.category} — {b.isOverBudget ? 'Over Budget!' : 'Near Limit'}
                  </p>
                  <p className={`text-xs ${b.isOverBudget ? 'text-red-600' : 'text-yellow-600'}`}>
                    ${b.spent.toFixed(2)} spent of ${b.limit.toFixed(2)} budget ({b.percentUsed}%)
                  </p>
                </div>
              </div>
            ))}
          </>
        )}
      </CardContent>
    </Card>
  )
}
