// Deletes the Netlify Blobs payload before Netlify uploads it.
//
// The upload to this site's Blob store answers 403 and fails the whole build
// (hivecommons/docs#871). @netlify/build runs plugins' onPostBuild handlers
// before its "Uploading blobs" step and skips that step when there is nothing
// to upload. deploy-production.yml deletes the same directories.
import { rm } from "node:fs/promises";

const BLOB_DIRS = [
  ".netlify/deploy/v1/blobs",
  ".netlify/blobs",
  ".netlify/v1/blobs",
];

// Netlify runs build plugins from the site's base directory. It rejects a plugin
// with any export that is not a build event, so export nothing else.
export const onPostBuild = async () => {
  await Promise.all(
    BLOB_DIRS.map(dir => rm(dir, { recursive: true, force: true }))
  );
};
