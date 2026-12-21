import fs from "fs-extra";
import path from "path";
import { fileURLToPath } from "url";
import { marked } from "marked";
import matter from "@11ty/gray-matter";
import hljs from "highlight.js";
import katex from "katex";
import markedFootnote from "marked-footnote";
import { mangle } from "marked-mangle";
import { markedEmoji } from "marked-emoji";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const renderer = {
  blockquote(token) {
    let quote = this.parser.parse(token.tokens);
    // With `breaks: true` marked emits <br> after the "[!NOTE]" marker line.
    const calloutMatch = quote.match(
      /^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]([^<\n]*)(?:<br\s*\/?>|\n)?([\s\S]*)$/i
    );

    if (calloutMatch) {
      const type = calloutMatch[1].toUpperCase();
      const title =
        calloutMatch[2].trim() || type.charAt(0) + type.slice(1).toLowerCase();
      const rest = calloutMatch[3];
      const content = rest.startsWith("</p>")
        ? rest.replace(/^<\/p>\n?/, "")
        : "<p>" + rest;
      const icons = {
        NOTE: "📝",
        TIP: "💡",
        IMPORTANT: "❗",
        WARNING: "⚠️",
        CAUTION: "🚨",
      };
      return `<div class="callout callout-${type.toLowerCase()}"><div class="callout-title"><span class="callout-icon">${
        icons[type]
      }</span><span class="callout-title-text">${title}</span></div><div class="callout-content">${content}</div></div>`;
    }
    return `<blockquote>\n${quote}</blockquote>`;
  },

  code(token) {
    const { text, lang } = token;
    if (lang === "mermaid") {
      return `<div class="mermaid-container"><pre class="mermaid">${text}</pre></div>`;
    }

    let highlighted = text;
    if (lang && hljs.getLanguage(lang)) {
      try {
        highlighted = hljs.highlight(text, { language: lang }).value;
      } catch (e) {
        // Fallback to plain text on highlight error
      }
    } else if (!lang) {
      try {
        highlighted = hljs.highlightAuto(text).value;
      } catch (e) {
        // Auto-detection failed
      }
    }
    return `<pre><code class="hljs ${
      lang ? `language-${lang}` : ""
    }">${highlighted}</code></pre>`;
  },

  heading(token) {
    const { depth, tokens } = token;
    const text = this.parser.parseInline(tokens);
    const plainText = text.replace(/<[^>]*>/g, "").trim();
    const slug = plainText
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
    return `<h${depth} id="${slug}">${text}</h${depth}>`;
  },
};

// Configure marked with syntax highlighting
marked.use({
  renderer,
  gfm: true,
  breaks: true,
  pedantic: false,
});

// Add extensions
marked.use(markedFootnote());
marked.use(mangle());
marked.use(
  markedEmoji({
    emojis: {
      smile: "😊",
      heart: "❤️",
      rocket: "🚀",
      fire: "🔥",
      star: "⭐",
      check: "✅",
      cross: "❌",
      warning: "⚠️",
      bulb: "💡",
      book: "📚",
      computer: "💻",
      cloud: "☁️",
      lock: "🔒",
      key: "🔑",
      gear: "⚙️",
      chart: "📊",
      trophy: "🏆",
      thumbsup: "👍",
      thumbsdown: "👎",
      eyes: "👀",
      brain: "🧠",
      target: "🎯",
    },
    unicode: true,
  })
);

function processMath(markdown) {
  if (!markdown) return "";
  markdown = markdown.replace(/\$\$([\s\S]+?)\$\$/g, (match, math) => {
    try {
      const html = katex.renderToString(math.trim(), {
        displayMode: true,
        throwOnError: false,
        output: "html",
      });
      return `<div class="math-block">${html}</div>`;
    } catch (e) {
      return `<div class="math-error">Math Error: ${e.message}</div>`;
    }
  });
  markdown = markdown.replace(/\$([^\$\n]+?)\$/g, (match, math) => {
    try {
      const html = katex.renderToString(math.trim(), {
        displayMode: false,
        throwOnError: false,
        output: "html",
      });
      return `<span class="math-inline">${html}</span>`;
    } catch (e) {
      return `<span class="math-error">Math Error: ${e.message}</span>`;
    }
  });
  return markdown;
}

