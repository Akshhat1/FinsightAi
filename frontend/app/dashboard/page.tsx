import { DashboardLayout } from '@/components/dashboard-layout'
import { MetricsGrid } from '@/components/metrics-grid'
import { UploadZone } from '@/components/upload-zone'
import { PredictiveAlerts } from '@/components/predictive-alerts'
import { SpendChart } from '@/components/spend-chart'
import { TransactionsTable } from '@/components/transactions-table'

export const metadata = {
  title: 'FinsightAI - Dashboard',
  description: 'AI-driven bookkeeping and tax optimization dashboard',
}

export default function Dashboard() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Upload Zone */}
        <UploadZone />

        {/* Metrics Grid */}
        <MetricsGrid />

        {/* Alerts and Analytics */}
        <div className="grid gap-6 md:grid-cols-3">
          <div className="md:col-span-1">
            <PredictiveAlerts />
          </div>
          <div className="md:col-span-2">
            <SpendChart />
          </div>
        </div>

        {/* Recent Transactions */}
        <TransactionsTable />
      </div>
    </DashboardLayout>
  )
}
