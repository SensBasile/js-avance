import { DataSource } from "typeorm";
import "reflect-metadata"; // Required for TypeORM
import {entities} from "@wtd/common-types"

export const db = new DataSource({
  type: "mysql",
  host: process.env.DB_HOST || "localhost",
  port: 3306,
  username: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "root",
  database: process.env.DB_NAME || "wtd",
  synchronize: true,
  logging: false,
  entities: [entities.User, entities.Tournament, entities.Blind, entities.TournamentParticipant],
  subscribers: [],
  migrations: [],
  extra: {
    connectionLimit: 1
  }
});
