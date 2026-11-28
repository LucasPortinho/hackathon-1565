// `npm run db:setup`: migra e faz seed idempotente, sem subir a API.
import "dotenv/config";
import { createDb } from "./client.js";
import { seedDefaults } from "./seed.js";
import { createRepositories } from "../repositories/index.js";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL ausente");
const handle = await createDb(url);
await handle.migrate();
await seedDefaults(createRepositories(handle.db));
await handle.close();
console.log(`Banco (${handle.kind}) migrado e com seed aplicado.`);
