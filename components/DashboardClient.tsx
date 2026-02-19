'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts'

interface User {
  email: string
  role: string
}

interface SystemMetrics {
  cpu: number
  memory: { total: number; used: number; percent: number }
  disk: { total: number; used: number; percent: number }
  network: { receive: number; transmit: number }
  load: { avg1: number; avg5: number; avg15: number }
  timestamp: number
}

interface HistoryPoint {
  timestamp: number
  value: number
}

interface Target {
  job: string
  instance: string
  health: string
  lastScrape: string
  scrapeUrl: string
}

function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(decimals)) + ' ' + sizes[i]
}

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function MetricCard({ title, value, unit, icon, color, subtitle }: {
  title: string; value: string | number; unit?: string; icon: React.ReactNode
  color: string; subtitle?: string
}) {
  return (
    <div className="metric-card">
      <div className="flex items-start justify-between mb-4">
        <div className={`p-3 rounded-xl ${color}`}>{icon}</div>
      </div>
      <div className="space-y-1">
        <p className="text-slate-400 text-sm font-medium">{title}</p>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold text-white">{value}</span>
          {unit && <span className="text-slate-400 text-sm">{unit}</span>}
        </div>
        {subtitle && <p className="text-slate-500 text-xs">{subtitle}</p>}
      </div>
    </div>
  )
}

