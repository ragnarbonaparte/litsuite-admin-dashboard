import { NextRequest, NextResponse } from 'next/server'
import { queryInstant, queryRange, getTargets, scalar } from '@/lib/prometheus'
import { verifyToken, COOKIE_NAME } from '@/lib/auth'

export async function GET(req: NextRequest) {
  // Auth check
  const token = req.cookies.get(COOKIE_NAME)?.value
  if (!token || !verifyToken(token)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type') || 'summary'

  try {
    if (type === 'summary') {
      const [cpu, memTotal, memAvail, diskTotal, diskAvail, netRx, netTx, load1, load5, load15] = await Promise.all([
        queryInstant('100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)'),
        queryInstant('node_memory_MemTotal_bytes'),
        queryInstant('node_memory_MemAvailable_bytes'),
        queryInstant('node_filesystem_size_bytes{mountpoint="/"}'),
        queryInstant('node_filesystem_avail_bytes{mountpoint="/"}'),
        queryInstant('rate(node_network_receive_bytes_total{device="eth0"}[5m])'),
        queryInstant('rate(node_network_transmit_bytes_total{device="eth0"}[5m])'),
        queryInstant('node_load1'),
        queryInstant('node_load5'),
        queryInstant('node_load15'),
      ])

      const memTotalBytes = scalar(memTotal)
      const memAvailBytes = scalar(memAvail)
      const diskTotalBytes = scalar(diskTotal)
      const diskAvailBytes = scalar(diskAvail)

      return NextResponse.json({
        cpu: scalar(cpu),
        memory: {
          total: memTotalBytes,
          used: memTotalBytes - memAvailBytes,
          percent: memTotalBytes > 0 ? ((memTotalBytes - memAvailBytes) / memTotalBytes) * 100 : 0,
        },
        disk: {
          total: diskTotalBytes,
          used: diskTotalBytes - diskAvailBytes,
          percent: diskTotalBytes > 0 ? ((diskTotalBytes - diskAvailBytes) / diskTotalBytes) * 100 : 0,
        },
        network: {
          receive: scalar(netRx),
          transmit: scalar(netTx),
        },
        load: {
          avg1: scalar(load1),
          avg5: scalar(load5),
          avg15: scalar(load15),
        },
        timestamp: Date.now(),
      })
    }

    if (type === 'history') {
      const metric = searchParams.get('metric') || 'cpu'
      const minutes = parseInt(searchParams.get('minutes') || '60')
      const end = Math.floor(Date.now() / 1000)
      const start = end - minutes * 60
      const step = Math.max(60, Math.floor((minutes * 60) / 100))

      const queries: Record<string, string> = {
        cpu: '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)',
        memory: '(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100',
        disk: '(1 - node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) * 100',
      }

      const query = queries[metric] || queries.cpu
      const results = await queryRange(query, start, end, `${step}s`)
      
      if (!results.length) return NextResponse.json([])
      
      const data = results[0].values.map(([ts, val]) => ({
        timestamp: ts * 1000,
        value: parseFloat(val) || 0,
      }))
      
      return NextResponse.json(data)
    }

    if (type === 'targets') {
      const targets = await getTargets()
      return NextResponse.json(targets.map((t: any) => ({
        job: t.labels?.job || 'unknown',
        instance: t.labels?.instance || 'unknown',
        health: t.health,
        lastScrape: t.lastScrape,
        scrapeUrl: t.scrapeUrl,
      })))
    }

    return NextResponse.json({ error: 'Unknown type' }, { status: 400 })
  } catch (error) {
    console.error('Metrics error:', error)
    return NextResponse.json({ error: 'Failed to fetch metrics' }, { status: 500 })
  }
}
