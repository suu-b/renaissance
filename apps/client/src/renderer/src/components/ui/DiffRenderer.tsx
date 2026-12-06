import React, { useMemo } from 'react';
import type { DiffFileStatus } from '@renaissance/shared';
import Typography from './Typography';

type SlateRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  highlight?: boolean;
  code?: boolean;
};

type SlateNodeLike = {
  type?: string;
  align?: string;
  text?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  highlight?: boolean;
  code?: boolean;
  children?: SlateNodeLike[];
};

type NormalizedBlock = {
  type:
    | 'heading1'
    | 'heading2'
    | 'heading3'
    | 'bulleted-list-item'
    | 'numbered-list-item'
    | 'code-block'
    | 'paragraph';
  listIndex?: number;
  align?: string;
  runs: SlateRun[];
  plainText: string;
  signature: string;
};

type WordToken = {
  text: string;
  marks: Omit<SlateRun, 'text'>;
};

type DiffSegment = {
  kind: 'unchanged' | 'added' | 'removed';
  text: string;
  marks: Omit<SlateRun, 'text'>;
};

type DiffBlock =
  | { kind: 'unchanged'; block: NormalizedBlock }
  | { kind: 'added'; block: NormalizedBlock }
  | { kind: 'removed'; block: NormalizedBlock }
  | { kind: 'modified'; before: NormalizedBlock; after: NormalizedBlock; segments: DiffSegment[] };

type TextDiffLine = {
  kind: 'unchanged' | 'added' | 'removed';
  text: string;
};

export type DiffRendererProps = {
  status?: DiffFileStatus;
  filePath?: string;
  beforeContent?: unknown[] | null;
  afterContent?: unknown[] | null;
  beforeText?: string | null;
  afterText?: string | null;
  rawDiff?: string;
  className?: string;
};

function collectRuns(node: SlateNodeLike): SlateRun[] {
  if (typeof node.text === 'string') {
    return [
      {
        text: node.text,
        bold: node.bold,
        italic: node.italic,
        underline: node.underline,
        highlight: node.highlight,
        code: node.code
      }
    ];
  }

  if (!Array.isArray(node.children)) {
    return [];
  }

  return node.children.flatMap(collectRuns);
}

function normalizeSlateNodes(nodes: unknown[] | null | undefined): NormalizedBlock[] {
  if (!Array.isArray(nodes)) return [];

  const result: NormalizedBlock[] = [];

  for (const raw of nodes) {
    if (!raw || typeof raw !== 'object') continue;
    const node = raw as SlateNodeLike;

    if (node.type === 'bulleted-list' || node.type === 'numbered-list') {
      const items = Array.isArray(node.children) ? node.children : [];
      items.forEach((item, index) => {
        const runs = collectRuns(item);
        const plainText = runs.map((r) => r.text).join('');
        const blockType =
          node.type === 'bulleted-list' ? 'bulleted-list-item' : 'numbered-list-item';
        result.push({
          type: blockType,
          listIndex: index + 1,
          align: item.align ?? node.align,
          runs,
          plainText,
          signature: `${blockType}:${JSON.stringify(runs)}`
        });
      });
      continue;
    }

    const runs = collectRuns(node);
    const plainText = runs.map((r) => r.text).join('');
    const blockType: NormalizedBlock['type'] =
      node.type === 'heading1' ||
      node.type === 'heading2' ||
      node.type === 'heading3' ||
      node.type === 'code-block'
        ? node.type
        : 'paragraph';

    result.push({
      type: blockType,
      align: node.align,
      runs,
      plainText,
      signature: `${blockType}:${JSON.stringify(runs)}`
    });
  }

  return result;
}

function isSlateEmpty(blocks: NormalizedBlock[]): boolean {
  return blocks.length === 0 || blocks.every((b) => b.plainText.trim().length === 0);
}

function tokenizeRuns(runs: SlateRun[]): WordToken[] {
  const tokens: WordToken[] = [];
  for (const run of runs) {
    const parts = run.text.split(/(\s+)/).filter((part) => part.length > 0);
    const marks: Omit<SlateRun, 'text'> = {
      bold: run.bold,
      italic: run.italic,
      underline: run.underline,
      highlight: run.highlight,
      code: run.code
    };
    for (const part of parts) {
      tokens.push({ text: part, marks });
    }
  }
  return tokens;
}

