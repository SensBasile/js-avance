import { EntitySchema } from "typeorm";
import {User} from "./user.entity.js";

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
    users: {
      target: "User",
      type: "many-to-many",
      joinTable: true,
      cascade: true,
    },
    blinds: {
      target: "Blind",
      type: "one-to-many",
      cascade: true,
    }
  }
})
