import React, { useEffect, useRef, useState } from 'react';
import { Code2, Plus, Trash2 } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import { renderInline } from '../utils/markdown';

type BlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet'
  | 'todo'
  | 'quote'
  | 'numbered'
  | 'code'
  | 'divider';

interface NoteBlock {
  type: BlockType;
  text: string;
  checked?: boolean;
  order?: number;
}

function parseLines(source: string): NoteBlock[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const result: NoteBlock[] = [];
  let numCounter = 1;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      numCounter = 1;
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing ```
      result.push({ type: 'code', text: codeLines.join('\n') });
      continue;
    }

    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      numCounter = 1;
      result.push({ type: 'divider', text: '' });
      i++;
      continue;
    }

    const hMatch = /^(#{1,3})\s+(.*)$/.exec(line);
    if (hMatch) {
      numCounter = 1;
      const lvl = hMatch[1].length;
      result.push({
        type: lvl === 1 ? 'h1' : lvl === 2 ? 'h2' : 'h3',
        text: hMatch[2],
      });
      i++;
      continue;
    }

    const todoMatch = /^\s*[-*]\s+\[( |x|X)\]\s*(.*)$/.exec(line);
    if (todoMatch) {
      numCounter = 1;
      result.push({
        type: 'todo',
        checked: todoMatch[1].toLowerCase() === 'x',
        text: todoMatch[2],
      });
      i++;
      continue;
    }

    const bulletMatch = /^\s*[-*]\s+(.*)$/.exec(line);
    if (bulletMatch) {
      numCounter = 1;
      result.push({ type: 'bullet', text: bulletMatch[1] });
      i++;
      continue;
    }

    const quoteMatch = /^\s*>\s?(.*)$/.exec(line);
    if (quoteMatch) {
      numCounter = 1;
      result.push({ type: 'quote', text: quoteMatch[1] });
      i++;
      continue;
    }

    const numMatch = /^\s*(\d+)\.\s+(.*)$/.exec(line);
    if (numMatch) {
      const order = numCounter++;
      result.push({ type: 'numbered', order, text: numMatch[2] });
      i++;
      continue;
    }

    numCounter = 1;
    result.push({ type: 'paragraph', text: line });
    i++;
  }

  return result;
}

function serializeBlocks(blocks: NoteBlock[]): string {
  let numCounter = 1;
  return blocks
    .map((b) => {
      if (b.type === 'code') {
        numCounter = 1;
        return `\`\`\`\n${b.text}\n\`\`\``;
      }
      if (b.type === 'divider') {
        numCounter = 1;
        return '---';
      }
      if (b.type === 'h1') {
        numCounter = 1;
        return `# ${b.text}`;
      }
      if (b.type === 'h2') {
        numCounter = 1;
        return `## ${b.text}`;
      }
      if (b.type === 'h3') {
        numCounter = 1;
        return `### ${b.text}`;
      }
      if (b.type === 'todo') {
        numCounter = 1;
        return `- [${b.checked ? 'x' : ' '}] ${b.text}`;
      }
      if (b.type === 'bullet') {
        numCounter = 1;
        return `- ${b.text}`;
      }
      if (b.type === 'quote') {
        numCounter = 1;
        return `> ${b.text}`;
      }
      if (b.type === 'numbered') {
        return `${numCounter++}. ${b.text}`;
      }
      numCounter = 1;
      return b.text;
    })
    .join('\n');
}

