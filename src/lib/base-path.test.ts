import assert from "node:assert/strict";
import { test } from "node:test";
import { BASE_PATH, withBasePath } from "./base-path";

test("browser requests and artwork use the configured application prefix once", () => {
  for (const path of ["/api/backup/list", "/api/export/csv", "/art/example.png", "/cards?q=rex#results"]) {
    assert.equal(withBasePath(path), `${BASE_PATH}${path}`);
    assert.equal(withBasePath(withBasePath(path)), `${BASE_PATH}${path}`);
  }
});

test("remote artwork, protocol-relative URLs, and fragment references stay intact", () => {
  for (const path of ["https://cdn.example/art.png", "//cdn.example/art.png", "data:image/png;base64,AA", "#mask", "relative.png"]) {
    assert.equal(withBasePath(path), path);
  }
});
