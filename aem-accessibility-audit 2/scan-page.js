// scan-page.js
import puppeteer from "puppeteer";
import fs from "fs";
import path from "path";
import axeSource from "axe-core";

const url = process.argv[2];
if (!url) {
  console.error("Usage: node scan-page.js <url>");
  process.exit(1);
}

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  const page = await browser.newPage();

  console.log(`Scanning: ${url}`);
  await page.goto(url, { waitUntil: "networkidle2", timeout: 60000 });

  // Inject axe-core source into page
  await page.evaluate(axeSource.source);

  // Run axe accessibility scan
  const results = await page.evaluate(async () => {
    return await axe.run();
  });

  console.log(`Violations found: ${results.violations.length}`);

  // Escape HTML safely
  const escape = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  // Build violations HTML
  const violationsHtml = results.violations
    .map(
      (v) => `
        <div class="violation">
          <h2>${escape(v.help)} (${escape(v.id)})</h2>
          <p>${escape(v.description)}</p>
          <p><strong>Impact:</strong> ${escape(v.impact || "n/a")}</p>
          <p><strong>WCAG:</strong> ${(v.tags || [])
            .filter((t) => t.startsWith("wcag"))
            .map(escape)
            .join(", ")}</p>
          <ul>
            ${v.nodes
              .map(
                (n) => `<li>
                  <code>${escape(n.target.join(", "))}</code>
                  <br/>${escape(n.failureSummary || "")}
                </li>`
              )
              .join("")}
          </ul>
        </div>`
    )
    .join("\n");

  // Build full HTML report
  const html = `
<!doctype html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Accessibility Report - ${escape(url)}</title>
  <style>
    body { font-family: sans-serif; padding: 20px; }
    h1 { border-bottom: 2px solid #333; }
    .violation { margin-bottom: 30px; padding: 15px; border: 1px solid #ccc; border-radius: 8px; background: #fafafa; }
    code { background: #f5f5f5; padding: 2px 4px; border-radius: 4px; }
  </style>
</head>
<body>
  <h1>Accessibility Report</h1>
  <p><strong>URL:</strong> ${escape(url)}</p>
  <p><strong>Violations found:</strong> ${results.violations.length}</p>
  ${violationsHtml || "<p>No violations found 🎉</p>"}
</body>
</html>
`;

  // Save report file
  const outDir = path.resolve("reports");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
  const outPath = path.join(outDir, "report.html");
  fs.writeFileSync(outPath, html, "utf8");

  console.log(`Report saved: ${outPath}`);
  await browser.close();
})();
