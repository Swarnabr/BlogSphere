// --------------------------------------------------
// UTILITY FUNCTIONS & CUSTOM MARKDOWN PARSER
// --------------------------------------------------

// Calculate read time (avg 200 words per minute)
export function calculateReadTime(text) {
  if (!text) return 0;
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(wordCount / 200));
  return minutes;
}

// Format dates (relative like '2 days ago' or absolute like 'June 12, 2026')
export function formatDate(dateString, type = 'relative') {
  if (!dateString) return '';
  const date = new Date(dateString);
  
  if (type === 'absolute' || isNaN(date.getTime())) {
    return date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  }

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

// Escapes special HTML characters to prevent XSS in raw text
export function escapeHTML(html) {
  return html
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Syntax highlighting engine for code blocks
function highlightCode(code, lang) {
  let escaped = escapeHTML(code);
  
  if (lang === 'js' || lang === 'javascript' || lang === 'json') {
    // Highlight Keywords
    const keywords = /\b(const|let|var|function|return|import|export|default|class|extends|if|else|for|while|do|switch|case|new|try|catch|finally|throw|typeof|instanceof|async|await|this|true|false|null|undefined)\b/g;
    escaped = escaped.replace(keywords, '<span class="token-keyword">$1</span>');

    // Highlight Function calls: name(
    escaped = escaped.replace(/\b([a-zA-Z0-9_]+)(?=\()/g, '<span class="token-function">$1</span>');

    // Highlight Strings (double quotes, single quotes, backticks)
    // Matches: "string", 'string', `string`
    escaped = escaped.replace(/(&quot;[^&]*&quot;)/g, '<span class="token-string">$1</span>');
    escaped = escaped.replace(/(&#039;[^&]*&#039;)/g, '<span class="token-string">$1</span>');
    escaped = escaped.replace(/(`[^`]*`)/g, '<span class="token-string">$1</span>');

    // Highlight Comments: // or /* */ (Simple check for standard line comments)
    escaped = escaped.replace(/(\/\/.*)/g, '<span class="token-comment">$1</span>');
  } else if (lang === 'css') {
    // CSS Selector & values highlighting
    escaped = escaped.replace(/\b([a-zA-Z0-9_-]+)(?=\s*\{)/g, '<span class="token-keyword">$1</span>');
    escaped = escaped.replace(/:([^;]+);/g, ': <span class="token-string">$1</span>;');
    escaped = escaped.replace(/(\/\*.*\*\/)/g, '<span class="token-comment">$1</span>');
  } else if (lang === 'html') {
    // HTML Tag & attribute highlighting
    // Attributes
    escaped = escaped.replace(/\b([a-zA-Z-]+)(?=\s*=\s*&quot;)/g, '<span class="token-function">$1</span>');
    // Tags
    escaped = escaped.replace(/(&lt;\/?[a-zA-Z0-9]+)/g, '<span class="token-keyword">$1</span>');
    escaped = escaped.replace(/(&gt;)/g, '<span class="token-keyword">&gt;</span>');
    escaped = escaped.replace(/(&lt;!--.*--&gt;)/g, '<span class="token-comment">$1</span>');
  }

  return escaped;
}

// Custom Markdown Parser
export function parseMarkdown(md) {
  if (!md) return '';

  const lines = md.split('\n');
  let html = [];
  let inList = false;
  let listType = null; // 'ul' or 'ol'
  let inCodeBlock = false;
  let codeContent = [];
  let codeLang = '';

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // --- CODE BLOCKS SYSTEM ---
    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        // End of code block
        const rawCode = codeContent.join('\n');
        const highlighted = highlightCode(rawCode, codeLang);
        const encodedCode = encodeURIComponent(rawCode);

        html.push(`
          <div class="code-block-wrapper">
            <div class="code-block-header">
              <span>${codeLang || 'code'}</span>
              <button class="code-copy-btn" data-code="${encodedCode}">
                <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.5" fill="none">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
                Copy
              </button>
            </div>
            <pre><code class="language-${codeLang}">${highlighted}</code></pre>
          </div>
        `);

        inCodeBlock = false;
        codeContent = [];
        codeLang = '';
      } else {
        // Start of code block
        inCodeBlock = true;
        codeLang = line.trim().substring(3).toLowerCase();
      }
      continue;
    }

    if (inCodeBlock) {
      codeContent.push(line);
      continue;
    }

    // Close open list tags if meeting a non-list line
    const isUlLine = line.trim().startsWith('* ') || line.trim().startsWith('- ');
    const isOlLine = /^\d+\.\s/.test(line.trim());

    if (inList && !isUlLine && !isOlLine && line.trim() !== '') {
      html.push(`</${listType}>`);
      inList = false;
      listType = null;
    }

    // --- HEADERS ---
    if (line.startsWith('# ')) {
      html.push(`<h1>${parseInline(line.substring(2))}</h1>`);
    } else if (line.startsWith('## ')) {
      html.push(`<h2>${parseInline(line.substring(3))}</h2>`);
    } else if (line.startsWith('### ')) {
      html.push(`<h3>${parseInline(line.substring(4))}</h3>`);
    }
    // --- BLOCKQUOTES ---
    else if (line.trim().startsWith('>')) {
      const quoteText = line.trim().substring(1).trim();
      html.push(`<blockquote>${parseInline(quoteText)}</blockquote>`);
    }
    // --- HORIZONTAL RULE ---
    else if (line.trim() === '---') {
      html.push('<hr class="article-divider">');
    }
    // --- LIST ITEMS ---
    else if (isUlLine) {
      if (!inList || listType !== 'ul') {
        if (inList) html.push(`</${listType}>`);
        html.push('<ul>');
        inList = true;
        listType = 'ul';
      }
      const itemText = line.trim().substring(2);
      html.push(`<li>${parseInline(itemText)}</li>`);
    } else if (isOlLine) {
      if (!inList || listType !== 'ol') {
        if (inList) html.push(`</${listType}>`);
        html.push('<ol>');
        inList = true;
        listType = 'ol';
      }
      const itemText = line.trim().replace(/^\d+\.\s/, '');
      html.push(`<li>${parseInline(itemText)}</li>`);
    }
    // --- EMPTY LINES ---
    else if (line.trim() === '') {
      // Ignore or close open structures
      if (inList) {
        html.push(`</${listType}>`);
        inList = false;
        listType = null;
      }
    }
    // --- PARAGRAPHS ---
    else {
      html.push(`<p>${parseInline(line)}</p>`);
    }
  }

  // Cleanup lists at end of document
  if (inList) {
    html.push(`</${listType}>`);
  }

  return html.join('\n');
}

// Parse inline formats (bold, italic, links, inline code)
function parseInline(text) {
  let escaped = escapeHTML(text);

  // Bold (**bold**)
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  
  // Italic (*italic* or _italic_)
  escaped = escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  escaped = escaped.replace(/_([^_]+)_/g, '<em>$1</em>');

  // Inline Code (`code`)
  escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Links ([text](url))
  // Matches: [Some label](https://google.com)
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  escaped = escaped.replace(linkRegex, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  return escaped;
}
