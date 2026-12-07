import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import type * as schema from "./schema";

/**
 * A Drizzle database for this schema, whichever driver backs it: postgres.js
 * in the app and scripts, PGlite in tests.
 */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

/** The transaction handle passed to `db.transaction(async (tx) => …)`. */
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export type DatabaseOrTransaction = Database | Transaction;