const SRC_DIR = path.join(__dirname, "../src");
const DIST_DIR = path.join(__dirname, "../dist");
const POSTS_DIR = path.join(SRC_DIR, "content/posts");
const TEMPLATES_DIR = path.join(SRC_DIR, "templates");

async function setupDist() {
  await fs.emptyDir(DIST_DIR);
  console.log("✓ Cleaned dist");
}

async function copyAssets() {
  await fs.copy(path.join(SRC_DIR, "assets"), path.join(DIST_DIR, "assets"));

  // Copy favicon if it exists
  const faviconPath = path.join(__dirname, "../favicon.ico");
  if (fs.existsSync(faviconPath)) {
    await fs.copy(faviconPath, path.join(DIST_DIR, "favicon.ico"));
  }
  // Vendor the highlight.js theme from the installed package (same version as the build uses)
  await fs.copy(
    path.join(__dirname, "../node_modules/highlight.js/styles/github-dark.min.css"),
    path.join(DIST_DIR, "assets/css/hljs-github-dark.min.css")
  );
  console.log("✓ Copied assets");
}

async function copyPages(templates) {
  const pagesDir = path.join(SRC_DIR, "pages");
  const pages = await fs.readdir(pagesDir);
  for (const page of pages) {
    if (!page.endsWith(".html")) continue;
    const source = await fs.readFile(path.join(pagesDir, page), "utf-8");
    const html = renderShell(source, templates, { root: "", active: page });
    await fs.writeFile(path.join(DIST_DIR, page), html);
  }
  console.log("✓ Rendered pages");
}

async function loadTemplates() {
  const postTemplate = await fs.readFile(
    path.join(TEMPLATES_DIR, "layouts/post.html"),
    "utf-8"
  );
  const header = await fs.readFile(
    path.join(TEMPLATES_DIR, "partials/header.html"),
    "utf-8"
  );
  const footer = await fs.readFile(
    path.join(TEMPLATES_DIR, "partials/footer.html"),
    "utf-8"
  );
  const nav = await fs.readFile(
    path.join(TEMPLATES_DIR, "partials/nav.html"),
    "utf-8"
  );
  const headCommon = await fs.readFile(
    path.join(TEMPLATES_DIR, "partials/head-common.html"),
    "utf-8"
  );
  return { postTemplate, header, footer, nav, headCommon };
}

// Header, nav and footer live in ONE place (src/templates/partials) and are
// injected into every page and post, so they can never drift apart.
// root: "" for top-level pages, "../" for posts. active: file name of the current nav item.
function renderShell(html, t, { root, active }) {
  const nav = t.nav
    .split(`href="{{ROOT}}${active}" class="nav-link"`)
    .join(`href="{{ROOT}}${active}" class="nav-link active" aria-current="page"`);
  return html
    .split("{{HEADER}}").join(t.header)
    .split("{{HEAD_COMMON}}").join(t.headCommon)
    .split("{{NAV}}").join(nav)
    .split("{{FOOTER}}").join(t.footer)
    .split("{{ROOT}}").join(root);
}

const escapeHtml = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// The stylesheet must match the installed KaTeX renderer, so read the version instead of hard-coding it.
const KATEX_VERSION = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../node_modules/katex/package.json"), "utf-8")
).version;

