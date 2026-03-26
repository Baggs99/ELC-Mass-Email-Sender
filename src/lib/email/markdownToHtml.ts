/**
 * Convert email body content with markdown-style links to Outlook-friendly HTML.
 * Focus: [text](url) -> <a href="url">text</a>, line breaks -> <p>/<br/>
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeHtmlAttr(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Wrap plain URLs (not already inside <a>) in anchor tags so they are clickable in Outlook.
 */
function wrapBareUrls(html: string): string {
  const urlRegex = /(https?:\/\/[^\s<>"]+)/g;
  const parts = html.split(/(<a\s[^>]*>[\s\S]*?<\/a>)/gi);
  return parts
    .map((part) => {
      if (/^<a\s/i.test(part)) return part;
      return part.replace(urlRegex, (url) => `<a href="${escapeHtmlAttr(url)}">${escapeHtml(url)}</a>`);
    })
    .join("");
}

/**
 * Process a line: convert [text](url) to <a>, then wrap any remaining bare URLs.
 */
function processLine(line: string): string {
  let result = "";
  let i = 0;
  while (i < line.length) {
    if (line[i] === "[") {
      const endBracket = line.indexOf("]", i);
      if (endBracket !== -1 && line[endBracket + 1] === "(") {
        const endParen = line.indexOf(")", endBracket + 2);
        if (endParen !== -1) {
          const label = line.slice(i + 1, endBracket);
          const url = line.slice(endBracket + 2, endParen);
          result += `<a href="${escapeHtmlAttr(url.trim())}">${escapeHtml(label)}</a>`;
          i = endParen + 1;
          continue;
        }
      }
    }
    const c = line[i];
    result += c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === "&" ? "&amp;" : c === '"' ? "&quot;" : c;
    i++;
  }
  return wrapBareUrls(result);
}

/**
 * Convert plain text with markdown links to minimal HTML for Outlook.
 * - Converts [text](url) to <a href="url">text</a>
 * - Converts double newlines to <p>, single newlines to <br/>
 */
export function markdownToHtml(text: string): string {
  if (!text || !text.trim()) return "";
  const paragraphs = text.split(/\n\n+/).filter((p) => p.trim());
  return paragraphs
    .map((p) => {
      const inner = p
        .split(/\n/)
        .map((line) => processLine(line.trim()))
        .join("<br/>");
      return `<p>${inner}</p>`;
    })
    .join("");
}

/**
 * Expand markdown links to plain text: [text](url) -> "text: url"
 */
export function markdownToPlainText(text: string): string {
  if (!text || !text.trim()) return "";
  return text.replace(
    /\[([^\]]*)\]\(([^)]+)\)/g,
    (_, label, url) => (label.trim() ? `${label.trim()}: ${url.trim()}` : url.trim())
  );
}

/**
 * Strip HTML and expand links to plain text.
 * <a href="url">text</a> -> text: url
 */
export function htmlToPlainText(html: string): string {
  if (!html || !html.trim()) return "";
  // Replace <a href="url">text</a> with "text: url"
  let text = html.replace(
    /<a\s+[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_, url, label) => {
      const labelText = label.replace(/<[^>]+>/g, "").trim();
      return labelText ? `${labelText}: ${url}` : url;
    }
  );
  // Convert block/line breaks to newlines before stripping tags
  text = text.replace(/<\/p>\s*<p/gi, "\n\n").replace(/<br\s*\/?>/gi, "\n");
  // Strip remaining tags
  text = text.replace(/<[^>]+>/g, "");
  // Decode common entities
  text = text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
  // Normalize whitespace
  return text.replace(/\n\s+/g, "\n").replace(/\s+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
