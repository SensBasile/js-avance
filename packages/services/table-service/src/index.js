import { db } from "@wtd/common-mysql";
import { fastifyWithErrorHandling, logger } from '@wtd/common-utils';
import { valkeyController } from './table.controller.valkey.js'; // Le contrôleur Valkey que nous venons de créer

const startServer = async () => {
  try {
    await db.initialize();
    logger('DB', 'Database connected successfully');

    await valkeyController.start();

    logger('TABLE', `Service started`);

  } catch (err) {
    logger('TABLE', `Startup Error: ${err.message}`);
    process.exit(1);
  }
};

void startServer();
