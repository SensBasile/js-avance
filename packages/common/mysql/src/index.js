import { DataSource } from "typeorm";
import "reflect-metadata";
import {Blind, Table, Tournament, TournamentAdmin, TournamentParticipant, User} from "@wtd/common-types"

export const db = new DataSource({
  type: "mysql",
  host: process.env.DB_HOST || "localhost",
  port: 3306,
  username: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "root",
  database: process.env.DB_NAME || "wtd",
  synchronize: true,
  logging: false,
  entities: [User, Tournament, Blind, TournamentAdmin, TournamentParticipant, Table],
  subscribers: [],
  migrations: [],
  extra: {
    connectionLimit: 1
  }
});
