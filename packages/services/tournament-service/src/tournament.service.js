import { db } from '@wtd/common-mysql';
import { pubClient, subClient } from '@wtd/common-valkey';
import {
  Tournament,
  TournamentAdmin,
  TournamentParticipant,
  Blind,
} from '@wtd/common-types';
import { logger, HttpError } from '@wtd/common-utils';
import crypto from 'node:crypto';

// On s'assure que les clients sont connectés
(async () => {
  if (pubClient.status === 'wait') await pubClient.connect();
  if (subClient.status === 'wait') await subClient.connect();
})();

/**
 * Helper pour envoyer une commande au Table Service et attendre la réponse.
 * Implémente un pattern Request-Reply via Redis/Valkey.
 */
async function sendTableCommand(type, payload) {
  const correlationId = crypto.randomUUID();
  const replyChannel = `reply:${correlationId}`;

  // 1. On s'abonne au canal de réponse unique pour cette requête
  await subClient.subscribe(replyChannel);

  return new Promise(async (resolve, reject) => {
    // Timeout de sécurité (5 secondes)
    const timeout = setTimeout(() => {
      subClient.unsubscribe(replyChannel);
      reject(new HttpError(504, 'Table Service timeout'));
    }, 5000);

    // Écoute de la réponse
    const listener = (channel, message) => {
      if (channel === replyChannel) {
        clearTimeout(timeout);
        subClient.unsubscribe(replyChannel);
        subClient.removeListener('message', listener);

        try {
          const response = JSON.parse(message);
          if (response.status === 'error') {
            reject(new HttpError(response.code || 500, response.error));
          } else {
            resolve(response.data);
          }
        } catch (e) {
          reject(new Error('Invalid JSON from Table Service'));
        }
      }
    };

    subClient.on('message', listener);

    // 2. Envoi de la commande
    await pubClient.publish('service:table:commands', JSON.stringify({
      type,
      payload,
      replyTo: replyChannel,
      correlationId
    }));
  });
}

