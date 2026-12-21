/*
 * What every visitor shares, kept as two small private files in the project's
 * Vercel Blob store. Connecting a store sets the variables checked below.
 */
import { get, put } from "@vercel/blob";

export const storeReady = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

export async function readShared(name, fallback) {
  const file = await get(`site/${name}.json`, { access: "private", useCache: false });
  if (!file?.stream) return fallback;
  return JSON.parse(await new Response(file.stream).text());
}

export async function writeShared(name, value) {
  await put(`site/${name}.json`, JSON.stringify(value), {
    access: "private",
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: "application/json",
  });
}
