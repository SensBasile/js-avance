import { EntitySchema } from "typeorm";

export const User = new EntitySchema({
  name: "User",
  tableName: "user",
  columns: {
    id: {
      primary: true,
      type: "int",
      generated: true
    },
    alias: {
      type: "varchar",
      length: 20
    },
    password: {
      type: "text"
    },
    role: {
      type: "enum",
      enum: ["user", "admin"],
    }
  },
  relations: {
    tournaments: {
      target: "TournamentParticipant",
      type: "one-to-many",
      inverseSide: "user"
    },
  }
});
