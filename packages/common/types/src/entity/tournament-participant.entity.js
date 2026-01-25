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
    // Here is your extra column
    chips: {
      type: "int",
      default: 0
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
    }
  }
});
