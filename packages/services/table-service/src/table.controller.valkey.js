import { pubClient, subClient } from "@wtd/common-valkey";
import { tableService } from "./table.service.js";
import { logger } from "@wtd/common-utils";

export const valkeyController = {

  async start() {
    if (subClient.status === 'wait') await subClient.connect();
    if (pubClient.status === 'wait') await pubClient.connect();

    // Abonnement au canal unique de commandes pour ce service
    await subClient.subscribe('service:table:commands');

    logger('VALKEY', 'Table Service listening on "service:table:commands"');

    subClient.on('message', async (channel, message) => {
      if (channel === 'service:table:commands') {
        await this.handleCommand(message);
      }
    });
  },

  async handleCommand(rawMessage) {
    let command;
    try {
      command = JSON.parse(rawMessage);
    } catch (e) {
      logger('ERROR', 'Invalid JSON received via Valkey');
      return;
    }

    const { type, payload, replyTo, correlationId } = command;
    const context = `[${type}][${correlationId || 'no-id'}]`;

    logger('VALKEY', `${context} Processing command...`);

    try {
      let result;

      // Mapping des commandes vers le service
      switch (type) {
        case 'GET_TABLES':
          // Récupérer les tables pour un tournoi
          result = await tableService.getTables(payload.tournamentId);
          break;

        case 'ELIMINATE_PLAYER':
          // Déclencher l'élimination et le rééquilibrage
          result = await tableService.eliminatePlayer(payload.tournamentId, payload.userId);
          break;

        case 'JOIN_TABLE':
          // Ajouter un joueur (utile si l'inscription vient d'un autre service)
          result = await tableService.joinTable(payload.tournamentId, payload.userId);
          break;

        default:
          throw new Error(`Unknown command type: ${type}`);
      }

      // Si l'émetteur attend une réponse (Pattern RPC)
      if (replyTo) {
        const response = {
          status: 'success',
          correlationId,
          data: result
        };
        await pubClient.publish(replyTo, JSON.stringify(response));
        logger('VALKEY', `${context} Response sent to ${replyTo}`);
      }

    } catch (error) {
      logger('ERROR', `${context} Failed: ${error.message}`);

      // Renvoyer l'erreur à l'émetteur si possible
      if (replyTo) {
        const errorResponse = {
          status: 'error',
          correlationId,
          error: error.message,
          code: error.statusCode || 500
        };
        await pubClient.publish(replyTo, JSON.stringify(errorResponse));
      }
    }
  }
};
