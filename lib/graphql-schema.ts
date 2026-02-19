export const typeDefs = `#graphql
  type MetricValue {
    timestamp: Float!
    value: Float!
  }

  type TimeSeriesMetric {
    name: String!
    labels: JSON
    values: [MetricValue!]!
  }

  type InstantMetric {
    name: String!
    labels: JSON
    value: Float!
    timestamp: Float!
  }

  type SystemMetrics {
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
    openFileDescriptors: Float!
    processCount: Float!
  }

  type PrometheusTarget {
    job: String!
    instance: String!
    health: String!
    lastScrape: String
    scrapeUrl: String!
  }

  type DashboardStats {
    prometheusTargetsUp: Int!
    prometheusTargetsDown: Int!
    totalScrapeTargets: Int!
    prometheusVersion: String
    grafanaVersion: String
  }

  scalar JSON

  type Query {
    systemMetrics: SystemMetrics!
    cpuHistory(minutes: Int): [MetricValue!]!
    memoryHistory(minutes: Int): [MetricValue!]!
    networkHistory(minutes: Int): [TimeSeriesMetric!]!
    diskHistory(minutes: Int): [MetricValue!]!
    prometheusTargets: [PrometheusTarget!]!
    dashboardStats: DashboardStats!
    customQuery(query: String!, start: Float, end: Float, step: String): [TimeSeriesMetric!]!
  }
`
