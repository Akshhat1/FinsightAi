"use client"

import { useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/dashboard-layout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Settings2, Plus, Trash2 } from 'lucide-react'

interface Budget {
  id: number
  category: string
  monthlyLimit: number
}

interface BudgetStatus {
  category: string
  limit: number
  spent: number
  percentUsed: number
  isOverBudget: boolean
  isNearLimit: boolean
}

const CATEGORIES = ['Food & Dining', 'Travel', 'Supplies', 'Utilities', 'Entertainment', 'Healthcare', 'Software', 'Marketing', 'Other']

export default function SettingsPage() {
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [status, setStatus] = useState<BudgetStatus[]>([])
  const [newCategory, setNewCategory] = useState(CATEGORIES[0])
  const [newLimit, setNewLimit] = useState('')
  const [saving, setSaving] = useState(false)

  const fetchAll = () => {
    fetch('http://localhost:8080/api/budgets')
      .then(r => r.json()).then(d => { if (d.status === 'success') setBudgets(d.data) }).catch(console.error)
    fetch('http://localhost:8080/api/budgets/status')
      .then(r => r.json()).then(d => { if (d.status === 'success') setStatus(d.data) }).catch(console.error)
  }

  useEffect(() => { fetchAll() }, [])

  const handleSave = async () => {
    if (!newLimit || parseFloat(newLimit) <= 0) return
    setSaving(true)
    try {
      await fetch('http://localhost:8080/api/budgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: newCategory, monthlyLimit: parseFloat(newLimit) })
      })
      setNewLimit('')
      fetchAll()
    } catch (e) { console.error(e) }
    finally { setSaving(false) }
  }

  const handleDelete = async (id: number) => {
    try {
      await fetch(`http://localhost:8080/api/budgets/${id}`, { method: 'DELETE' })
      fetchAll()
    } catch (e) { console.error(e) }
  }

  const getBarColor = (s: BudgetStatus) => {
    if (s.isOverBudget) return 'bg-red-500'
    if (s.isNearLimit) return 'bg-yellow-400'
    return 'bg-green-500'
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
          <p className="text-muted-foreground">Manage budget limits and account preferences.</p>
        </div>

        {/* Budget Status */}
        {status.length > 0 && (
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings2 className="h-5 w-5" /> Live Budget Status
              </CardTitle>
              <CardDescription>Current month spending vs. your set limits</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {status.map(s => (
                <div key={s.category}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium">{s.category}</span>
                    <span className={s.isOverBudget ? 'text-red-500 font-semibold' : 'text-muted-foreground'}>
                      ${s.spent.toFixed(2)} / ${s.limit.toFixed(2)}
                      {s.isOverBudget && ' ⚠ Over Budget!'}
                      {s.isNearLimit && !s.isOverBudget && ' — Near Limit'}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted">
                    <div
                      className={`h-2 rounded-full transition-all ${getBarColor(s)}`}
                      style={{ width: `${Math.min(s.percentUsed, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Set Budget */}
        <Card className="border-border max-w-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-accent" /> Set Monthly Budget
            </CardTitle>
            <CardDescription>Define a spending limit for any expense category</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-3">
              <select
                className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
                value={newCategory}
                onChange={e => setNewCategory(e.target.value)}
              >
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
              <Input
                type="number"
                min="0"
                step="10"
                placeholder="Monthly limit ($)"
                value={newLimit}
                onChange={e => setNewLimit(e.target.value)}
                className="w-40"
              />
              <Button onClick={handleSave} disabled={saving || !newLimit}>
                {saving ? 'Saving...' : 'Set Budget'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Existing budgets */}
        {budgets.length > 0 && (
          <Card className="border-border max-w-xl">
            <CardHeader>
              <CardTitle>Current Budgets</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {budgets.map(b => (
                  <div key={b.id} className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/30">
                    <div>
                      <span className="font-medium text-sm">{b.category}</span>
                      <span className="text-muted-foreground text-sm ml-2">— ${b.monthlyLimit.toFixed(2)}/mo</span>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(b.id)}>
                      <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Profile */}
        <Card className="border-border max-w-xl">
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Account Email</p>
                <p className="font-medium mt-1">owner@finsight.ai</p>
              </div>
              <div>
                <p className="text-muted-foreground">Role</p>
                <p className="font-medium mt-1">SME Owner</p>
              </div>
              <div>
                <p className="text-muted-foreground">AI Engine</p>
                <p className="font-medium mt-1">Google Gemini 2.5 Flash</p>
              </div>
              <div>
                <p className="text-muted-foreground">OCR Engine</p>
                <p className="font-medium mt-1">Tesseract (Local)</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
