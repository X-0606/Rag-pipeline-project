import pgvector from 'pgvector';
import {Pool} from "pg";

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
  onConnect: async (client) => {
      await pgvector.registerTypes(client);
    }
});

export default pool;



