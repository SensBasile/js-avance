import { EntitySchema } from "typeorm";

export const Blind = new EntitySchema({
  name: "Blind",
  tableName: "blind",
  columns: {
    id: {
      primary: true,
      type: "int",
      generated: true
    },
    timestamp: {
      type: "timestamp",
    },
    n1: {
      type: "int"
    },
    n2: {
      type: "int"
    }
  },
  relations: {
    tournament: {
      target: "Tournament",
      type: "many-to-one",
    }
  }
});