function GaugeBar({ value, max = 100, color }: { value: number; max?: number; color: string }) {
  const pct = Math.min(100, (value / max) * 100)
  return (
    <div className="w-full bg-white/10 rounded-full h-2 mt-2">
      <div
        className={`h-2 rounded-full transition-all duration-500 ${color}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

export function DashboardClient({ user }: { user: User }) {
  const router = useRouter()
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null)
  const [cpuHistory, setCpuHistory] = useState<HistoryPoint[]>([])
  const [memHistory, setMemHistory] = useState<HistoryPoint[]>([])
  const [targets, setTargets] = useState<Target[]>([])
  const [activeTab, setActiveTab] = useState<'overview' | 'metrics' | 'targets' | 'graphql'>('overview')
  const [loading, setLoading] = useState(true)
  const [graphqlQuery, setGraphqlQuery] = useState(`{
  systemMetrics {
    cpuUsage
    memoryUsage
    memoryTotal
    memoryUsed
    diskUsage
    loadAvg1
    loadAvg5
  }
}`)
  const [graphqlResult, setGraphqlResult] = useState('')
  const [graphqlLoading, setGraphqlLoading] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const fetchMetrics = useCallback(async () => {
    try {
      const [summaryRes, cpuRes, memRes, targetsRes] = await Promise.all([
        fetch('/api/metrics?type=summary'),
        fetch('/api/metrics?type=history&metric=cpu&minutes=60'),
        fetch('/api/metrics?type=history&metric=memory&minutes=60'),
        fetch('/api/metrics?type=targets'),
      ])

      if (!summaryRes.ok) {
        if (summaryRes.status === 401) {
          router.push('/login')
          return
        }
      }

      const [summary, cpu, mem, tgts] = await Promise.all([
        summaryRes.json(),
        cpuRes.json(),
        memRes.json(),
        targetsRes.json(),
      ])

      setMetrics(summary)
      setCpuHistory(cpu)
      setMemHistory(mem)
      setTargets(tgts)
      setLastUpdated(new Date())
    } catch (err) {
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    fetchMetrics()
    const interval = setInterval(fetchMetrics, 30000)
    return () => clearInterval(interval)
  }, [fetchMetrics])

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  const runGraphQL = async () => {
    setGraphqlLoading(true)
    try {
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: graphqlQuery }),
      })
      const data = await res.json()
      setGraphqlResult(JSON.stringify(data, null, 2))
    } catch (err) {
      setGraphqlResult(`Error: ${err}`)
    } finally {
      setGraphqlLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-dark-900 to-dark-950">
      {/* Header */}
      <header className="border-b border-white/10 glass sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-brand-600 rounded-lg">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-white font-bold text-lg leading-none">LitSuite Admin</h1>
              <p className="text-slate-400 text-xs">Infrastructure Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {lastUpdated && (
              <span className="text-slate-500 text-xs hidden sm:block">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
            <div className="flex items-center gap-2 text-slate-300 text-sm">
              <div className="w-7 h-7 rounded-full bg-brand-600 flex items-center justify-center text-white text-xs font-bold">
                {user.email[0].toUpperCase()}
              </div>
              <span className="hidden sm:block">{user.email}</span>
            </div>
            <button
              onClick={handleLogout}
              className="text-slate-400 hover:text-white text-sm transition px-3 py-1.5 rounded-lg hover:bg-white/10"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="border-b border-white/5">
        <div className="max-w-7xl mx-auto px-6">
          <nav className="flex gap-1 py-2">
            {(['overview', 'metrics', 'targets', 'graphql'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition ${
                  activeTab === tab
                    ? 'bg-brand-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab === 'graphql' ? 'GraphQL' : tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <svg className="animate-spin w-10 h-10 text-brand-500 mx-auto mb-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <p className="text-slate-400">Loading metrics...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="space-y-8">
                {/* Stat Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <MetricCard
                    title="CPU Usage"
                    value={metrics?.cpu.toFixed(1) ?? '—'}
                    unit="%"
                    color="bg-blue-500/20 text-blue-400"
                    subtitle={`Load: ${metrics?.load.avg1.toFixed(2)} / ${metrics?.load.avg5.toFixed(2)} / ${metrics?.load.avg15.toFixed(2)}`}
                    icon={
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
                      </svg>
                    }
                  />
                  <MetricCard
                    title="Memory Usage"
                    value={metrics?.memory.percent.toFixed(1) ?? '—'}
                    unit="%"
                    color="bg-emerald-500/20 text-emerald-400"
                    subtitle={metrics ? `${formatBytes(metrics.memory.used)} / ${formatBytes(metrics.memory.total)}` : ''}
                    icon={
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                      </svg>
                    }
                  />
                  <MetricCard
                    title="Disk Usage"
                    value={metrics?.disk.percent.toFixed(1) ?? '—'}
                    unit="%"
                    color="bg-amber-500/20 text-amber-400"
                    subtitle={metrics ? `${formatBytes(metrics.disk.used)} / ${formatBytes(metrics.disk.total)}` : ''}
                    icon={
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582 4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                      </svg>
                    }
                  />
                  <MetricCard
                    title="Network In"
                    value={metrics ? formatBytes(metrics.network.receive) : '—'}
                    unit="/s"
                    color="bg-violet-500/20 text-violet-400"
                    subtitle={metrics ? `Out: ${formatBytes(metrics.network.transmit)}/s` : ''}
                    icon={
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
                      </svg>
                    }
                  />
                </div>

                {/* Progress bars */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { label: 'CPU', value: metrics?.cpu ?? 0, color: 'bg-blue-500' },
                    { label: 'Memory', value: metrics?.memory.percent ?? 0, color: 'bg-emerald-500' },
                    { label: 'Disk', value: metrics?.disk.percent ?? 0, color: 'bg-amber-500' },
                  ].map((item) => (
                    <div key={item.label} className="glass rounded-xl p-5">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-slate-300 font-medium">{item.label}</span>
                        <span className="text-white font-bold">{item.value.toFixed(1)}%</span>
                      </div>
                      <GaugeBar value={item.value} color={item.color} />
                    </div>
                  ))}
                </div>

                {/* CPU Chart */}
                <div className="chart-container">
                  <h3 className="text-white font-semibold mb-6 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500 inline-block"></span>
                    CPU Usage — Last 60 Minutes
                  </h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <AreaChart data={cpuHistory.map(p => ({ ...p, time: formatTime(p.timestamp * 1000) }))}>
                      <defs>
                        <linearGradient id="cpuGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="time" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} unit="%" />
                      <Tooltip
                        contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                        labelStyle={{ color: '#cbd5e1' }}
                        itemStyle={{ color: '#60a5fa' }}
                        formatter={(v: number) => [`${v.toFixed(2)}%`, 'CPU']}
                      />
                      <Area type="monotone" dataKey="value" stroke="#3b82f6" fill="url(#cpuGradient)" strokeWidth={2} dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {/* Memory Chart */}
                <div className="chart-container">
                  <h3 className="text-white font-semibold mb-6 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                    Memory Usage — Last 60 Minutes
                  </h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <AreaChart data={memHistory.map(p => ({ ...p, time: formatTime(p.timestamp * 1000) }))}>
                      <defs>
                        <linearGradient id="memGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="time" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} unit="%" />
                      <Tooltip
                        contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                        labelStyle={{ color: '#cbd5e1' }}
                        itemStyle={{ color: '#34d399' }}
                        formatter={(v: number) => [`${v.toFixed(2)}%`, 'Memory']}
                      />
                      <Area type="monotone" dataKey="value" stroke="#10b981" fill="url(#memGradient)" strokeWidth={2} dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Metrics Tab */}
            {activeTab === 'metrics' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* System Info */}
                  <div className="glass rounded-xl p-6">
                    <h3 className="text-white font-semibold mb-4">System Information</h3>
                    <div className="space-y-3">
                      {[
                        ['CPU Usage', `${metrics?.cpu.toFixed(2)}%`],
                        ['Load Avg (1m)', metrics?.load.avg1.toFixed(2)],
                        ['Load Avg (5m)', metrics?.load.avg5.toFixed(2)],
                        ['Load Avg (15m)', metrics?.load.avg15.toFixed(2)],
                        ['Memory Total', metrics ? formatBytes(metrics.memory.total) : '—'],
                        ['Memory Used', metrics ? formatBytes(metrics.memory.used) : '—'],
                        ['Memory Free', metrics ? formatBytes(metrics.memory.total - metrics.memory.used) : '—'],
                        ['Memory %', `${metrics?.memory.percent.toFixed(2)}%`],
                      ].map(([label, value]) => (
                        <div key={label} className="flex justify-between items-center py-2 border-b border-white/5">
                          <span className="text-slate-400 text-sm">{label}</span>
                          <span className="text-white text-sm font-mono">{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Storage & Network */}
                  <div className="glass rounded-xl p-6">
                    <h3 className="text-white font-semibold mb-4">Storage & Network</h3>
                    <div className="space-y-3">
                      {[
                        ['Disk Total', metrics ? formatBytes(metrics.disk.total) : '—'],
                        ['Disk Used', metrics ? formatBytes(metrics.disk.used) : '—'],
                        ['Disk Free', metrics ? formatBytes(metrics.disk.total - metrics.disk.used) : '—'],
                        ['Disk %', `${metrics?.disk.percent.toFixed(2)}%`],
                        ['Net Receive', metrics ? `${formatBytes(metrics.network.receive)}/s` : '—'],
                        ['Net Transmit', metrics ? `${formatBytes(metrics.network.transmit)}/s` : '—'],
                        ['Prometheus', '9090 ✓'],
                        ['Grafana', '9300 ✓'],
                      ].map(([label, value]) => (
                        <div key={label} className="flex justify-between items-center py-2 border-b border-white/5">
                          <span className="text-slate-400 text-sm">{label}</span>
                          <span className="text-white text-sm font-mono">{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Grafana Embed */}
                <div className="glass rounded-xl p-6">
                  <h3 className="text-white font-semibold mb-2">Grafana Dashboard</h3>
                  <p className="text-slate-400 text-sm mb-4">
                    Full Grafana interface at{' '}
                    <a href="http://grafana.litsuite.app" target="_blank" rel="noopener noreferrer" 
                       className="text-brand-400 hover:text-brand-300">
                      grafana.litsuite.app
                    </a>{' '}
                    (admin / admin)
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <a
                      href="http://grafana.litsuite.app"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-lg text-sm font-medium transition"
                    >
                      Open Grafana
                    </a>
                    <a
                      href="http://46.62.133.237:9090"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm font-medium transition"
                    >
                      Open Prometheus
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Targets Tab */}
            {activeTab === 'targets' && (
              <div className="space-y-6">
                <div className="glass rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                    <h3 className="text-white font-semibold">Prometheus Scrape Targets</h3>
                    <div className="flex gap-3 text-sm">
                      <span className="text-emerald-400">{targets.filter(t => t.health === 'up').length} up</span>
                      <span className="text-red-400">{targets.filter(t => t.health !== 'up').length} down</span>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-white/5">
                          <th className="text-left px-6 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Job</th>
                          <th className="text-left px-6 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Instance</th>
                          <th className="text-left px-6 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Status</th>
                          <th className="text-left px-6 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Scrape URL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {targets.map((target, i) => (
                          <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition">
                            <td className="px-6 py-4 text-white text-sm font-medium">{target.job}</td>
                            <td className="px-6 py-4 text-slate-300 text-sm font-mono">{target.instance}</td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                                target.health === 'up'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'bg-red-500/20 text-red-400'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${target.health === 'up' ? 'bg-emerald-400' : 'bg-red-400'}`}></span>
                                {target.health}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-slate-400 text-xs font-mono truncate max-w-xs">{target.scrapeUrl}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* GraphQL Tab */}
            {activeTab === 'graphql' && (
              <div className="space-y-6">
                <div className="glass rounded-xl p-6">
                  <h3 className="text-white font-semibold mb-2">GraphQL Explorer</h3>
                  <p className="text-slate-400 text-sm mb-6">
                    Query the metrics API using GraphQL. Available at <code className="text-brand-400 bg-brand-400/10 px-1 rounded">/api/graphql</code>
                  </p>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">Query</label>
                      <textarea
                        value={graphqlQuery}
                        onChange={(e) => setGraphqlQuery(e.target.value)}
                        rows={14}
                        className="w-full px-4 py-3 bg-dark-950/50 border border-white/10 rounded-xl text-slate-200 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                      />
                      <div className="flex gap-3 mt-3">
                        <button
                          onClick={runGraphQL}
                          disabled={graphqlLoading}
                          className="px-4 py-2 bg-brand-600 hover:bg-brand-500 disabled:bg-brand-800 text-white rounded-lg text-sm font-medium transition flex items-center gap-2"
                        >
                          {graphqlLoading ? (
                            <><svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg> Running...</>
                          ) : (
                            <>▶ Run Query</>
                          )}
                        </button>
                        <button
                          onClick={() => setGraphqlQuery(`{
  cpuHistory(minutes: 30) {
    timestamp
    value
  }
}`)}
                          className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm transition"
                        >
                          CPU History
                        </button>
                        <button
                          onClick={() => setGraphqlQuery(`{
  prometheusTargets {
    job
    instance
    health
  }
}`)}
                          className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm transition"
                        >
                          Targets
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">Result</label>
                      <pre className="w-full h-64 lg:h-auto px-4 py-3 bg-dark-950/50 border border-white/10 rounded-xl text-emerald-300 font-mono text-xs overflow-auto">
                        {graphqlResult || 'Run a query to see results...'}
                      </pre>
                    </div>
                  </div>
                </div>

                {/* Schema Reference */}
                <div className="glass rounded-xl p-6">
                  <h3 className="text-white font-semibold mb-4">Schema Reference</h3>
                  <pre className="text-slate-300 font-mono text-xs overflow-auto leading-relaxed">
{`type SystemMetrics {
  cpuUsage: Float!
  memoryUsage: Float!
  memoryTotal: Float!
  memoryUsed: Float!
  diskUsage: Float!
  diskTotal: Float!
  diskUsed: Float!
  networkReceive: Float!
  networkTransmit: Float!
  uptime: Float!
  loadAvg1: Float!
  loadAvg5: Float!
  loadAvg15: Float!
}

type Query {
  systemMetrics: SystemMetrics!
  cpuHistory(minutes: Int): [MetricValue!]!
  memoryHistory(minutes: Int): [MetricValue!]!
  networkHistory(minutes: Int): [TimeSeriesMetric!]!
  prometheusTargets: [PrometheusTarget!]!
  dashboardStats: DashboardStats!
  customQuery(query: String!, start: Float, end: Float, step: String): [TimeSeriesMetric!]!
}`}
                  </pre>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
