import { dataStore } from '../store/dataStore';
import { env } from '../config/env';

let timer: NodeJS.Timeout | null = null;

export function startForecastScheduler(): void {
  if (timer || env.NODE_ENV === 'test') return;
  timer = setInterval(() => {
    const start = Date.now();
    dataStore.recomputeIntelligenceSnapshots();
    const elapsed = Date.now() - start;
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'forecast_snapshot_recomputed',
        facilities: dataStore.facilities.length,
        predictions: dataStore.predictions.length,
        elapsedMs: elapsed,
        timestamp: new Date().toISOString(),
      })
    );
  }, env.FORECAST_JOB_INTERVAL_MS);
}

export function stopForecastScheduler(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
