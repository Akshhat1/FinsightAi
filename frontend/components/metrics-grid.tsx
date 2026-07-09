"use client"

import { useEffect, useState } from 'react'
import { Card, CardContent, CardTitle, CardHeader } from '@/components/ui/card'
import { TrendingUp, AlertCircle, CheckCircle, Zap } from 'lucide-react'

interface Bill {
  id: number
  amount: string
  category: string
}

export function MetricsGrid() {
  const [totalExpenses, setTotalExpenses] = useState(0)
  const [taxDeductions, setTaxDeductions] = useState(0)
  const [billCount, setBillCount] = useState(0)

  const fetchMetrics = async () => {
    try {
      const res = await fetch('http://localhost:8080/api/bills')
      const data = await res.json()
      if (data.status === 'success') {
        const bills: Bill[] = data.data
        setBillCount(bills.length)

        let total = 0
        bills.forEach(b => {
          // parse amounts like "$123.45" or "123.45"
          const amtStr = b.amount ? b.amount.replace(/[^0-9.]/g, '') : '0'
          const amt = parseFloat(amtStr)
          if (!isNaN(amt)) {
            total += amt
          }
        })

        setTotalExpenses(total)
        // Assume 10% average deduction rate for demo purposes
        setTaxDeductions(total * 0.10)
      }
    } catch (err) {
      console.error('Failed to fetch metrics', err)
    }
  }

  useEffect(() => {
    fetchMetrics()

    const handleUpload = () => fetchMetrics()
    window.addEventListener('billUploaded', handleUpload)

    return () => window.removeEventListener('billUploaded', handleUpload)
  }, [])

  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  })

  const metrics = [
    {
      title: 'Total Expenses',
      value: formatter.format(totalExpenses),
      description: 'Based on uploaded receipts (₹)',
      icon: AlertCircle,
      color: 'text-primary',
    },
    {
      title: 'Est. Tax Deductions',
      value: formatter.format(taxDeductions),
      description: 'Potential ITC claimable',
      icon: TrendingUp,
      color: 'text-accent',
    },
    {
      title: 'Processed Bills',
      value: `${billCount} items`,
      description: 'AI-scanned by Gemini + Tesseract',
      icon: CheckCircle,
      color: 'text-primary',
    },
    {
      title: 'GST State',
      value: 'UP — 09',
      description: 'Uttar Pradesh · CGST + SGST',
      icon: Zap,
      color: 'text-accent',
    },
  ]

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = metric.icon
        return (
          <Card key={metric.title} className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {metric.title}
                  </CardTitle>
                </div>
                <Icon className={`h-5 w-5 ${metric.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{metric.value}</div>
              <p className="text-xs text-muted-foreground pt-1">{metric.description}</p>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