function computeLcsOps<T>(
  before: T[],
  after: T[],
  isEqual: (a: T, b: T) => boolean
): Array<{ kind: 'unchanged'; a: T; b: T } | { kind: 'removed'; a: T } | { kind: 'added'; b: T }> {
  const m = before.length;
  const n = after.length;

  // Guard against quadratic memory for abnormally large inputs
  if (m * n > 250000) {
    return [
      ...before.map((a) => ({ kind: 'removed' as const, a })),
      ...after.map((b) => ({ kind: 'added' as const, b }))
    ];
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (isEqual(before[i], after[j])) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const ops: Array<
    { kind: 'unchanged'; a: T; b: T } | { kind: 'removed'; a: T } | { kind: 'added'; b: T }
  > = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (isEqual(before[i], after[j])) {
      ops.push({ kind: 'unchanged', a: before[i], b: after[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ kind: 'removed', a: before[i] });
      i++;
    } else {
      ops.push({ kind: 'added', b: after[j] });
      j++;
    }
  }
  while (i < m) {
    ops.push({ kind: 'removed', a: before[i++] });
  }
  while (j < n) {
    ops.push({ kind: 'added', b: after[j++] });
  }
  return ops;
}

function diffWords(beforeRuns: SlateRun[], afterRuns: SlateRun[]): DiffSegment[] {
  const beforeTokens = tokenizeRuns(beforeRuns);
  const afterTokens = tokenizeRuns(afterRuns);
  const ops = computeLcsOps(beforeTokens, afterTokens, (a, b) => a.text === b.text);

  return ops.map((op) => {
    if (op.kind === 'unchanged') {
      return { kind: 'unchanged', text: op.b.text, marks: op.b.marks };
    }
    if (op.kind === 'removed') {
      return { kind: 'removed', text: op.a.text, marks: op.a.marks };
    }
    return { kind: 'added', text: op.b.text, marks: op.b.marks };
  });
}

function diffSlateBlocks(before: NormalizedBlock[], after: NormalizedBlock[]): DiffBlock[] {
  const ops = computeLcsOps(before, after, (a, b) => a.signature === b.signature);
  const blocks: DiffBlock[] = [];

  let i = 0;
  while (i < ops.length) {
    const current = ops[i];
    if (current.kind === 'unchanged') {
      blocks.push({ kind: 'unchanged', block: current.b });
      i++;
      continue;
    }

    const removedRun: NormalizedBlock[] = [];
    const addedRun: NormalizedBlock[] = [];

    while (i < ops.length && ops[i].kind !== 'unchanged') {
      const item = ops[i];
      if (item.kind === 'removed') removedRun.push(item.a);
      if (item.kind === 'added') addedRun.push(item.b);
      i++;
    }

    const pairCount = Math.min(removedRun.length, addedRun.length);
    for (let k = 0; k < pairCount; k++) {
      const rem = removedRun[k];
      const add = addedRun[k];
      if (rem.plainText.trim() || add.plainText.trim()) {
        blocks.push({
          kind: 'modified',
          before: rem,
          after: add,
          segments: diffWords(rem.runs, add.runs)
        });
      } else {
        blocks.push({ kind: 'removed', block: rem });
        blocks.push({ kind: 'added', block: add });
      }
    }

    for (let k = pairCount; k < removedRun.length; k++) {
      blocks.push({ kind: 'removed', block: removedRun[k] });
    }
    for (let k = pairCount; k < addedRun.length; k++) {
      blocks.push({ kind: 'added', block: addedRun[k] });
    }
  }

  return blocks;
}

function diffPlainText(beforeText: string, afterText: string): TextDiffLine[] {
  const beforeLines = beforeText === '' ? [] : beforeText.split('\n');
  const afterLines = afterText === '' ? [] : afterText.split('\n');
  const ops = computeLcsOps(beforeLines, afterLines, (a, b) => a === b);

  return ops.map((op) => {
    if (op.kind === 'unchanged') return { kind: 'unchanged', text: op.b };
    if (op.kind === 'removed') return { kind: 'removed', text: op.a };
    return { kind: 'added', text: op.b };
  });
}

function parseReadableFallbackDiff(rawDiff: string): TextDiffLine[] {
  const lines = rawDiff.split('\n');
  const parsed: TextDiffLine[] = [];

  for (const line of lines) {
    if (
      line.startsWith('commit ') ||
      line.startsWith('Author:') ||
      line.startsWith('Date:') ||
      line.startsWith('diff --git') ||
      line.startsWith('new file mode') ||
      line.startsWith('deleted file mode') ||
      line.startsWith('index ') ||
      line.startsWith('---') ||
      line.startsWith('+++') ||
      line.startsWith('@@') ||
      line.startsWith('\\ No newline')
    ) {
      continue;
    }

    const kind: TextDiffLine['kind'] = line.startsWith('+')
      ? 'added'
      : line.startsWith('-')
        ? 'removed'
        : 'unchanged';
    const body = kind === 'unchanged' ? line : line.slice(1);
    const trimmed = body.trim();

    if (
      trimmed === '' ||
      trimmed === '[' ||
      trimmed === ']' ||
      trimmed === '],' ||
      trimmed === '{' ||
      trimmed === '}' ||
      trimmed === '},' ||
      trimmed.startsWith('"type":') ||
      trimmed.startsWith('"children":') ||
      trimmed.startsWith('"align":')
    ) {
      continue;
    }

    const textMatch = /^"text":\s*("(?:\\.|[^"\\])*")/.exec(trimmed);
    if (textMatch) {
      try {
        const decoded = JSON.parse(textMatch[1]) as string;
        if (decoded.trim().length > 0) {
          parsed.push({ kind, text: decoded });
        }
      } catch {
        parsed.push({ kind, text: trimmed });
      }
      continue;
    }

    parsed.push({ kind, text: body });
  }

  return parsed;
}

