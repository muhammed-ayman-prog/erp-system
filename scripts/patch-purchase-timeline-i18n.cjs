const fs = require("node:fs");
const path = require("node:path");

const root = process.cwd();
const values = {
  ar: {
    timelineSubtitle: "تابع كل إضافة وخصم على المخزون مع معرفة الرصيد قبل الحركة وبعدها.",
    movementCount: "حركة",
    time: "الوقت",
    stockAdded: "إضافات المخزون",
    stockDeducted: "خصومات المخزون",
    noMovementsHint: "ستظهر هنا حركات الشراء والإضافة والخصم عند تسجيلها.",
    noSearchResults: "لا توجد حركات تطابق البحث",
    noSearchResultsHint: "جرّب كلمة بحث مختلفة أو امسح البحث لعرض كل الحركات.",
    timelineErrorHint: "تحقق من الاتصال والصلاحيات ثم حاول مرة أخرى.",
  },
  en: {
    timelineSubtitle: "Track every stock addition and deduction, with the balance before and after each movement.",
    movementCount: "movements",
    time: "Time",
    stockAdded: "Stock added",
    stockDeducted: "Stock deducted",
    noMovementsHint: "Purchase, addition and deduction movements will appear here when recorded.",
    noSearchResults: "No movements match your search",
    noSearchResultsHint: "Try another search term or clear the search to see all movements.",
    timelineErrorHint: "Check your connection and permissions, then try again.",
  },
};

function findObjectBlocks(source, property) {
  const pattern = new RegExp(
    `(?:"${property}"|'${property}'|\\b${property}\\b)\\s*:\\s*\\{`,
    "g"
  );
  const blocks = [];

  for (const match of source.matchAll(pattern)) {
    const open = source.indexOf("{", match.index);
    let depth = 0;
    let quote = null;
    let escaped = false;
    let lineComment = false;
    let blockComment = false;

    for (let i = open; i < source.length; i += 1) {
      const char = source[i];
      const next = source[i + 1];

      if (lineComment) {
        if (char === "\n") lineComment = false;
        continue;
      }
      if (blockComment) {
        if (char === "*" && next === "/") {
          blockComment = false;
          i += 1;
        }
        continue;
      }
      if (quote) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === quote) quote = null;
        continue;
      }
      if (char === "/" && next === "/") {
        lineComment = true;
        i += 1;
        continue;
      }
      if (char === "/" && next === "*") {
        blockComment = true;
        i += 1;
        continue;
      }
      if (char === "\"" || char === "'" || char === "`") {
        quote = char;
        continue;
      }
      if (char === "{") depth += 1;
      if (char === "}") {
        depth -= 1;
        if (depth === 0) {
          blocks.push({ open, close: i });
          break;
        }
      }
    }
  }

  return blocks;
}

function patchBlock(source, block, dictionary) {
  const body = source.slice(block.open + 1, block.close);
  const existing = new Set(
    [...body.matchAll(/^\s*["']?([A-Za-z_$][\w$]*)["']?\s*:/gm)].map((match) => match[1])
  );
  const missing = Object.entries(dictionary).filter(([key]) => !existing.has(key));
  if (!missing.length) return { source, added: 0 };

  const indent = body.match(/\n([ \t]+)["']?[A-Za-z_$][\w$]*["']?\s*:/)?.[1] || "    ";
  const quoted = /(^|\n)\s*"[A-Za-z_$][\w$]*"\s*:/.test(body);
  const lines = missing.map(([key, value]) => {
    const formattedKey = quoted ? JSON.stringify(key) : key;
    return `${indent}${formattedKey}: ${JSON.stringify(value)},`;
  });

  const trailingWhitespace = body.match(/\s*$/)?.[0] || "";
  let core = body.slice(0, body.length - trailingWhitespace.length);
  if (core.trim() && !core.trimEnd().endsWith(",")) core = `${core.trimEnd()},`;

  const nextBody = `${core}\n${lines.join("\n")}${trailingWhitespace}`;
  return {
    source: source.slice(0, block.open + 1) + nextBody + source.slice(block.close),
    added: missing.length,
  };
}

function patchFile(relativePath, singleLocale, expectedBlocks) {
  const filePath = path.join(root, relativePath);
  if (!fs.existsSync(filePath)) throw new Error(`Missing translation file: ${relativePath}`);

  let source = fs.readFileSync(filePath, "utf8");
  const blocks = findObjectBlocks(source, "purchaseMovement");
  if (blocks.length !== expectedBlocks) {
    throw new Error(
      `Expected ${expectedBlocks} purchaseMovement block(s) in ${relativePath}, found ${blocks.length}`
    );
  }

  const locales = expectedBlocks === 2 ? ["en", "ar"] : [singleLocale];
  let added = 0;

  // Patch from the end of the file backwards so earlier offsets remain valid.
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const result = patchBlock(source, blocks[index], values[locales[index]]);
    source = result.source;
    added += result.added;
  }

  fs.writeFileSync(filePath, source, "utf8");
  console.log(`${relativePath}: ${added} translation(s) added`);
}

patchFile("src/i18n/ar.js", "ar", 1);
patchFile("src/i18n/en.js", "en", 1);
patchFile("src/i18n.js", "en", 2);
