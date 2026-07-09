"use client"

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface Bill {
  id: number
  filename: string
  extractedText: string
  category: string
  amount: string
  uploadDate: string
}

export function TransactionsTable() {
  const [transactions, setTransactions] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)

  const fetchBills = async () => {
    try {
      const res = await fetch('http://localhost:8080/api/bills')
      const data = await res.json()
      if (data.status === 'success') {
        setTransactions(data.data)
      }
    } catch (err) {
      console.error('Failed to fetch bills', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBills()

    const handleUpload = () => {
      fetchBills()
    }
    window.addEventListener('billUploaded', handleUpload)

    return () => {
      window.removeEventListener('billUploaded', handleUpload)
    }
  }, [])

  return (
    <Card className="border-border">
      <CardHeader>
        <CardTitle>Recent Transactions</CardTitle>
        <CardDescription>Your latest expenses and categorizations</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-foreground">Date</TableHead>
                <TableHead className="text-foreground">Extracted Info</TableHead>
                <TableHead className="text-foreground">Category</TableHead>
                <TableHead className="text-foreground">Amount</TableHead>
                <TableHead className="text-foreground">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-4">Loading transactions...</TableCell>
                </TableRow>
              ) : transactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-4">No transactions found. Upload a receipt!</TableCell>
                </TableRow>
              ) : (
                transactions.map((t) => {
                  const dateString = new Date(t.uploadDate).toLocaleDateString()
                  let catColor = "bg-blue-100 text-blue-800"
                  if (t.category === 'Travel') catColor = "bg-emerald-100 text-emerald-800"
                  if (t.category === 'Food & Dining') catColor = "bg-orange-100 text-orange-800"
                  if (t.category === 'Supplies') catColor = "bg-pink-100 text-pink-800"
                  if (t.category === 'Utilities') catColor = "bg-purple-100 text-purple-800"

                  return (
                    <TableRow key={t.id} className="border-border hover:bg-muted/30">
                      <TableCell className="text-sm text-foreground">{dateString}</TableCell>
                      <TableCell className="text-sm font-medium text-foreground">
                        {t.extractedText.length > 50 ? t.extractedText.substring(0, 50) + "..." : t.extractedText}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`${catColor} border-0`}>
                          {t.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm font-semibold text-foreground">{t.amount || "$0.00"}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`bg-green-100 text-green-800 border-0 text-xs`}>
                          Processed
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
