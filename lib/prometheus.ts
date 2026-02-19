const PROMETHEUS_URL = process.env.PROMETHEUS_URL || 'http://46.62.133.237:9090'
const PROMETHEUS_USER = process.env.PROMETHEUS_USER || 'alex'
const PROMETHEUS_PASS = process.env.PROMETHEUS_PASS || 'Alexander'

function getAuthHeader(): string {
  const creds = Buffer.from(`${PROMETHEUS_USER}:${PROMETHEUS_PASS}`).toString('base64')
  return `Basic ${creds}`
}

export interface PrometheusResult {
  metric: Record<string, string>
  value: [number, string]
}

export interface PrometheusRangeResult {
  metric: Record<string, string>
  values: [number, string][]
}

async function queryPrometheus(path: string): Promise<any> {
  const url = `${PROMETHEUS_URL}${path}`
  const response = await fetch(url, {
    headers: {
      'Authorization': getAuthHeader(),
    },
    next: { revalidate: 15 },
  })
  
  if (!response.ok) {
    // Try without auth (direct access)
    const directUrl = path.startsWith('http') ? path : `${PROMETHEUS_URL}${path}`
    const directResponse = await fetch(directUrl, { next: { revalidate: 15 } })
    if (!directResponse.ok) {
      throw new Error(`Prometheus error: ${response.status}`)
    }
    return directResponse.json()
  }
  
  return response.json()
}

export async function queryInstant(query: string): Promise<PrometheusResult[]> {
  const encoded = encodeURIComponent(query)
  const data = await queryPrometheus(`/api/v1/query?query=${encoded}`)
  return data.data?.result || []
}

export async function queryRange(
  query: string,
  start: number,
  end: number,
  step: string = '60s'
): Promise<PrometheusRangeResult[]> {
  const encoded = encodeURIComponent(query)
  const data = await queryPrometheus(
    `/api/v1/query_range?query=${encoded}&start=${start}&end=${end}&step=${step}`
  )
  return data.data?.result || []
}

export async function getTargets(): Promise<any[]> {
  const data = await queryPrometheus('/api/v1/targets')
  return data.data?.activeTargets || []
}

// Helper to extract scalar value
export function scalar(result: PrometheusResult[]): number {
  if (!result.length) return 0
  return parseFloat(result[0].value[1]) || 0
}
