"use client"

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

interface Bill {
  id: number
  amount: string
  category: string
}

export function SpendChart() {
  const [spendData, setSpendData] = useState<{ category: string, value: number }[]>([])

  const fetchChartData = async () => {
    try {
      const res = await fetch('http://localhost:8080/api/bills')
      const data = await res.json()
      if (data.status === 'success') {
        const bills: Bill[] = data.data
        
        // Group by category
        const categoryMap: Record<string, number> = {}
        bills.forEach(b => {
          const amtStr = b.amount ? b.amount.replace(/[^0-9.]/g, '') : '0'
          const amt = parseFloat(amtStr)
          if (!isNaN(amt)) {
            const cat = b.category || 'Other'
            categoryMap[cat] = (categoryMap[cat] || 0) + amt
          }
        })

        // Convert to array for Recharts
        const chartData = Object.keys(categoryMap).map(key => ({
          category: key,
          value: categoryMap[key]
        }))

        // If no data, provide an empty state so the chart doesn't look broken
        if (chartData.length === 0) {
          setSpendData([{ category: 'No Data', value: 0 }])
        } else {
          setSpendData(chartData)
        }
      }
    } catch (err) {
      console.error('Failed to fetch chart data', err)
    }
  }

  useEffect(() => {
    fetchChartData()

    const handleUpload = () => fetchChartData()
    window.addEventListener('billUploaded', handleUpload)

    return () => window.removeEventListener('billUploaded', handleUpload)
  }, [])

  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle>Spend by Category</CardTitle>
        <CardDescription>Expense breakdown from uploaded receipts</CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={spendData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="category" stroke="var(--foreground)" />
            <YAxis stroke="var(--foreground)" tickFormatter={(value) => `$${value}`} />
            <Tooltip
              formatter={(value: number) => [`$${value.toFixed(2)}`, 'Amount']}
              contentStyle={{
                backgroundColor: 'var(--card)',
                border: '1px solid var(--border)',
                borderRadius: '0.5rem',
              }}
              labelStyle={{ color: 'var(--foreground)' }}
            />
            <Bar dataKey="value" fill="#3d9970" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
