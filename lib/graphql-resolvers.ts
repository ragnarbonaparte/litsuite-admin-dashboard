import { queryInstant, queryRange, getTargets, scalar } from './prometheus'

export const resolvers = {
  Query: {
    systemMetrics: async () => {
      const now = Math.floor(Date.now() / 1000)
      
      const [
        cpuResults,
        memTotal,
        memAvail,
        diskTotal,
        diskAvail,
        netReceive,
        netTransmit,
        uptime,
        load1,
        load5,
        load15,
        openFds,
        processes,
      ] = await Promise.all([
        queryInstant('100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)'),
        queryInstant('node_memory_MemTotal_bytes'),
        queryInstant('node_memory_MemAvailable_bytes'),
        queryInstant('node_filesystem_size_bytes{mountpoint="/"}'),
        queryInstant('node_filesystem_avail_bytes{mountpoint="/"}'),
        queryInstant('rate(node_network_receive_bytes_total{device="eth0"}[5m])'),
        queryInstant('rate(node_network_transmit_bytes_total{device="eth0"}[5m])'),
        queryInstant('node_time_seconds - node_boot_time_seconds'),
        queryInstant('node_load1'),
        queryInstant('node_load5'),
        queryInstant('node_load15'),
        queryInstant('node_filefd_allocated'),
        queryInstant('node_procs_running'),
      ])

      const memTotalBytes = scalar(memTotal)
      const memAvailBytes = scalar(memAvail)
      const memUsedBytes = memTotalBytes - memAvailBytes
      const diskTotalBytes = scalar(diskTotal)
      const diskAvailBytes = scalar(diskAvail)
      const diskUsedBytes = diskTotalBytes - diskAvailBytes

      return {
        cpuUsage: scalar(cpuResults),
        memoryTotal: memTotalBytes,
        memoryUsed: memUsedBytes,
        memoryUsage: memTotalBytes > 0 ? (memUsedBytes / memTotalBytes) * 100 : 0,
        diskTotal: diskTotalBytes,
        diskUsed: diskUsedBytes,
        diskUsage: diskTotalBytes > 0 ? (diskUsedBytes / diskTotalBytes) * 100 : 0,
        networkReceive: scalar(netReceive),
        networkTransmit: scalar(netTransmit),
        uptime: scalar(uptime),
        loadAvg1: scalar(load1),
        loadAvg5: scalar(load5),
        loadAvg15: scalar(load15),
        openFileDescriptors: scalar(openFds),
        processCount: scalar(processes),
      }
    },

    cpuHistory: async (_: any, { minutes = 60 }: { minutes?: number }) => {
      const end = Math.floor(Date.now() / 1000)
      const start = end - minutes * 60
      const step = Math.max(60, Math.floor((minutes * 60) / 100))
      
      const results = await queryRange(
        '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)',
        start, end, `${step}s`
      )
      
      if (!results.length) return []
      return results[0].values.map(([ts, val]) => ({
        timestamp: ts,
        value: parseFloat(val) || 0,
      }))
    },

    memoryHistory: async (_: any, { minutes = 60 }: { minutes?: number }) => {
      const end = Math.floor(Date.now() / 1000)
      const start = end - minutes * 60
      const step = Math.max(60, Math.floor((minutes * 60) / 100))
      
      const results = await queryRange(
        '(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100',
        start, end, `${step}s`
      )
      
      if (!results.length) return []
      return results[0].values.map(([ts, val]) => ({
        timestamp: ts,
        value: parseFloat(val) || 0,
      }))
    },

    diskHistory: async (_: any, { minutes = 60 }: { minutes?: number }) => {
      const end = Math.floor(Date.now() / 1000)
      const start = end - minutes * 60
      const step = Math.max(60, Math.floor((minutes * 60) / 100))
      
      const results = await queryRange(
        '(1 - node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) * 100',
        start, end, `${step}s`
      )
      
      if (!results.length) return []
      return results[0].values.map(([ts, val]) => ({
        timestamp: ts,
        value: parseFloat(val) || 0,
      }))
    },

    networkHistory: async (_: any, { minutes = 60 }: { minutes?: number }) => {
      const end = Math.floor(Date.now() / 1000)
      const start = end - minutes * 60
      const step = Math.max(60, Math.floor((minutes * 60) / 100))
      
      const [rxResults, txResults] = await Promise.all([
        queryRange('rate(node_network_receive_bytes_total{device="eth0"}[5m])', start, end, `${step}s`),
        queryRange('rate(node_network_transmit_bytes_total{device="eth0"}[5m])', start, end, `${step}s`),
      ])

      const series = []
      if (rxResults.length) {
        series.push({
          name: 'receive',
          labels: { device: 'eth0', direction: 'rx' },
          values: rxResults[0].values.map(([ts, val]) => ({
            timestamp: ts,
            value: parseFloat(val) || 0,
          })),
        })
      }
      if (txResults.length) {
        series.push({
          name: 'transmit',
          labels: { device: 'eth0', direction: 'tx' },
          values: txResults[0].values.map(([ts, val]) => ({
            timestamp: ts,
            value: parseFloat(val) || 0,
          })),
        })
      }
      return series
    },

    prometheusTargets: async () => {
      const targets = await getTargets()
      return targets.map((t: any) => ({
        job: t.labels?.job || 'unknown',
        instance: t.labels?.instance || t.scrapePool || 'unknown',
        health: t.health || 'unknown',
        lastScrape: t.lastScrape,
        scrapeUrl: t.scrapeUrl || '',
      }))
    },

    dashboardStats: async () => {
      const targets = await getTargets()
      const up = targets.filter((t: any) => t.health === 'up').length
      const down = targets.filter((t: any) => t.health !== 'up').length
      
      return {
        prometheusTargetsUp: up,
        prometheusTargetsDown: down,
        totalScrapeTargets: targets.length,
        prometheusVersion: '2.50.1',
        grafanaVersion: '12.3.3',
      }
    },

    customQuery: async (
      _: any,
      { query, start, end, step = '60s' }: { query: string; start?: number; end?: number; step?: string }
    ) => {
      const now = Math.floor(Date.now() / 1000)
      const endTs = end || now
      const startTs = start || endTs - 3600
      
      const results = await queryRange(query, startTs, endTs, step)
      return results.map((r) => ({
        name: query,
        labels: r.metric,
        values: r.values.map(([ts, val]) => ({
          timestamp: ts,
          value: parseFloat(val) || 0,
        })),
      }))
    },
  },
}
