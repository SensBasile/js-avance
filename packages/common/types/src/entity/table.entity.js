import { EntitySchema } from "typeorm";

export const Table = new EntitySchema({
  name: "Table",
  tableName: "table",
  columns: {
    id: {
      primary: true,
      type: "int",
      generated: true
    },
  },
  relations: {
    tournament: {
      target: "Tournament",
      type: "many-to-one",
      inverseSide: "tournament",
    },
    participants: {
      target: "TournamentParticipant",
      type: "one-to-many",
      inverseSide: "table"
    }
  }
});
