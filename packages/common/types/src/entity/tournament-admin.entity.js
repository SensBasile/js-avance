import { EntitySchema } from "typeorm";

export const TournamentAdmin = new EntitySchema({
  name: "TournamentAdmin",
  tableName: "tournament_admin",
  columns: {
    tournamentId: {
      type: "int",
      primary: true,
    },
    userId: {
      type: "int",
      primary: true,
    },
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
  }
});
