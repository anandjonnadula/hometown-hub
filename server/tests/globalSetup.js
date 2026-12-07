import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod;

/** Starts one in-memory MongoDB for the whole run (or reuses MONGO_URI_TEST when given). */
export async function setup({ provide }) {
  if (process.env.MONGO_URI_TEST) {
    provide('mongoUri', process.env.MONGO_URI_TEST);
    return;
  }
  mongod = await MongoMemoryServer.create();
  provide('mongoUri', mongod.getUri());
}

export async function teardown() {
  if (mongod) await mongod.stop();
}
