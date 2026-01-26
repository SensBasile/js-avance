import { EntitySchema } from "typeorm";

export const Tournament = new EntitySchema({
  name: "Tournament",
  tableName: "tournament",
  columns: {
    id: {
      type: 'int',
      primary: true,
      generated: true,
    },
    name: {
      type: 'varchar',
      length: 32,
    },
  },
  relations: {
    participants: {
      target: "TournamentParticipant",
      type: "one-to-many",
      inverseSide: "tournament",
      cascade: true,
    },
    admins: {
      target: "TournamentAdmin",
      type: "one-to-many",
      inverseSide: "tournament",
      cascade: true,
    },
    blinds: {
      target: "Blind",
      type: "one-to-many",
      cascade: true,
    },
    tables: {
      target: "Table",
      type: "one-to-many",
      inverseSide: "tournament",
    }
  }
});
