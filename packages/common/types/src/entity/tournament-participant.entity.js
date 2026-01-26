import { EntitySchema } from "typeorm";

export const TournamentParticipant = new EntitySchema({
  name: "TournamentParticipant",
  tableName: "tournament_participant",
  columns: {
    tournamentId: {
      type: "int",
      primary: true,
    },
    userId: {
      type: "int",
      primary: true,
    },
    chips: {
      type: "int",
      default: 0
    },
    tableId: {
      type: "int",
      nullable: true,
    }
  },
  relations: {
    tournament: {
      target: "Tournament",
      type: "many-to-one",
      joinColumn: { name: "tournamentId" },
      onDelete: "CASCADE"
    },
    user: {
      target: "User",
      type: "many-to-one",
      joinColumn: { name: "userId" },
      onDelete: "CASCADE"
    },
    table: {
      target: "Table",
      type: "many-to-one",
      joinColumn: { name: "tableId" },
    }
  }
});