// KaTeX stylesheet / Mermaid are only shipped on posts that actually use them.
function postExtras(htmlContent) {
  let extras = "";
  if (/class="math-(inline|block)"/.test(htmlContent)) {
    extras += `    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@${KATEX_VERSION}/dist/katex.min.css">\n`;
  }
  if (htmlContent.includes('class="mermaid"')) {
    extras += `    <script type="module">
        import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.esm.min.mjs';
        mermaid.initialize({
            startOnLoad: true,
            theme: 'neutral',
            themeVariables: {
                primaryColor: '#f5f5f7',
                primaryTextColor: '#1d1d1f',
                primaryBorderColor: '#1d1d1f',
                lineColor: '#6e6e73'
            }
        });
    </script>\n`;
  }
  return extras;
}

const stripDate = (name) => name.replace(/^\d{4}-\d{2}-\d{2}-/, "");

// [[post-name]] or [[2024-01-01-post-name]] -> link to the real post file (same folder).
function processWikiLinks(markdown, postSlugs) {
  if (!markdown) return "";
  return markdown.replace(/\[\[([^\]]+)\]\]/g, (match, link) => {
    const wanted = stripDate(link.trim());
    const slug = postSlugs.find((s) => s === link.trim()) || postSlugs.find((s) => stripDate(s) === wanted);
    if (!slug) {
      console.warn(`⚠ Wiki link [[${link}]] does not match any post`);
      return wanted;
    }
    return `[${wanted}](./${slug}.html)`;
  });
}

async function processPosts(templates) {
  if (!templates.postTemplate) throw new Error("postTemplate missing");

  const postsOutputDir = path.join(DIST_DIR, "posts");
  await fs.ensureDir(postsOutputDir);

  const postFiles = (await fs.readdir(POSTS_DIR)).filter((f) => f.endsWith(".md"));
  const postSlugs = postFiles.map((f) => f.replace(/\.md$/, ""));
  const posts = [];

  for (const file of postFiles) {
    const filePath = path.join(POSTS_DIR, file);
    const fileContent = await fs.readFile(filePath, "utf-8");
    const { data, content } = matter(fileContent);

    let processedContent = processWikiLinks(content || "", postSlugs);
    processedContent = processMath(processedContent);
    const htmlContent = marked.parse(processedContent);

    const postUrl = `https://apoorv-katiyar.github.io/posts/${file.replace(".md", ".html")}`;
    const body = typeof htmlContent === "string" ? htmlContent : "";

    // Shared header/nav/footer first, then per-post values. CONTENT goes last so
    // anything inside the article can never be mistaken for a template token.
    let html = renderShell(templates.postTemplate, templates, { root: "../", active: "blog.html" });
    const replacements = {
      "{{TITLE_ENC}}": encodeURIComponent(data.title || ""),
      "{{URL_ENC}}": encodeURIComponent(postUrl),
      "{{TITLE}}": escapeHtml(data.title),
      "{{CATEGORY}}": escapeHtml(data.category || "General"),
      "{{DATE_ISO}}": data.date ? new Date(data.date).toISOString().slice(0, 10) : "",
      "{{DATE}}": data.date ? formatDate(data.date) : "",
      "{{READ_TIME}}": escapeHtml(data.readTime || "5 min"),
      "{{TAGS}}": generateTags(data.tags || []),
      "{{DESCRIPTION}}": escapeHtml(data.description),
      "{{URL}}": postUrl,
      "{{EXTRAS}}": postExtras(body),
      "{{CONTENT}}": body,
    };

    for (const [key, value] of Object.entries(replacements)) {
      html = html.split(key).join(value);
    }

    const outputFile = file.replace(".md", ".html");
    await fs.writeFile(path.join(postsOutputDir, outputFile), html);

    posts.push({
      title: data.title,
      date: data.date,
      category: data.category,
      tags: data.tags,
      description: data.description,
      readTime: data.readTime,
      url: `posts/${outputFile}`,
    });
  }

  console.log(`✓ Processed ${posts.length} posts`);
  return posts;
}

function generateTags(tags) {
  return tags
    .map((tag) => `<span class="skill-tag">${escapeHtml(tag)}</span>`)
    .join("\n                        ");
}

