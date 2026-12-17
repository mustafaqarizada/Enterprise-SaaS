/** Contracts shared by the API and the web app. Keep this package free of runtime dependencies. */

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
}