export const LectureNotesPage: React.FC = () => {
  const { config, notesIndex, activeNote, selectNote, createNote, updateActiveNote, deleteNote } =
    usePlanner();

  const activeTT = config.timetables.find((t) => t.id === config.activeTimetableId);
  const courseOptions = activeTT?.courses.map((c) => c.name) || [];

  const [newCourse, setNewCourse] = useState(courseOptions[0] || '일반 강의');
  const [newTitle, setNewTitle] = useState('');
  const [rawMode, setRawMode] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(0);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const pendingFocusRef = useRef<{ idx: number; pos?: number } | null>(null);

  const blocks = activeNote ? parseLines(activeNote.textContent) : [];

  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    pendingFocusRef.current = null;
    const el = inputRefs.current[pending.idx];
    if (el) {
      el.focus();
      if (typeof pending.pos === 'number') {
        el.setSelectionRange(pending.pos, pending.pos);
      }
    }
  });

  const commitBlocks = (nextBlocks: NoteBlock[], focusIdx?: number, focusPos?: number) => {
    if (!activeNote) return;
    if (typeof focusIdx === 'number') {
      setFocusedIdx(focusIdx);
      pendingFocusRef.current = { idx: focusIdx, pos: focusPos };
    }
    updateActiveNote({ textContent: serializeBlocks(nextBlocks) });
  };

  const handleBlockChange = (idx: number, rawValue: string) => {
    const next = [...blocks];
    const current = next[idx];

    // Live Markdown shortcuts right on Space / trigger
    if (current.type === 'paragraph') {
      if (rawValue.startsWith('### ')) {
        next[idx] = { type: 'h3', text: rawValue.slice(4) };
        commitBlocks(next, idx, 0);
        return;
      }
      if (rawValue.startsWith('## ')) {
        next[idx] = { type: 'h2', text: rawValue.slice(3) };
        commitBlocks(next, idx, 0);
        return;
      }
      if (rawValue.startsWith('# ')) {
        next[idx] = { type: 'h1', text: rawValue.slice(2) };
        commitBlocks(next, idx, 0);
        return;
      }
      if (rawValue.startsWith('- [ ] ')) {
        next[idx] = { type: 'todo', checked: false, text: rawValue.slice(6) };
        commitBlocks(next, idx, 0);
        return;
      }
      if (rawValue.startsWith('- [x] ') || rawValue.startsWith('- [X] ')) {
        next[idx] = { type: 'todo', checked: true, text: rawValue.slice(6) };
        commitBlocks(next, idx, 0);
        return;
      }
      if (rawValue.startsWith('- ') || rawValue.startsWith('* ')) {
        next[idx] = { type: 'bullet', text: rawValue.slice(2) };
        commitBlocks(next, idx, 0);
        return;
      }
      if (rawValue.startsWith('> ')) {
        next[idx] = { type: 'quote', text: rawValue.slice(2) };
        commitBlocks(next, idx, 0);
        return;
      }
      if (/^1\.\s/.test(rawValue)) {
        next[idx] = { type: 'numbered', text: rawValue.slice(3) };
        commitBlocks(next, idx, 0);
        return;
      }
      if (rawValue.trim() === '---') {
        next[idx] = { type: 'divider', text: '' };
        next.splice(idx + 1, 0, { type: 'paragraph', text: '' });
        commitBlocks(next, idx + 1, 0);
        return;
      }
      if (rawValue === '``' || rawValue === '```' || rawValue.startsWith('``` ')) {
        next[idx] = { type: 'code', text: rawValue.startsWith('``` ') ? rawValue.slice(4) : '' };
        commitBlocks(next, idx, 0);
        return;
      }
    } else if (current.type === 'bullet' && rawValue.startsWith('[ ] ')) {
      next[idx] = { type: 'todo', checked: false, text: rawValue.slice(4) };
      commitBlocks(next, idx, 0);
      return;
    }

    next[idx] = { ...current, text: rawValue };
    commitBlocks(next);
  };

  const handleBlockKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    const current = blocks[idx];
    const el = e.currentTarget;

    // Mac Cmd+B / Windows Ctrl+B -> 볼드(**텍스트**) 토글/삽입
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      const start = el.selectionStart ?? current.text.length;
      const end = el.selectionEnd ?? current.text.length;
      const selected = current.text.slice(start, end);
      const next = [...blocks];

      if (selected.startsWith('**') && selected.endsWith('**') && selected.length >= 4) {
        const unwrapped = selected.slice(2, -2);
        next[idx] = {
          ...current,
          text: current.text.slice(0, start) + unwrapped + current.text.slice(end),
        };
        commitBlocks(next, idx, start + unwrapped.length);
      } else {
        const inner = selected || '굵게';
        next[idx] = {
          ...current,
          text: current.text.slice(0, start) + `**${inner}**` + current.text.slice(end),
        };
        commitBlocks(next, idx, start + 2 + inner.length);
      }
      return;
    }

    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const next = [...blocks];

      // Empty list/quote exits to normal paragraph
      if (
        (current.type === 'bullet' ||
          current.type === 'todo' ||
          current.type === 'numbered' ||
          current.type === 'quote') &&
        !current.text.trim()
      ) {
        next[idx] = { type: 'paragraph', text: '' };
        commitBlocks(next, idx, 0);
        return;
      }

      const pos = el.selectionStart ?? current.text.length;
      const before = current.text.slice(0, pos);
      const after = current.text.slice(pos);

      next[idx] = { ...current, text: before };
      const nextType: BlockType =
        current.type === 'bullet' ||
        current.type === 'todo' ||
        current.type === 'numbered' ||
        current.type === 'quote'
          ? current.type
          : 'paragraph';

      next.splice(idx + 1, 0, {
        type: nextType,
        checked: nextType === 'todo' ? false : undefined,
        text: after,
      });
      commitBlocks(next, idx + 1, 0);
      return;
    }

    if (e.key === 'Backspace' && el.selectionStart === 0 && el.selectionEnd === 0) {
      e.preventDefault();
      const next = [...blocks];
      if (current.type !== 'paragraph') {
        next[idx] = { type: 'paragraph', text: current.text };
        commitBlocks(next, idx, 0);
        return;
      }
      if (idx > 0) {
        const prev = next[idx - 1];
        if (prev.type === 'divider') {
          next.splice(idx - 1, 1);
          commitBlocks(next, idx - 1, 0);
          return;
        }
        const mergePos = prev.text.length;
        next[idx - 1] = { ...prev, text: prev.text + current.text };
        next.splice(idx, 1);
        commitBlocks(next, idx - 1, mergePos);
      }
      return;
    }

    if (e.key === 'ArrowUp' && idx > 0) {
      e.preventDefault();
      const targetIdx = blocks[idx - 1].type === 'divider' ? Math.max(0, idx - 2) : idx - 1;
      setFocusedIdx(targetIdx);
      pendingFocusRef.current = { idx: targetIdx };
      return;
    }

    if (e.key === 'ArrowDown' && idx < blocks.length - 1) {
      e.preventDefault();
      const targetIdx =
        blocks[idx + 1].type === 'divider' ? Math.min(blocks.length - 1, idx + 2) : idx + 1;
      setFocusedIdx(targetIdx);
      pendingFocusRef.current = { idx: targetIdx };
    }
  };

  const applyBlockShortcut = (type: BlockType) => {
    if (!activeNote) return;
    const idx = focusedIdx !== null && focusedIdx < blocks.length ? focusedIdx : blocks.length - 1;
    const next = [...blocks];
    next[idx] = {
      ...next[idx],
      type,
      checked: type === 'todo' ? false : undefined,
    };
    commitBlocks(next, idx, next[idx].text.length);
  };

  const insertInlineToken = (before: string, after: string, placeholder: string) => {
    if (!activeNote) return;
    const idx = focusedIdx !== null && focusedIdx < blocks.length ? focusedIdx : blocks.length - 1;
    const el = inputRefs.current[idx];
    const next = [...blocks];
    const text = next[idx].text;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const selected = text.slice(start, end) || placeholder;
    next[idx] = {
      ...next[idx],
      text: text.slice(0, start) + before + selected + after + text.slice(end),
    };
    commitBlocks(next, idx, start + before.length + selected.length + after.length);
  };

  const handleWikiLinkClick = (targetTitle: string) => {
    const found = notesIndex.items.find(
      (n) => n.title.trim().toLowerCase() === targetTitle.trim().toLowerCase()
    );
    if (found) {
      selectNote(found.id);
    }
  };

  return (
    <div className="grid-3" style={{ gridTemplateColumns: '280px 1fr' }}>
      {/* 왼쪽: 강의노트 목록 */}
      <section className="card">
        <div className="card-head">
          <h2>강의노트 목록</h2>
          <span className="cnt">{notesIndex.items.length}개</span>
        </div>

        <form
          style={{ display: 'grid', gap: 6, marginBottom: 12 }}
          onSubmit={async (e) => {
            e.preventDefault();
            await createNote(newCourse, newTitle.trim() || '새 강의노트');
            setNewTitle('');
            setFocusedIdx(0);
          }}
        >
          <input
            className="input"
            list="course-suggestions"
            placeholder="과목명"
            value={newCourse}
            onChange={(e) => setNewCourse(e.target.value)}
          />
          <datalist id="course-suggestions">
            {courseOptions.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder="노트 제목"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
            <button className="btn-primary" aria-label="노트 생성">
              <Plus size={16} />
            </button>
          </div>
        </form>

        <div style={{ display: 'grid', gap: 6 }}>
          {notesIndex.items.map((item) => {
            const selected = activeNote?.id === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  selectNote(item.id);
                  setFocusedIdx(0);
                }}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid var(--line)',
                  background: selected ? 'var(--primary-grad)' : 'var(--surface-subtle)',
                  color: selected ? '#fff' : 'var(--ink)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{ fontSize: 11, opacity: 0.85, fontWeight: 600 }}>
                  {item.courseName}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 2 }}>{item.title}</div>
                <div style={{ fontSize: 11, opacity: 0.75, marginTop: 3 }}>
                  {new Date(item.updatedAt).toLocaleDateString()} · 마크다운
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 오른쪽: 단일 옵시디언 라이브 프리뷰 에디터 */}
      <section className="card">
        {!activeNote ? (
          <p className="empty-msg">왼쪽에서 강의노트를 선택하거나 새로 만들어 주세요.</p>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ width: 160, fontWeight: 600 }}
                value={activeNote.courseName}
                onChange={(e) => updateActiveNote({ courseName: e.target.value })}
                placeholder="과목명"
              />
              <input
                className="input"
                style={{ flex: 1, fontWeight: 700, fontSize: 16 }}
                value={activeNote.title}
                onChange={(e) => updateActiveNote({ title: e.target.value })}
                placeholder="강의노트 제목"
              />
              <button
                className="btn-danger"
                onClick={() => {
                  if (confirm('이 강의노트를 삭제할까요?')) deleteNote(activeNote.id);
                }}
                aria-label="노트 삭제"
              >
                <Trash2 size={15} />
              </button>
            </div>

            {/* 단일 툴바 */}
            <div className="md-toolbar">
              <div className="md-cmd-group">
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => applyBlockShortcut('h1')}
                >
                  # 대제목
                </button>
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => applyBlockShortcut('h2')}
                >
                  ## 소제목
                </button>
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => applyBlockShortcut('bullet')}
                >
                  - 목록
                </button>
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => applyBlockShortcut('todo')}
                >
                  - [ ] 체크
                </button>
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => applyBlockShortcut('quote')}
                >
                  &gt; 인용
                </button>
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => insertInlineToken('**', '**', '굵게')}
                >
                  **굵게**
                </button>
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => insertInlineToken('==', '==', '형광펜')}
                >
                  ==형광펜==
                </button>
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => applyBlockShortcut('code')}
                >
                  `` 코드블럭
                </button>
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => insertInlineToken('[[', ']]', '연결할 노트')}
                >
                  [[링크]]
                </button>
                <button
                  type="button"
                  className="md-cmd-btn"
                  onClick={() => insertInlineToken('#', ' ', '핵심')}
                >
                  #태그
                </button>
              </div>

              <button
                type="button"
                className={`pill-btn ${rawMode ? 'primary' : ''}`}
                onClick={() => setRawMode((v) => !v)}
              >
                <Code2 size={13} /> {rawMode ? '라이브 편집' : '원문 보기'}
              </button>
            </div>

            {rawMode ? (
              <textarea
                className="md-editor"
                value={activeNote.textContent}
                onChange={(e) => updateActiveNote({ textContent: e.target.value })}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart ?? 0;
                    const end = el.selectionEnd ?? 0;
                    const sel = el.value.slice(start, end) || '굵게';
                    const nextVal = el.value.slice(0, start) + `**${sel}**` + el.value.slice(end);
                    updateActiveNote({ textContent: nextVal });
                  }
                }}
                placeholder="# 대제목&#10;- 목록&#10;- [ ] 체크박스"
              />
            ) : (
              <div
                className="live-note-surface"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    const lastIdx = Math.max(0, blocks.length - 1);
                    setFocusedIdx(lastIdx);
                    pendingFocusRef.current = { idx: lastIdx };
                  }
                }}
              >
                {blocks.map((block, idx) => {
                  if (block.type === 'code') {
                    return (
                      <div key={idx} className="live-code-block">
                        <div className="live-code-head">
                          <span>CODE BLOCK</span>
                          <button
                            type="button"
                            className="muted"
                            style={{ fontSize: 11 }}
                            onClick={() => {
                              const next = [...blocks];
                              next[idx] = { type: 'paragraph', text: block.text.split('\n')[0] || '' };
                              commitBlocks(next, idx, 0);
                            }}
                          >
                            일반 줄로 변경
                          </button>
                        </div>
                        <textarea
                          className="live-code-textarea"
                          value={block.text}
                          placeholder="코드를 입력하세요..."
                          onChange={(e) => {
                            const next = [...blocks];
                            next[idx] = { ...block, text: e.target.value };
                            commitBlocks(next);
                          }}
                        />
                      </div>
                    );
                  }

                  if (block.type === 'divider') {
                    return (
                      <div
                        key={idx}
                        className="live-divider-row"
                        onClick={() => {
                          const next = [...blocks];
                          next[idx] = { type: 'paragraph', text: '' };
                          commitBlocks(next, idx, 0);
                        }}
                        title="클릭하여 구분선 편집"
                      >
                        <div className="live-divider-line" />
                      </div>
                    );
                  }

                  const isFocused = focusedIdx === idx;
                  const blockCls = [
                    'live-block',
                    `is-${block.type}`,
                    block.type === 'todo' && block.checked ? 'checked' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <div key={idx} className={blockCls}>
                      {block.type === 'bullet' && <span className="live-marker">•</span>}
                      {block.type === 'numbered' && (
                        <span className="live-marker">{block.order}.</span>
                      )}
                      {block.type === 'todo' && (
                        <button
                          type="button"
                          className={`live-todo-check ${block.checked ? 'checked' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = [...blocks];
                            next[idx] = { ...block, checked: !block.checked };
                            commitBlocks(next);
                          }}
                          aria-label="완료 체크"
                        >
                          ✓
                        </button>
                      )}

                      {isFocused ? (
                        <input
                          ref={(el) => {
                            inputRefs.current[idx] = el;
                          }}
                          className="live-input"
                          value={block.text}
                          placeholder={
                            idx === 0 && blocks.length === 1 && !block.text
                              ? '# 대제목, - 목록, - [ ] 체크박스, > 인용 (입력 후 스페이스)'
                              : ''
                          }
                          onChange={(e) => handleBlockChange(idx, e.target.value)}
                          onKeyDown={(e) => handleBlockKeyDown(idx, e)}
                          onBlur={() => setFocusedIdx((cur) => (cur === idx ? null : cur))}
                        />
                      ) : (
                        <div
                          className="live-display"
                          onClick={(e) => {
                            if ((e.target as HTMLElement).closest('.md-wikilink')) return;
                            setFocusedIdx(idx);
                            pendingFocusRef.current = { idx };
                          }}
                        >
                          {block.text ? (
                            renderInline(block.text, { onWikiLinkClick: handleWikiLinkClick })
                          ) : idx === 0 && blocks.length === 1 ? (
                            <span className="muted" style={{ fontSize: 13.5 }}>
                              # 대제목, - 목록, - [ ] 체크박스, &gt; 인용 (입력 후 스페이스)
                            </span>
                          ) : (
                            '\u00A0'
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
