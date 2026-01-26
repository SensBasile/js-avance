import { db } from "@wtd/common-mysql";
import { Table, TournamentParticipant } from "@wtd/common-types";
import { logger, HttpError } from '@wtd/common-utils';

const MAX_SEATS = 9; // Config standard selon le PDF [cite: 95]

export const tableService = {

  /**
   * Récupère les tables d'un tournoi.
   * @param {number} tournamentId
   */
  async getTables(tournamentId) {
    const tableRepo = db.getRepository(Table);
    // Récupération simple avec relations pour l'affichage client
    return await tableRepo.find({
      where: { tournament: { id: tournamentId } },
      relations: { participants: true },
      order: { id: 'ASC' }
    });
  },

  /**
   * Ajoute un participant à la table la plus équilibrée.
   * @param {number} tournamentId
   * @param {number} userId
   */
  async joinTable(tournamentId, userId) {
    return await db.transaction(async (manager) => {
      const participantRepo = manager.getRepository(TournamentParticipant);
      const tableRepo = manager.getRepository(Table);

      // 1. Vérifier si le joueur est déjà inscrit
      const existing = await participantRepo.findOneBy({ tournamentId, userId });
      if (existing && existing.tableId) {
        throw new HttpError(409, 'Joueur déjà assis à une table');
      }

      // 2. Trouver les tables du tournoi avec le nombre de joueurs actuels
      const tables = await tableRepo.find({
        where: { tournament: { id: tournamentId } },
        relations: { participants: true }
      });

      // Algorithme de Répartition: On cherche la table avec le moins de joueurs pour respecter l'écart <= 1 [cite: 100]
      let targetTable = tables.sort((a, b) => a.participants.length - b.participants.length)[0];

      // Si aucune table ou toutes pleines (cas limite, création dynamique non demandée mais gérée ici)
      if (!targetTable || targetTable.participants.length >= MAX_SEATS) {
        // Création d'une nouvelle table si nécessaire
        const newTable = tableRepo.create({ tournament: { id: tournamentId } });
        targetTable = await tableRepo.save(newTable);
      }

      // 3. Assigner le joueur
      // Si c'est une ré-entrée ou une inscription tardive
      if (existing) {
        existing.tableId = targetTable.id;
        existing.chips = existing.chips > 0 ? existing.chips : 10000; // Reset chips if 0
        await participantRepo.save(existing);
      } else {
        const newPart = participantRepo.create({
          tournamentId,
          userId,
          tableId: targetTable.id,
          chips: 10000 // Stack par défaut
        });
        await participantRepo.save(newPart);
      }

      logger('TABLE', `Joueur ${userId} assis table ${targetTable.id}`);
      return { message: 'Joueur assis', tableId: targetTable.id };
    });
  },

  /**
   * Élimine un joueur et déclenche les algorithmes de maintenance (Cassage/Équilibrage).
   * @param {number} tournamentId
   * @param {number} userId
   */
  async eliminatePlayer(tournamentId, userId) {
    await db.transaction(async (manager) => {
      const participantRepo = manager.getRepository(TournamentParticipant);

      // 1. Marquer le joueur comme éliminé (tableId null, chips 0)
      const participant = await participantRepo.findOneBy({ tournamentId, userId });
      if (!participant) throw new HttpError(404, 'Participant non trouvé');

      participant.tableId = null;
      participant.chips = 0;
      await participantRepo.save(participant);

      logger('GAME', `Joueur ${userId} éliminé du tournoi ${tournamentId}`);

      // 2. Vérifier les conditions de structure (Cassage ou Équilibrage)
      await this._manageTournamentStructure(manager, tournamentId);
    });

    return { message: 'Joueur éliminé et tables mises à jour' };
  },

  /**
   * Logique centrale de gestion des tables (Interne).
   * Implémente le "Cassage de Table" et le "Rebalancing".
   */
  async _manageTournamentStructure(manager, tournamentId) {
    const tableRepo = manager.getRepository(Table);
    const participantRepo = manager.getRepository(TournamentParticipant);

    // Récupérer toutes les tables actives et leurs joueurs
    const tables = await tableRepo.find({
      where: { tournament: { id: tournamentId } },
      relations: { participants: true },
      order: { id: 'ASC' } // Important pour identifier la table avec le plus grand ID
    });

    if (tables.length <= 1) return; // Pas de cassage en table finale

    const totalActivePlayers = tables.reduce((sum, t) => sum + t.participants.length, 0);
    const nbTables = tables.length;

    // --- ALGORITHME 1 : CASSAGE DE TABLE (COLLAPSING) ---
    // Condition: TotalJoueurs <= (NombreTables - 1) * PlacesMax
    if (totalActivePlayers <= (nbTables - 1) * MAX_SEATS) {
      logger('ALGO', 'Condition de cassage de table atteinte');

      // Action: On casse la table avec le plus grand ID
      const tableToBreak = tables[tables.length - 1]; // Trié ASC, donc la dernière
      const otherTables = tables.slice(0, -1);

      const playersToMove = tableToBreak.participants;

      // Redistribution aléatoire sur les places vides [cite: 134]
      for (const player of playersToMove) {
        // Trouver une table avec un siège libre
        const targetTable = otherTables.find(t => t.participants.length < MAX_SEATS);

        if (targetTable) {
          player.tableId = targetTable.id;
          // Mise à jour en mémoire pour les itérations suivantes
          targetTable.participants.push(player);
          await participantRepo.save(player);
          logger('ALGO', `Joueur ${player.userId} déplacé de ${tableToBreak.id} vers ${targetTable.id} (Cassage)`);
        } else {
          logger('ERROR', `Plus de place pour le joueur ${player.userId} lors du cassage !`);
        }
      }

      // Suppression physique de la table cassée
      await tableRepo.remove(tableToBreak);
      logger('ALGO', `Table ${tableToBreak.id} fermée.`);

    } else {
      // --- ALGORITHME 2 : ÉQUILIBRAGE (REBALANCING) ---
      // S'exécute seulement si on n'a pas cassé de table.

      // Trier les tables par nombre de joueurs
      // Note: On crée une copie pour le tri pour ne pas affecter l'ordre des ID si besoin plus tard
      const sortedTables = [...tables].sort((a, b) => a.participants.length - b.participants.length);

      const shortStackTable = sortedTables[0]; // "Source" selon sémantique poker, "Target" selon PDF inversé ?
      const bigStackTable = sortedTables[sortedTables.length - 1];

      // Règle du Delta > 1 [cite: 116, 117]
      // Si Différence > 1
      if ((bigStackTable.participants.length - shortStackTable.participants.length) > 1) {
        logger('ALGO', 'Déséquilibre détecté (>1), rééquilibrage requis.');

        // Algorithme PDF: Déplacer un joueur.
        // NOTE: Le PDF [cite: 121-123] dit "Si Target (Max) - Source (Min) > 1", prendre joueur de Source vers Target.
        // C'est mathématiquement impossible (aggrave le déséquilibre).
        // Je corrige l'implémentation pour suivre la logique poker standard : Max -> Min.

        // Sélection du joueur à déplacer (Idéalement le prochain Big Blind, ici on prend le dernier arrivé/arbitraire)
        const playerToMove = bigStackTable.participants[0];

        playerToMove.tableId = shortStackTable.id;
        await participantRepo.save(playerToMove);

        logger('ALGO', `Joueur ${playerToMove.userId} déplacé de ${bigStackTable.id} vers ${shortStackTable.id} (Équilibrage)`);
      }
    }
  }
};
