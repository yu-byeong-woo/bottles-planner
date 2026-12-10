import React from 'react';

export interface MarkdownOptions {
  onWikiLinkClick?: (title: string) => void;
}

/**
 * Safely parses inline markdown tokens into React nodes (no dangerouslySetInnerHTML).
 */
export function renderInline(text: string, opts?: MarkdownOptions): React.ReactNode[] {
  const tokenRegex =
    /(\[\[([^\]]+)\]\]|\*\*([^*]+)\*\*|==([^=]+)==|~~([^~]+)~~|`([^`]+)`|\*([^*]+)\*|(?:^|\s)(#[가-힣a-zA-Z0-9_-]+))/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    const full = match[0];
    let matchStart = match.index;

    // Preserve leading whitespace before #tag
    if (match[8] && full.startsWith(' ')) {
      matchStart += 1;
    }

    if (matchStart > lastIndex) {
      nodes.push(text.slice(lastIndex, matchStart));
    }

    if (match[2]) {
      const target = match[2].trim();
      nodes.push(
        <button
          key={`wl-${key++}`}
          type="button"
          className="md-wikilink"
          onClick={() => opts?.onWikiLinkClick?.(target)}
          title={`노트 이동: ${target}`}
        >
          [[{target}]]
        </button>
      );
    } else if (match[3]) {
      nodes.push(<strong key={`b-${key++}`}>{match[3]}</strong>);
    } else if (match[4]) {
      nodes.push(
        <mark key={`m-${key++}`} className="md-mark">
          {match[4]}
        </mark>
      );
    } else if (match[5]) {
      nodes.push(<del key={`d-${key++}`}>{match[5]}</del>);
    } else if (match[6]) {
      nodes.push(
        <code key={`c-${key++}`} className="md-inline-code">
          {match[6]}
        </code>
      );
    } else if (match[7]) {
      nodes.push(<em key={`i-${key++}`}>{match[7]}</em>);
    } else if (match[8]) {
      nodes.push(
        <span key={`tag-${key++}`} className="md-tag">
          {match[8]}
        </span>
      );
    }

    lastIndex = match.index + full.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

/**
 * Renders Obsidian-flavored Markdown into safe React elements.
 */
export function renderMarkdown(source: string, opts?: MarkdownOptions): React.ReactNode {
  if (!source.trim()) {
    return (
      <p className="muted" style={{ fontSize: 13.5 }}>
        여기에 마크다운 미리보기가 표시됩니다. (예: <code># 제목</code>,{' '}
        <code>**굵게**</code>, <code>==형광펜==</code>, <code>- [ ] 체크리스트</code>)
      </p>
    );
  }

  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block ```
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      elements.push(
        <pre key={`pre-${key++}`} className="md-code-block">
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      elements.push(<hr key={`hr-${key++}`} className="md-hr" />);
      i++;
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInline(headingMatch[2], opts);
      if (level === 1) {
        elements.push(
          <h1 key={`h-${key++}`} className="md-h1">
            {content}
          </h1>
        );
      } else if (level === 2) {
        elements.push(
          <h2 key={`h-${key++}`} className="md-h2">
            {content}
          </h2>
        );
      } else {
        elements.push(
          <h3 key={`h-${key++}`} className="md-h3">
            {content}
          </h3>
        );
      }
      i++;
      continue;
    }

    // Blockquote (> ...)
    if (line.trimStart().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      elements.push(
        <blockquote key={`bq-${key++}`} className="md-quote">
          {quoteLines.map((ql, idx) => (
            <div key={idx}>{renderInline(ql, opts)}</div>
          ))}
        </blockquote>
      );
      continue;
    }

    // Unordered list / Task list (- [ ] / - [x] / - / *)
    if (/^\s*[-*]\s+/.test(line)) {
      const listItems: React.ReactNode[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const raw = lines[i].replace(/^\s*[-*]\s+/, '');
        const taskMatch = /^\[( |x|X)\]\s+(.*)$/.exec(raw);
        if (taskMatch) {
          const checked = taskMatch[1].toLowerCase() === 'x';
          listItems.push(
            <li key={`li-${key++}`} className="md-task-item">
              <span className={`md-task-box ${checked ? 'checked' : ''}`}>
                {checked ? '✓' : ''}
              </span>
              <span className={checked ? 'md-task-done' : ''}>
                {renderInline(taskMatch[2], opts)}
              </span>
            </li>
          );
        } else {
          listItems.push(<li key={`li-${key++}`}>{renderInline(raw, opts)}</li>);
        }
        i++;
      }
      elements.push(
        <ul key={`ul-${key++}`} className="md-ul">
          {listItems}
        </ul>
      );
      continue;
    }

    // Ordered list (1. ...)
    if (/^\s*\d+\.\s+/.test(line)) {
      const listItems: React.ReactNode[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const raw = lines[i].replace(/^\s*\d+\.\s+/, '');
        listItems.push(<li key={`oli-${key++}`}>{renderInline(raw, opts)}</li>);
        i++;
      }
      elements.push(
        <ol key={`ol-${key++}`} className="md-ol">
          {listItems}
        </ol>
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Paragraph
    elements.push(
      <p key={`p-${key++}`} className="md-p">
        {renderInline(line, opts)}
      </p>
    );
    i++;
  }

  return <>{elements}</>;
}