function renderInlineMarks(
  content: React.ReactNode,
  marks: Omit<SlateRun, 'text'>
): React.ReactNode {
  let node = content;
  if (marks.bold) node = <strong className="font-bold">{node}</strong>;
  if (marks.italic) node = <em className="italic">{node}</em>;
  if (marks.underline) node = <u className="underline">{node}</u>;
  if (marks.highlight) {
    node = <mark className="bg-primary/30 text-foreground px-0.5 rounded">{node}</mark>;
  }
  if (marks.code) {
    node = (
      <code className="bg-foreground/[0.05] font-mono text-xs px-1.5 py-0.5 rounded">{node}</code>
    );
  }
  return node;
}

function getAlignClass(align?: string): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  if (align === 'justify') return 'text-justify';
  return '';
}

function getBlockWrapperClasses(kind: DiffBlock['kind']): string {
  switch (kind) {
    case 'added':
      return 'bg-emerald-500/[0.07] px-4 py-2.5 rounded-md';
    case 'removed':
      return 'bg-red-500/[0.07] px-4 py-2.5 rounded-md text-foreground/60 line-through';
    case 'modified':
      return 'bg-primary/[0.08] px-4 py-2.5 rounded-md';
    case 'unchanged':
    default:
      return 'px-4 py-1 text-foreground/70';
  }
}

function renderBlockElement(
  block: NormalizedBlock,
  children: React.ReactNode,
  kind: DiffBlock['kind']
): React.JSX.Element {
  const alignClass = getAlignClass(block.align);
  const wrapperClass = getBlockWrapperClasses(kind);

  switch (block.type) {
    case 'heading1':
      return (
        <h1 className={`text-2xl font-bold my-2 tracking-tight ${alignClass} ${wrapperClass}`}>
          {children}
        </h1>
      );
    case 'heading2':
      return (
        <h2 className={`text-xl font-bold my-1.5 tracking-tight ${alignClass} ${wrapperClass}`}>
          {children}
        </h2>
      );
    case 'heading3':
      return (
        <h3 className={`text-lg font-semibold my-1.5 tracking-tight ${alignClass} ${wrapperClass}`}>
          {children}
        </h3>
      );
    case 'bulleted-list-item':
      return (
        <div className={`flex items-start gap-2 my-1 text-sm leading-relaxed ${wrapperClass}`}>
          <span aria-hidden="true" className="select-none text-foreground/50">
            •
          </span>
          <div className={`flex-1 min-w-0 ${alignClass}`}>{children}</div>
        </div>
      );
    case 'numbered-list-item':
      return (
        <div className={`flex items-start gap-2 my-1 text-sm leading-relaxed ${wrapperClass}`}>
          <span aria-hidden="true" className="select-none text-foreground/50 font-medium">
            {block.listIndex ?? 1}.
          </span>
          <div className={`flex-1 min-w-0 ${alignClass}`}>{children}</div>
        </div>
      );
    case 'code-block':
      return (
        <pre
          className={`bg-foreground/[0.04] font-mono p-4 rounded-md my-2 overflow-x-auto text-xs ${wrapperClass}`}
        >
          <code>{children}</code>
        </pre>
      );
    case 'paragraph':
    default:
      return (
        <p className={`text-sm my-1 leading-relaxed ${alignClass} ${wrapperClass}`}>{children}</p>
      );
  }
}

/**
 * Renders chapter or project diffs in a clean, writer-friendly format without Git or JSON boilerplate.
 */
