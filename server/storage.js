/**
 * Where the admin panel's saved content and uploads live. The same two
 * interchangeable backends as the MCIL site, chosen by environment, so the
 * editing works on a laptop before anything touches a cloud account:
 *
 * * FileBackend: a JSON file on disk (content/site.json, or wherever
 *   CONTENT_DIR points) with uploads in uploads/ beside it. The default, and
 *   what local development uses. Needs a persistent disk in production.
 * * GCSBackend: a Cloud Storage bucket, the same JSON as one object and
 *   uploads under uploads/. Selected when GCS_BUCKET is set: the production
 *   arrangement on Cloud Run, where the container itself stays stateless.
 *
 * Both store one JSON document: the overrides an admin has saved. Losing it
 * degrades the site to the copy in the repo rather than breaking it.
 */
import { createWriteStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { flatName } from "./uploads.js";

class FileBackend {
  name = "file";

  constructor() {
    this.dir = process.env.CONTENT_DIR || path.join(process.cwd(), "content");
    this.file = path.join(this.dir, "site.json");
    // Uploads sit beside the content, not in public/: the build copies public/
    // once, so a file written there later would never be served.
    this.uploadDir = path.join(this.dir, "uploads");
  }

  async read() {
    try {
      const [text, stat] = await Promise.all([fs.readFile(this.file, "utf8"), fs.stat(this.file)]);
      return { data: text.trim() ? JSON.parse(text) : {}, updatedAt: stat.mtime.toISOString() };
    } catch (error) {
      if (error.code === "ENOENT") return { data: {}, updatedAt: null };
      throw error;
    }
  }

  async write(data) {
    await fs.mkdir(this.dir, { recursive: true });
    // Write beside the target and rename, so a crash mid-write cannot leave a
    // half-written file where the site expects its content.
    const tmp = `${this.file}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    await fs.rename(tmp, this.file);
  }

  async saveFile(file, safe) {
    await fs.mkdir(this.uploadDir, { recursive: true });
    const filename = flatName(safe);
    await pipeline(Readable.fromWeb(file.stream()), createWriteStream(path.join(this.uploadDir, filename)));
    return `/uploads/${filename}`; // served by the server, which reads this directory at request time
  }
}

class GCSBackend {
  name = "gcs";

  constructor(bucketName) {
    this.bucketName = bucketName;
    this.prefix = (process.env.GCS_PREFIX ?? "").replace(/^\/+|\/+$/g, "");
    this.bucketPromise = null;
  }

  /** Built lazily, so a deployment on the file backend never needs the library or credentials. */
  bucket() {
    if (!this.bucketPromise) {
      this.bucketPromise = import("@google-cloud/storage").then(({ Storage }) =>
        // Credentials: Application Default Credentials, which on Cloud Run is
        // the service account the revision runs as. Nothing to configure.
        new Storage(process.env.GCS_API_ENDPOINT ? { apiEndpoint: process.env.GCS_API_ENDPOINT } : {}).bucket(this.bucketName)
      );
    }
    return this.bucketPromise;
  }

  path(...parts) {
    return [this.prefix, ...parts].filter(Boolean).join("/");
  }

  async read() {
    const file = (await this.bucket()).file(this.path("site.json"));
    try {
      const [contents] = await file.download();
      const [meta] = await file.getMetadata();
      const text = contents.toString("utf8");
      return { data: text.trim() ? JSON.parse(text) : {}, updatedAt: meta.updated ?? null };
    } catch (error) {
      if (error.code === 404) return { data: {}, updatedAt: null }; // nothing saved yet
      throw error;
    }
  }

  async write(data) {
    const file = (await this.bucket()).file(this.path("site.json"));
    await file.save(`${JSON.stringify(data, null, 2)}\n`, {
      contentType: "application/json",
      metadata: { cacheControl: "no-store" },
    });
  }

  async saveFile(file, safe) {
    const name = this.path("uploads", safe.token, safe.name);
    const target = (await this.bucket()).file(name);
    await pipeline(
      Readable.fromWeb(file.stream()),
      target.createWriteStream({
        resumable: false,
        contentType: safe.contentType,
        metadata: { cacheControl: "public, max-age=31536000, immutable" },
      })
    );
    return `https://storage.googleapis.com/${this.bucketName}/${name}`;
  }
}

let backend = null;

export function getBackend() {
  if (!backend) backend = process.env.GCS_BUCKET ? new GCSBackend(process.env.GCS_BUCKET) : new FileBackend();
  return backend;
}
