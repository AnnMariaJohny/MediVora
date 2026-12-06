import { env } from './config/env';
import { dataStore } from './store/dataStore';
import { createApp } from './app';
import { startForecastScheduler } from './jobs/scheduler';

async function bootstrap() {
  await dataStore.init(6);
  const app = createApp();

  app.listen(env.PORT, () => {
    console.log(
      JSON.stringify({
        level: 'info',
        event: 'server_started',
        port: env.PORT,
        facilities: dataStore.facilities.length,
        skus: dataStore.inventory.length,
      })
    );
    startForecastScheduler();
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start MediVora API server:', err);
  process.exit(1);
});
