import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: string | number
  unit: string
  icon: LucideIcon
}

export function StatCard({ label, value, unit, icon: Icon }: StatCardProps) {
  return (
    <div className="stat-card">
      <div><Icon size={17} />{label}</div>
      <p><strong>{value}</strong>{unit}</p>
    </div>
  )
}
