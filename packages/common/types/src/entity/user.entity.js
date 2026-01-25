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
    chips: {
      type: "int"
    },
    role: {
      type: "enum",
      enum: ["user", "admin"],
    }
  }
});
