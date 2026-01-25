const Redis = require('ioredis');
const Redlock = require('redlock');

// --- CONFIGURATION ---
// Connexion à Valkey (Hot Path)
const valkey = new Redis({ host: 'localhost', port: 6379 });

// Configuration Redlock selon la page 15 [cite: 211-217]
const redlock = new Redlock([valkey], {
  driftFactor: 0.01,
  retryCount: 3,
  retryDelay: 200, // Temps entre les essais
  retryJitter: 200 // Variation aléatoire
});

/**
 * Structure de l'objet Timer stocké dans Valkey
 * Basé sur la page 6 [cite: 49-69]
 */
const INITIAL_STATE = {
  tournamentId: '',
  status: 'RUNNING', // RUNNING, PAUSED, FINISHED
  levelIndex: 1,
  remainingMs: 300000, // Exemple: 5 minutes
  lastTickAt: 0,
  version: 0
};

// --- HELPER FUNCTIONS ---

// Lecture rapide depuis Valkey (Hot Path)
async function getTimerState(tournamentId) {
  const key = `timer:tournament:${tournamentId}`;
  const data = await valkey.get(key);
  return data ? JSON.parse(data) : null;
}

// Écriture dans Valkey (Hot Path)
async function saveTimerState(tournamentId, state) {
  const key = `timer:tournament:${tournamentId}`;
  await valkey.set(key, JSON.stringify(state));
  // Publication pour les WebSockets (Page 20) [cite: 344]
  await valkey.publish('timer.events', JSON.stringify({
    type: 'timer.tick',
    tournamentId,
    remainingMs: state.remainingMs,
    levelIndex: state.levelIndex
  }));
}

// Simulation du Cold Path (MySQL) pour l'audit/snapshot [cite: 73]
async function snapshotToMySQL(state) {
  // console.log(`[MySQL] Snapshot saved for tournament ${state.tournamentId}`);
  // INSERT INTO timer_snapshots ...
}

// --- CŒUR DU SYSTÈME : LA MÉTHODE TICK ---
// Voir Page 15 (Code) et Page 17 (Flow) [cite: 223, 278]
async function tick(tournamentId) {
  const lockKey = `timer:lock:${tournamentId}`;
  const lockTTL = 500; // 500ms max pour faire le calcul

  let lock = null;

  try {
    // 1. ACQUISITION DU LOCK DISTRIBUÉ
    // Empêche deux serveurs de modifier le même timer en même temps [cite: 227]
    lock = await redlock.acquire([lockKey], lockTTL);

    // 2. LECTURE DE L'ÉTAT (SECTION CRITIQUE)
    const state = await getTimerState(tournamentId);

    if (!state || state.status !== 'RUNNING') {
      // Si timer inexistant ou en pause, on ne fait rien
      return;
    }

    const now = Date.now();

    // 3. CALCUL DU TEMPS ÉCOULÉ (DRIFT COMPENSATION)
    // Au lieu de soustraire 1000ms fixes, on calcule la différence réelle
    // Cela corrige le lag du réseau ou du CPU.
    const elapsed = now - state.lastTickAt;

    // Protection contre les valeurs aberrantes (ex: après un redémarrage serveur)
    // Si elapsed est trop grand (ex > 2 sec), on peut décider de capper ou d'ignorer
    const validElapsed = elapsed > 0 && elapsed < 5000 ? elapsed : 0;

    // 4. MISE A JOUR DE L'ÉTAT
    state.remainingMs -= validElapsed;
    state.lastTickAt = now;
    state.version++;

    // Logique de fin de niveau (simplifiée)
    if (state.remainingMs <= 0) {
      state.remainingMs = 0;
      state.status = 'paused_level_end';
      console.log(`Tournament ${tournamentId} level finished!`);
    }

    // 5. SAUVEGARDE DANS VALKEY [cite: 243]
    await saveTimerState(tournamentId, state);

    // 6. SNAPSHOT PÉRIODIQUE (COLD PATH)
    // On ne sauvegarde en SQL que toutes les X versions pour ne pas tuer la DB [cite: 291]
    if (state.version % 10 === 0) {
      snapshotToMySQL(state);
    }

    // console.log(`Tick processed for ${tournamentId}. Remaining: ${state.remainingMs}ms`);

  } catch (error) {
    // Gestion spécifique de l'erreur de Lock
    if (error.name === 'ExecutionError') { // Redlock error
      // C'est normal : une autre instance s'occupe déjà de ce tournoi
      // console.log(`Lock busy for ${tournamentId}, skipping tick`);
      return;
    }
    console.error('Critical Error in tick:', error);
  } finally {
    // 7. LIBÉRATION DU LOCK (TOUJOURS) [cite: 246]
    if (lock) {
      await lock.release().catch(err => console.error('Error releasing lock', err));
    }
  }
}

// --- EXEMPLE D'UTILISATION : LE TIMER SERVICE ---

// Fonction pour initialiser un tournoi (simule l'API Start) [cite: 304]
async function startTournament(id) {
  const now = Date.now();
  const newState = {
    ...INITIAL_STATE,
    tournamentId: id,
    lastTickAt: now, // Important pour le premier calcul de delta
    levelStartedAt: now
  };
  await saveTimerState(id, newState);
  console.log(`Tournament ${id} started.`);
}

// Simulation de la boucle principale (setInterval)
// Page 17 : "Timer Service setInterval(1000ms)" [cite: 281]
const activeTournaments = ['EPITAS-MAIN-EVENT'];

// Démarrage initial
startTournament('EPITAS-MAIN-EVENT').then(() => {

  // Boucle infinie qui tente de tick toutes les secondes
  setInterval(() => {
    activeTournaments.forEach(tournamentId => {
      // Chaque tournoi est traité indépendamment
      // Si on a 3 serveurs Node.js qui exécutent ce code, Redlock gérera la concurrence
      tick(tournamentId);
    });
  }, 1000);

});