export const tournamentService = {

  /**
   * Crée un nouveau tournoi et assigne le créateur comme admin.
   * @param {string} name - Nom du tournoi
   * @param {number} adminUserId - ID de l'utilisateur créateur
   * @param {Array} blinds - Structure des blinds (optionnel)
   */
  async createTournament(name, adminUserId, blinds = []) {
    return await db.transaction(async (manager) => {
      const tournamentRepo = manager.getRepository(Tournament);
      const adminRepo = manager.getRepository(TournamentAdmin);
      const blindRepo = manager.getRepository(Blind);

      // 1. Création du tournoi
      const newTournament = tournamentRepo.create({ name });
      await tournamentRepo.save(newTournament);

      // 2. Assignation de l'admin
      const newAdmin = adminRepo.create({
        tournamentId: newTournament.id,
        userId: adminUserId
      });
      await adminRepo.save(newAdmin);

      // 3. Ajout des blinds si fournies
      if (blinds.length > 0) {
        const blindsEntities = blinds.map(b => blindRepo.create({
          ...b,
          tournament: { id: newTournament.id }
        }));
        await blindRepo.save(blindsEntities);
      }

      logger('TOURNAMENT', `Tournament "${name}" created by User ${adminUserId}`);
      return newTournament;
    });
  },

  /**
   * Inscrit un utilisateur au tournoi.
   * Si isAdmin est true, l'ajoute à la liste des admins.
   * Sinon, crée l'entrée participant et demande au Table Service de l'asseoir.
   * @param {number} tournamentId
   * @param {number} userId
   * @param {boolean} isAdmin - Indique si l'utilisateur qui rejoint est un admin
   */
  async joinTournament(tournamentId, userId, isAdmin = false) {
    const tournamentRepo = db.getRepository(Tournament);

    // 1. Vérifications basiques
    const tournament = await tournamentRepo.findOneBy({ id: tournamentId });
    if (!tournament) throw new HttpError(404, 'Tournament not found');

    // --- LOGIQUE ADMIN ---
    if (isAdmin) {
      const adminRepo = db.getRepository(TournamentAdmin);

      const existingAdmin = await adminRepo.findOneBy({ tournamentId, userId });
      if (existingAdmin) throw new HttpError(409, 'User is already an admin for this tournament');

      // Création de l'entrée dans tournament_admin
      const newAdmin = adminRepo.create({
        tournamentId,
        userId
      });
      await adminRepo.save(newAdmin);

      logger('TOURNAMENT', `User ${userId} joined tournament ${tournamentId} as ADMIN`);

      return {
        ...newAdmin,
        role: 'admin',
        message: 'Admin registration successful'
      };
    }

    // --- LOGIQUE JOUEUR ---
    const participantRepo = db.getRepository(TournamentParticipant);

    const existing = await participantRepo.findOneBy({ tournamentId, userId });
    if (existing) throw new HttpError(409, 'User already registered');

    // 2. Création de l'enregistrement "administratif"
    const participant = participantRepo.create({
      tournamentId,
      userId,
      chips: 10000 // Stack de départ par défaut
    });
    await participantRepo.save(participant);

    // 3. Appel RPC au Table Service pour le placement
    try {
      const seatingResult = await sendTableCommand('JOIN_TABLE', {
        tournamentId,
        userId
      });

      logger('TOURNAMENT', `User ${userId} joined tournament ${tournamentId} and seated at table ${seatingResult.tableId}`);

      return {
        ...participant,
        tableId: seatingResult.tableId,
        message: 'Registration successful'
      };

    } catch (error) {
      logger('ERROR', `Failed to seat user ${userId}: ${error.message}`);
      throw new HttpError(500, 'Registration failed during seating allocation');
    }
  },

  /**
   * Élimine un joueur du tournoi.
   * Action déclenchée par un Admin.
   * @param {number} tournamentId
   * @param {number} userId - ID du joueur à éliminer
   * @param {boolean} isAdmin - Flag de sécurité (doit être true)
   */
  async eliminatePlayer(tournamentId, userId, isAdmin = false) {
    if (!isAdmin) {
      throw new HttpError(403, 'Forbidden: Only administrators can eliminate players.');
    }

    try {
      const result = await sendTableCommand('ELIMINATE_PLAYER', {
        tournamentId,
        userId
      });

      logger('TOURNAMENT', `User ${userId} eliminated from tournament ${tournamentId} by admin`);
      return result;

    } catch (error) {
      logger('ERROR', `Failed to eliminate user ${userId}: ${error.message}`);
      throw error;
    }
  },

  /**
   * Récupère la liste des tournois associés à un utilisateur.
   * Le comportement diffère selon que l'on cherche les tournois administrés ou joués.
   * @param {number} userId
   * @param {boolean} isAdmin - Si true, cherche dans les admins. Si false, cherche dans les participants.
   */
  async getMyTournaments(userId, isAdmin = false) {
    if (isAdmin) {
      // Cas ADMIN : On cherche dans la table de liaison `tournament_admin`
      const adminRepo = db.getRepository(TournamentAdmin);

      const records = await adminRepo.find({
        where: { userId },
        relations: { tournament: true }
      });

      // On retourne simplement la liste des tournois gérés
      return records.map(record => record.tournament);

    } else {
      // Cas JOUEUR : On cherche dans la table `tournament_participant`
      const participantRepo = db.getRepository(TournamentParticipant);

      const records = await participantRepo.find({
        where: { userId },
        relations: { tournament: true }
      });

      // On retourne le tournoi enrichi des infos personnelles du joueur (chips, table)
      return records.map(record => ({
        ...record.tournament,
        participation: {
          chips: record.chips,
          tableId: record.tableId
        }
      }));
    }
  },

  /**
   * Récupère les infos détaillées d'un tournoi.
   */
  async getTournamentDetails(tournamentId) {
    const tournamentRepo = db.getRepository(Tournament);

    const tournament = await tournamentRepo.findOne({
      where: { id: tournamentId },
      relations: {
        blinds: true,
        admins: true
      }
    });

    if (!tournament) throw new HttpError(404, 'Tournament not found');

    let tables = [];
    try {
      tables = await sendTableCommand('GET_TABLES', { tournamentId });
    } catch (e) {
      logger('WARN', `Could not fetch tables from TableService: ${e.message}`);
    }

    return { ...tournament, tables };
  },

  /**
   * Récupère la liste de tous les tournois.
   */
  async getTournaments() {
    const tournamentRepo = db.getRepository(Tournament);
    return await tournamentRepo.find();
  },

  async getHealthStatus() {
    return { service: 'Tournament Service', status: 'online' };
  }
};
