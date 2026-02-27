import { isKnownTag } from "../constants/taxonomy";

export interface ParsedAnnotation {
  tag: string;
  body: string;
  line: number;
  commentStyle: "jsdoc" | "line";
}

interface ParserState {
  annotations: ParsedAnnotation[];
  inJsdoc: boolean;
  currentAnnotation: ParsedAnnotation | null;
}

/**
 * Extract annotations from JSDoc blocks and line comments.
 *
 * Only tags that exist in the taxonomy are matched — unknown tags are skipped.
 * Pure function with no VSCode dependency.
 */
export function parseAnnotations(text: string): ParsedAnnotation[] {
  const lines = text.split("\n");
  const state: ParserState = { annotations: [], inJsdoc: false, currentAnnotation: null };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (!state.inJsdoc && trimmed.startsWith("/**")) {
      handleJsdocOpen(state, trimmed, i);
    } else if (state.inJsdoc) {
      handleJsdocContent(state, trimmed, i);
    } else {
      handleLineComment(state, trimmed, i);
    }
  }

  flushAnnotation(state);
  return state.annotations;
}

function handleJsdocOpen(state: ParserState, trimmed: string, line: number): void {
  state.inJsdoc = true;

  const tagMatch = extractTagFromJsdocLine(trimmed);
  if (tagMatch) {
    pushTagMatch(state, tagMatch, line);
  }

  if (trimmed.endsWith("*/") && trimmed !== "/**") {
    state.inJsdoc = false;
    flushAnnotation(state);
  }
}

function handleJsdocContent(state: ParserState, trimmed: string, line: number): void {
  if (trimmed.endsWith("*/")) {
    handleJsdocClose(state, trimmed, line);
    return;
  }

  const tagMatch = extractTagFromJsdocLine(trimmed);
  if (tagMatch) {
    pushTagMatch(state, tagMatch, line);
  } else if (state.currentAnnotation) {
    appendContinuation(state, trimmed.replace(/^\*\s?/, "").trim());
  }
}

function handleJsdocClose(state: ParserState, trimmed: string, line: number): void {
  const closingContent = trimmed
    .replace(/\*\/\s*$/, "")
    .replace(/^\*\s?/, "")
    .trim();

  if (closingContent) {
    const tagMatch = extractTagFromJsdocLine(`* ${closingContent}`);
    if (tagMatch) {
      pushTagMatch(state, tagMatch, line);
    } else if (state.currentAnnotation) {
      state.currentAnnotation.body = appendBody(state.currentAnnotation.body, closingContent);
    }
  }

  state.inJsdoc = false;
  flushAnnotation(state);
}

function handleLineComment(state: ParserState, trimmed: string, line: number): void {
  const match = trimmed.match(/^\/\/\s*@([\w-]+)\s*(.*)/);
  if (!match) {
    return;
  }

  const [, tag, body] = match;
  if (isKnownTag(tag)) {
    state.annotations.push({ tag, body: body.trim(), line, commentStyle: "line" });
  }
}

function pushTagMatch(
  state: ParserState,
  tagMatch: { tag: string; body: string },
  line: number,
): void {
  flushAnnotation(state);
  state.currentAnnotation = {
    tag: tagMatch.tag,
    body: tagMatch.body,
    line,
    commentStyle: "jsdoc",
  };
}

function appendContinuation(state: ParserState, text: string): void {
  if (text && state.currentAnnotation) {
    state.currentAnnotation.body = appendBody(state.currentAnnotation.body, text);
  }
}

function flushAnnotation(state: ParserState): void {
  if (state.currentAnnotation) {
    state.annotations.push(state.currentAnnotation);
    state.currentAnnotation = null;
  }
}

function extractTagFromJsdocLine(line: string): { tag: string; body: string } | null {
  const content = line
    .replace(/^\/?\*+\s?/, "")
    .replace(/\*\/\s*$/, "")
    .trim();
  const match = content.match(/^@([\w-]+)\s*(.*)/);
  if (!match) {
    return null;
  }

  const [, tag, body] = match;
  if (!isKnownTag(tag)) {
    return null;
  }

  return { tag, body: body.trim() };
}

function appendBody(existing: string, addition: string): string {
  if (!existing) {
    return addition;
  }
  return `${existing} ${addition}`;
}
