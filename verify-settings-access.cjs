const fs = require("node:fs");
const assert = require("node:assert/strict");

const app = fs.readFileSync("src/App.jsx", "utf8");

// Settings must remain under the authenticated app shell but must not require
// SETTINGS_VIEW (that permission is also used by the separately-protected Branches route).
assert.match(app, /<Route element={<ProtectedRoute\s*\/>}>[\s\S]*?<Route element={<Layout\s*\/>}>/);
assert.match(app, /<Route path="\/settings" element={<Settings\s*\/>}\s*\/>/);
assert.doesNotMatch(app, /<Route element={<ProtectedRoute permissions=\{\[PERMISSIONS\.SETTINGS_VIEW\]\} \/>}\s*>\s*<Route path="\/settings"/);

// Branch management must keep its existing SETTINGS_VIEW guard.
assert.match(app, /<Route element={<ProtectedRoute permissions=\{\[PERMISSIONS\.SETTINGS_VIEW\]\} \/>}\s*>\s*<Route path="\/branches" element={<Branches\s*\/>}\s*\/>/);

console.log("PASS: Settings route is authenticated but role-independent.");
console.log("PASS: Branches route remains protected by SETTINGS_VIEW.");
