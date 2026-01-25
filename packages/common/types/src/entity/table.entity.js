import { EntitySchema } from "typeorm";

export const Table = new EntitySchema({
  name: "Table",
  tableName: "",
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