export default function DiffRenderer({
  status,
  beforeContent,
  afterContent,
  beforeText,
  afterText,
  rawDiff,
  className
}: DiffRendererProps): React.JSX.Element {
  const slateDiff = useMemo(() => {
    const hasStructuredSlate = beforeContent !== undefined || afterContent !== undefined;
    if (!hasStructuredSlate || (beforeContent === null && afterContent === null)) {
      return null;
    }

    const beforeBlocks = normalizeSlateNodes(beforeContent);
    const afterBlocks = normalizeSlateNodes(afterContent);

    if (status === 'added' && isSlateEmpty(afterBlocks)) {
      return { emptyMessage: 'Chapter created (empty)', blocks: [] as DiffBlock[] };
    }
    if (status === 'deleted' && isSlateEmpty(beforeBlocks)) {
      return { emptyMessage: 'Empty chapter deleted', blocks: [] as DiffBlock[] };
    }
    if (isSlateEmpty(beforeBlocks) && isSlateEmpty(afterBlocks)) {
      return { emptyMessage: 'No content changes', blocks: [] as DiffBlock[] };
    }

    return {
      emptyMessage: null,
      blocks: diffSlateBlocks(beforeBlocks, afterBlocks)
    };
  }, [beforeContent, afterContent, status]);

  const textLines = useMemo(() => {
    if (slateDiff !== null) return null;

    if (beforeText !== undefined || afterText !== undefined) {
      if (beforeText !== null || afterText !== null) {
        return diffPlainText(beforeText ?? '', afterText ?? '');
      }
    }

    if (rawDiff) {
      return parseReadableFallbackDiff(rawDiff);
    }

    return [];
  }, [slateDiff, beforeText, afterText, rawDiff]);

  if (slateDiff) {
    if (slateDiff.emptyMessage) {
      return (
        <Typography
          variant="muted"
          className={`text-sm italic text-foreground/55 ${className ?? ''}`}
        >
          {slateDiff.emptyMessage}
        </Typography>
      );
    }

    return (
      <div className={`space-y-3 ${className ?? ''}`}>
        {slateDiff.blocks.map((entry, idx) => {
          if (entry.kind === 'modified') {
            return (
              <React.Fragment key={idx}>
                {renderBlockElement(
                  entry.after,
                  entry.segments.map((seg, segIdx) => {
                    const marked = renderInlineMarks(seg.text, seg.marks);
                    if (seg.kind === 'removed') {
                      return (
                        <del
                          key={segIdx}
                          className="bg-red-500/12 text-red-700 line-through rounded-xs px-0.5"
                        >
                          {marked}
                        </del>
                      );
                    }
                    if (seg.kind === 'added') {
                      return (
                        <ins
                          key={segIdx}
                          className="no-underline bg-emerald-500/15 text-emerald-800 rounded-xs px-0.5"
                        >
                          {marked}
                        </ins>
                      );
                    }
                    return <React.Fragment key={segIdx}>{marked}</React.Fragment>;
                  }),
                  'modified'
                )}
              </React.Fragment>
            );
          }

          const isEmptyBlock = entry.block.plainText.trim().length === 0;
          if (isEmptyBlock) {
            return <div key={idx} className="h-2" aria-hidden="true" />;
          }

          return (
            <React.Fragment key={idx}>
              {renderBlockElement(
                entry.block,
                entry.block.runs.map((run, rIdx) => (
                  <React.Fragment key={rIdx}>
                    {renderInlineMarks(run.text, {
                      bold: run.bold,
                      italic: run.italic,
                      underline: run.underline,
                      highlight: run.highlight,
                      code: run.code
                    })}
                  </React.Fragment>
                )),
                entry.kind
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  if (!textLines || textLines.length === 0) {
    return (
      <Typography
        variant="muted"
        className={`text-sm italic text-foreground/55 ${className ?? ''}`}
      >
        {status === 'added'
          ? 'Chapter created (empty)'
          : status === 'deleted'
            ? 'Empty chapter deleted'
            : 'No readable changes to display'}
      </Typography>
    );
  }

  return (
    <div className={`space-y-2.5 text-sm leading-relaxed ${className ?? ''}`}>
      {textLines.map((line, idx) => (
        <div
          key={idx}
          className={
            line.kind === 'added'
              ? 'bg-emerald-500/[0.07] px-4 py-2 text-foreground rounded-md'
              : line.kind === 'removed'
                ? 'bg-red-500/[0.07] px-4 py-2 text-foreground/60 line-through rounded-md'
                : 'px-4 py-1 text-foreground/70'
          }
        >
          {line.text || '\u00A0'}
        </div>
      ))}
    </div>
  );
}