async function updateBlogIndex(posts) {
  const blogPath = path.join(DIST_DIR, "blog.html");
  let blogHtml = await fs.readFile(blogPath, "utf-8");
  posts.sort((a, b) => new Date(b.date) - new Date(a.date));

  const blogCards = posts
    .map(
      (post, i) => `
                <article class="blog-card${i === 0 ? " blog-card-featured" : ""}">
                    <div class="blog-card-header">
                        <span class="blog-category">${escapeHtml(post.category || "General")}</span>
                        <time class="blog-date" datetime="${new Date(post.date).toISOString().slice(0, 10)}">${formatDate(post.date)}</time>
                    </div>
                    <h2 class="blog-card-title">
                        <a href="${post.url}">${escapeHtml(post.title)}</a>
                    </h2>
                    <p class="blog-card-excerpt">${escapeHtml(post.description)}</p>
                    <div class="blog-card-footer">
                        <div class="blog-tags">
                            ${(post.tags || [])
                              .map(
                                (tag) => `<span class="skill-tag">${escapeHtml(tag)}</span>`
                              )
                              .join("\n                            ")}
                        </div>
                        <a href="${post.url}" class="read-more">Read More &rarr;</a>
                    </div>
                </article>`
    )
    .join("\n            ");

  blogHtml = blogHtml.replace(
    /<!-- BLOG_POSTS_START -->[\s\S]*<!-- BLOG_POSTS_END -->/,
    `<!-- BLOG_POSTS_START -->\n            ${blogCards}\n            <!-- BLOG_POSTS_END -->`
  );

  await fs.writeFile(blogPath, blogHtml);

  // Keep the home page "Latest articles" tile in sync with real posts.
  const indexPath = path.join(DIST_DIR, "index.html");
  if (await fs.pathExists(indexPath)) {
    let indexHtml = await fs.readFile(indexPath, "utf-8");
    const latest = posts
      .slice(0, 3)
      .map(
        (p) =>
          `<li><a href="${p.url}">${escapeHtml(p.title)}</a><span class="plain-list-meta">${formatDate(p.date)}</span></li>`
      )
      .join("");
    indexHtml = indexHtml.replace(
      /<!-- LATEST_POSTS_START -->[\s\S]*<!-- LATEST_POSTS_END -->/,
      `<!-- LATEST_POSTS_START -->\n              <ul class="plain-list">${latest}</ul>\n              <!-- LATEST_POSTS_END -->`
    );
    await fs.writeFile(indexPath, indexHtml);
  }
  console.log("✓ Updated blog index");
}

function formatDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// Fail the build (instead of shipping a broken page) if a template token was left behind.
async function verifyOutput() {
  const TOKEN = /\{\{(ROOT|HEADER|HEAD_COMMON|NAV|FOOTER|EXTRAS|TITLE|TITLE_ENC|URL|URL_ENC|DATE|DATE_ISO|CATEGORY|TAGS|READ_TIME|DESCRIPTION|CONTENT)\}\}/;
  const problems = [];
  const walk = async (dir) => {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith(".html")) {
        const m = (await fs.readFile(full, "utf-8")).match(TOKEN);
        if (m) problems.push(`${path.relative(DIST_DIR, full)} still contains ${m[0]}`);
      }
    }
  };
  await walk(DIST_DIR);
  if (problems.length) throw new Error("Unresolved template tokens:\n  " + problems.join("\n  "));
  console.log("✓ Verified output");
}

async function build() {
  console.log("🚀 Building...\n");
  try {
    await setupDist();
    await copyAssets();
    const templates = await loadTemplates();
    await copyPages(templates);
    const posts = await processPosts(templates);
    await updateBlogIndex(posts);
    await verifyOutput();
    console.log("\n✅ Build successful!");
  } catch (error) {
    console.error("❌ Build failed:", error.message);
    process.exit(1);
  }
}

build();
