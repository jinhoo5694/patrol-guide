/// <reference types="node" />
/**
 * 콘텐츠 검사·빌드 스크립트.
 *
 *   npm run content
 *
 * content/ 폴더를 읽어 규칙을 검사하고, 통과하면
 * dist/content/content.json 과 dist/content/manifest.json 을 만듭니다.
 * 오류가 하나라도 있으면 아무것도 만들지 않고 종료 코드 1로 끝납니다.
 */
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import {
  CATEGORY_KEYS,
  EXAMPLE_MARKER,
  MIN_APP_VERSION,
  SCHEMA_VERSION,
  SITUATION_KEYS,
  SITUATION_SECTIONS,
  UPDATE_KEYS,
  UPDATE_LEVELS,
  UPDATE_SECTIONS,
  type Category,
  type ContentBundle,
  type FormRef,
  type Notice,
  type SectionRule,
  type Situation,
  type Update,
  type UpdateLevel,
} from './schema';

const ROOT = path.resolve(__dirname, '..', '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const CATEGORIES_DIR = path.join(CONTENT_DIR, 'categories');
const UPDATES_DIR = path.join(CONTENT_DIR, 'updates');
const ASSETS_DIR = path.join(CONTENT_DIR, 'assets');
const FORMS_DIR = path.join(ASSETS_DIR, 'forms');
const OUT_DIR = path.join(ROOT, 'dist', 'content');

// ───────────────────────── 문제 기록 ─────────────────────────

interface Issue {
  file: string;
  line?: number;
  message: string;
  fix?: string;
}

const errors: Issue[] = [];
const warnings: Issue[] = [];

function rel(absPath: string): string {
  return path.relative(ROOT, absPath).split(path.sep).join('/');
}

function error(file: string, line: number | undefined, message: string, fix: string) {
  errors.push({file: rel(file), line, message, fix});
}

function warn(file: string, line: number | undefined, message: string, fix?: string) {
  warnings.push({file: rel(file), line, message, fix});
}

function printIssues(label: string, list: Issue[]) {
  for (const issue of list) {
    const where = issue.line ? `${issue.file}:${issue.line}` : issue.file;
    console.log(`[${label}] ${where}`);
    console.log(`  문제: ${issue.message}`);
    if (issue.fix) {
      console.log(`  고치는 법: ${issue.fix}`);
    }
  }
}

// ───────────────────────── 파일 읽기 ─────────────────────────

interface Section {
  title: string;
  line: number;
  body: string;
}

interface ParsedFile {
  absPath: string;
  raw: string;
  data: Record<string, unknown>;
  /** front matter 키 → 줄 번호 */
  keyLines: Record<string, number>;
  /** 본문이 시작되는 줄 번호 */
  bodyStartLine: number;
  bodyLines: string[];
}

function readMarkdown(absPath: string): ParsedFile | null {
  const raw = fs
    .readFileSync(absPath, 'utf8')
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n');
  const lines = raw.split('\n');

  if (lines[0] !== '---') {
    error(
      absPath,
      1,
      'front matter가 없습니다.',
      '파일 첫 줄을 "---"로 시작하고, 항목을 적은 뒤 다시 "---" 줄로 닫으세요.',
    );
    return null;
  }
  const closeIdx = lines.indexOf('---', 1);
  if (closeIdx === -1) {
    error(
      absPath,
      1,
      'front matter가 닫히지 않았습니다.',
      'front matter 마지막에 "---" 한 줄을 추가하세요.',
    );
    return null;
  }

  let data: Record<string, unknown>;
  try {
    // 캐시를 피하려고 빈 옵션 객체를 넘깁니다.
    data = matter(raw, {}).data as Record<string, unknown>;
  } catch (e) {
    const mark = (e as {mark?: {line?: number}}).mark;
    const line = mark?.line !== undefined ? mark.line + 2 : undefined;
    error(
      absPath,
      line,
      `front matter 형식이 잘못되었습니다. (${(e as Error).message.split('\n')[0]})`,
      '콜론(:) 뒤에 한 칸 띄웠는지, 따옴표가 짝이 맞는지, 들여쓰기가 맞는지 확인하세요.',
    );
    return null;
  }

  const keyLines: Record<string, number> = {};
  for (let i = 1; i < closeIdx; i++) {
    const m = /^([A-Za-z_][\w-]*)\s*:/.exec(lines[i]);
    if (m && !(m[1] in keyLines)) {
      keyLines[m[1]] = i + 1;
    }
  }

  return {
    absPath,
    raw,
    data: data ?? {},
    keyLines,
    bodyStartLine: closeIdx + 2,
    bodyLines: lines.slice(closeIdx + 1),
  };
}

/** "## 제목" 단위로 본문을 나눕니다. 코드 블록 안의 ## 는 무시합니다. */
function splitSections(file: ParsedFile): {intro: string; introLine: number; sections: Section[]} {
  const sections: Section[] = [];
  const intro: string[] = [];
  let introLine = 0;
  let current: {title: string; line: number; lines: string[]} | null = null;
  let inFence = false;

  file.bodyLines.forEach((text, i) => {
    const lineNo = file.bodyStartLine + i;
    if (/^\s*(```|~~~)/.test(text)) {
      inFence = !inFence;
    }
    const m = inFence ? null : /^##\s+(.+?)\s*#*\s*$/.exec(text);
    if (m && !text.startsWith('###')) {
      if (current) {
        sections.push({title: current.title, line: current.line, body: current.lines.join('\n').trim()});
      }
      current = {title: m[1], line: lineNo, lines: []};
    } else if (current) {
      current.lines.push(text);
    } else {
      if (text.trim() && !introLine) {
        introLine = lineNo;
      }
      intro.push(text);
    }
  });
  if (current) {
    const c = current as {title: string; line: number; lines: string[]};
    sections.push({title: c.title, line: c.line, body: c.lines.join('\n').trim()});
  }
  return {intro: intro.join('\n').trim(), introLine, sections};
}

// ───────────────────────── 값 검사 도우미 ─────────────────────────

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) {
    return false;
  }
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** 오늘 날짜 (한국 시간 기준, YYYY-MM-DD) */
function todayKST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function checkUnknownKeys(file: ParsedFile, allowed: string[]) {
  for (const key of Object.keys(file.data)) {
    if (!allowed.includes(key)) {
      warn(
        file.absPath,
        file.keyLines[key],
        `알 수 없는 front matter 항목 "${key}"는 무시됩니다.`,
        `오타인지 확인하세요. 쓸 수 있는 항목: ${allowed.join(', ')}`,
      );
    }
  }
}

function reqString(file: ParsedFile, key: string, example: string): string {
  const v = file.data[key];
  if (v === undefined || v === null || v === '') {
    error(
      file.absPath,
      file.keyLines[key] ?? 1,
      `필수 항목 "${key}"가 없거나 비어 있습니다.`,
      `front matter에 ${key}: ${example} 형식으로 추가하세요.`,
    );
    return '';
  }
  if (typeof v !== 'string' && typeof v !== 'number') {
    error(
      file.absPath,
      file.keyLines[key],
      `"${key}"는 글자여야 합니다.`,
      `${key}: ${example} 처럼 한 줄 글자로 적으세요.`,
    );
    return '';
  }
  return String(v);
}

function dateValue(file: ParsedFile, key: string, required: boolean): string | null {
  const v = file.data[key];
  if (v === undefined || v === null || v === '') {
    if (required) {
      error(
        file.absPath,
        file.keyLines[key] ?? 1,
        `필수 날짜 항목 "${key}"가 없습니다.`,
        `front matter에 ${key}: 2026-01-31 형식으로 추가하세요.`,
      );
    }
    return null;
  }
  // 따옴표 없이 쓴 날짜는 YAML이 Date로 읽으면서 2026-02-30 같은 값을 3월로 넘겨 버리므로,
  // 원문 줄에서 직접 값을 읽습니다.
  const lineNo = file.keyLines[key];
  const rawLine = lineNo ? file.raw.split('\n')[lineNo - 1] : undefined;
  const rawValue = rawLine
    ?.slice(rawLine.indexOf(':') + 1)
    .replace(/\s+#.*$/, '')
    .trim()
    .replace(/^(['"])(.*)\1$/, '$2');
  const s = rawValue || String(v);
  if (!isValidDate(s)) {
    error(
      file.absPath,
      file.keyLines[key],
      `"${key}" 날짜 "${s}"의 형식이 잘못되었습니다.`,
      'YYYY-MM-DD 형식의 실제 있는 날짜로 적으세요. 예: 2026-01-31',
    );
    return null;
  }
  return s;
}

function stringList(file: ParsedFile, key: string, example: string): string[] {
  const v = file.data[key];
  if (v === undefined || v === null) {
    return [];
  }
  if (!Array.isArray(v) || v.some(x => typeof x !== 'string' || !x.trim())) {
    error(
      file.absPath,
      file.keyLines[key],
      `"${key}"는 글자 목록이어야 합니다.`,
      `${key}: ${example} 형식으로 적으세요.`,
    );
    return [];
  }
  return v as string[];
}

function checkSections(
  file: ParsedFile,
  rules: SectionRule[],
): {sections: Record<string, string>; byTitle: Record<string, Section>} {
  const {intro, introLine, sections} = splitSections(file);
  const allowed = rules.map(r => r.title);
  const byTitle: Record<string, Section> = {};
  const out: Record<string, string> = {};

  if (intro) {
    error(
      file.absPath,
      introLine,
      '첫 번째 "## 섹션 제목" 앞에 본문이 있습니다.',
      `내용을 알맞은 섹션(${allowed.join(', ')}) 아래로 옮기세요.`,
    );
  }

  for (const s of sections) {
    const rule = rules.find(r => r.title === s.title);
    if (!rule) {
      error(
        file.absPath,
        s.line,
        `허용되지 않은 섹션 제목 "## ${s.title}"입니다.`,
        `섹션 제목은 다음 중 하나여야 합니다: ${allowed.map(t => `"## ${t}"`).join(', ')}. 띄어쓰기도 똑같이 맞추세요. 작은 제목이 필요하면 "### "를 쓰세요.`,
      );
      continue;
    }
    if (byTitle[s.title]) {
      error(
        file.absPath,
        s.line,
        `"## ${s.title}" 섹션이 두 번 나옵니다. (처음: ${byTitle[s.title].line}번째 줄)`,
        '두 섹션의 내용을 하나로 합치세요.',
      );
      continue;
    }
    byTitle[s.title] = s;
    out[rule.key] = s.body;
    if (!s.body) {
      if (rule.required) {
        error(file.absPath, s.line, `필수 섹션 "## ${s.title}"이 비어 있습니다.`, '섹션 아래에 내용을 적으세요.');
      } else {
        warn(file.absPath, s.line, `"## ${s.title}" 섹션이 비어 있습니다.`, '내용을 적거나 섹션을 지우세요.');
      }
    }
  }

  for (const r of rules) {
    if (r.required && !byTitle[r.title]) {
      error(
        file.absPath,
        file.bodyStartLine,
        `필수 섹션 "## ${r.title}"이 없습니다.`,
        `본문에 "## ${r.title}" 줄을 만들고 그 아래에 내용을 적으세요.`,
      );
    }
  }
  return {sections: out, byTitle};
}

const NOTICE_RE = /^>\s*\*\*(.+?)\*\*\s*[:：]\s*(.+)$/;

function parseNotices(file: ParsedFile, section: Section | undefined): Notice[] {
  if (!section) {
    return [];
  }
  const notices: Notice[] = [];
  section.body.split('\n').forEach((text, i) => {
    if (!text.trim()) {
      return;
    }
    const m = NOTICE_RE.exec(text.trim());
    if (!m) {
      error(
        file.absPath,
        section.line + 1 + i + countLeadingBlank(file, section.line),
        '고지 멘트 형식이 잘못되었습니다.',
        '한 줄에 하나씩 > **대상에게**: 멘트 형식으로 적으세요. 예: > **피의자에게**: ...',
      );
      return;
    }
    notices.push({target: m[1].trim(), text: m[2].trim()});
  });
  return notices;
}

/** 섹션 제목 바로 뒤의 빈 줄 수 (줄 번호 보정용) */
function countLeadingBlank(file: ParsedFile, headingLine: number): number {
  let n = 0;
  for (let i = headingLine - file.bodyStartLine + 1; i < file.bodyLines.length; i++) {
    if (file.bodyLines[i].trim()) {
      break;
    }
    n++;
  }
  return n;
}

function checkExampleMarker(file: ParsedFile) {
  const idx = file.raw.split('\n').findIndex(l => l.includes(EXAMPLE_MARKER));
  if (idx !== -1) {
    warn(
      file.absPath,
      idx + 1,
      `"${EXAMPLE_MARKER}" 표시가 남아 있습니다.`,
      '예시 내용을 실제 내용으로 바꾸거나 파일을 지우세요.',
    );
  }
}

// ───────────────────────── id 중복 ─────────────────────────

const seenIds = new Map<string, {file: string; line?: number}>();
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

function registerId(file: ParsedFile, id: string) {
  if (!id) {
    return;
  }
  const line = file.keyLines.id;
  if (!ID_RE.test(id)) {
    error(
      file.absPath,
      line,
      `id "${id}"에 쓸 수 없는 글자가 있습니다.`,
      '영문 소문자, 숫자, 하이픈(-)만 쓰세요. 예: drunk-driving-check',
    );
  }
  const prev = seenIds.get(id);
  if (prev) {
    error(
      file.absPath,
      line,
      `id "${id}"가 이미 ${prev.file}${prev.line ? `:${prev.line}` : ''}에서 쓰이고 있습니다.`,
      '모든 카테고리·상황·소식의 id는 서로 달라야 합니다. 다른 id로 바꾸세요. 한 번 배포한 id는 바꾸지 않는 것이 좋습니다.',
    );
  } else {
    seenIds.set(id, {file: rel(file.absPath), line});
  }
}

// ───────────────────────── 카테고리·상황 ─────────────────────────

function listDir(dir: string): fs.Dirent[] {
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs
    .readdirSync(dir, {withFileTypes: true})
    .filter(d => !d.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

function readCategory(dirAbs: string): Category | null {
  const catFile = path.join(dirAbs, '_category.md');
  if (!fs.existsSync(catFile)) {
    error(
      dirAbs,
      undefined,
      '카테고리 폴더에 _category.md 파일이 없습니다.',
      '다른 카테고리의 _category.md를 복사해 id, title, summary, order를 고치세요.',
    );
    return null;
  }
  const f = readMarkdown(catFile);
  if (!f) {
    return null;
  }
  checkUnknownKeys(f, CATEGORY_KEYS);
  checkExampleMarker(f);
  const id = reqString(f, 'id', 'traffic');
  registerId(f, id);
  const title = reqString(f, 'title', '"교통"');
  const summary = typeof f.data.summary === 'string' ? f.data.summary : '';
  let order = 0;
  if (f.data.order !== undefined) {
    if (typeof f.data.order !== 'number' || !Number.isInteger(f.data.order)) {
      error(f.absPath, f.keyLines.order, '"order"는 정수여야 합니다.', 'order: 1 처럼 숫자만 적으세요.');
    } else {
      order = f.data.order;
    }
  }

  const situations: Situation[] = [];
  for (const ent of listDir(dirAbs)) {
    const abs = path.join(dirAbs, ent.name);
    if (ent.name === '_category.md') {
      continue;
    }
    if (ent.isDirectory()) {
      warn(abs, undefined, '카테고리 안의 하위 폴더는 읽지 않습니다.', '상황 파일은 카테고리 폴더 바로 아래에 두세요.');
      continue;
    }
    if (!ent.name.endsWith('.md')) {
      warn(abs, undefined, '.md가 아닌 파일은 읽지 않습니다.', '첨부 파일은 content/assets/ 아래에 두세요.');
      continue;
    }
    const s = readSituation(abs);
    if (s) {
      situations.push(s);
    }
  }

  return {
    id,
    dir: path.basename(dirAbs),
    title,
    summary,
    order,
    description: splitSections(f).intro,
    situations,
  };
}

function readForms(f: ParsedFile): FormRef[] {
  const v = f.data.forms;
  if (v === undefined || v === null) {
    return [];
  }
  const line = f.keyLines.forms;
  if (!Array.isArray(v)) {
    error(f.absPath, line, '"forms"는 목록이어야 합니다.', 'forms: [] 또는 아래 줄에 "  - file: 파일명.hwp" / "    name: 서식 이름" 형식으로 적으세요.');
    return [];
  }
  const out: FormRef[] = [];
  v.forEach((item: unknown, i: number) => {
    const o = item as Partial<FormRef> | null;
    if (!o || typeof o.file !== 'string' || !o.file || typeof o.name !== 'string' || !o.name) {
      error(f.absPath, line, `forms의 ${i + 1}번째 항목에 file 또는 name이 없습니다.`, '각 항목은 file(파일 이름)과 name(화면에 보일 이름)을 모두 가져야 합니다.');
      return;
    }
    const target = path.resolve(FORMS_DIR, o.file);
    if (!target.startsWith(FORMS_DIR + path.sep)) {
      error(f.absPath, line, `서식 파일 경로 "${o.file}"가 content/assets/forms/ 밖을 가리킵니다.`, 'content/assets/forms/ 기준의 파일 이름만 적으세요.');
      return;
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      error(
        f.absPath,
        line,
        `첨부 서식 "${o.file}"를 찾을 수 없습니다.`,
        `content/assets/forms/${o.file} 위치에 파일을 넣거나, 파일 이름(대소문자·확장자 포함)을 맞추세요.`,
      );
      return;
    }
    out.push({file: o.file, name: o.name});
  });
  return out;
}

function readSituation(abs: string): Situation | null {
  const f = readMarkdown(abs);
  if (!f) {
    return null;
  }
  checkUnknownKeys(f, SITUATION_KEYS);
  checkExampleMarker(f);
  const id = reqString(f, 'id', 'drunk-driving-check');
  registerId(f, id);
  const title = reqString(f, 'title', '"상황 이름"');
  const summary = reqString(f, 'summary', '"한 줄 요약"');
  const tags = stringList(f, 'tags', '["태그1", "태그2"]');
  const forms = readForms(f);
  const updated = dateValue(f, 'updated', true) ?? '';
  const {sections, byTitle} = checkSections(f, SITUATION_SECTIONS);
  const notices = parseNotices(f, byTitle['고지 멘트']);

  return {
    id,
    path: situationPath(abs),
    title,
    summary,
    tags,
    forms,
    updated,
    sections,
    notices,
  };
}

/** "01-카테고리/01-상황" 형태의 경로 (소식의 related 에서 사용) */
function situationPath(abs: string): string {
  return path.relative(CATEGORIES_DIR, abs).split(path.sep).join('/').replace(/\.md$/, '');
}

// ───────────────────────── 소식 ─────────────────────────

function readUpdate(abs: string, today: string): (Update & {relatedLine?: number; file: ParsedFile}) | null {
  const f = readMarkdown(abs);
  if (!f) {
    return null;
  }
  checkUnknownKeys(f, UPDATE_KEYS);
  checkExampleMarker(f);
  const id = reqString(f, 'id', 'speed-limit-change-2026-01');
  registerId(f, id);
  const title = reqString(f, 'title', '"소식 제목"');
  const levelRaw = reqString(f, 'level', '중요');
  if (levelRaw && !(UPDATE_LEVELS as readonly string[]).includes(levelRaw)) {
    error(f.absPath, f.keyLines.level, `level "${levelRaw}"는 쓸 수 없는 값입니다.`, `${UPDATE_LEVELS.join(', ')} 중 하나로 적으세요.`);
  }
  const effective = dateValue(f, 'effective', true) ?? '';
  const source = reqString(f, 'source', '"공문 번호 또는 법령 이름"');
  const related = stringList(f, 'related', '["01-카테고리/01-상황"]').map(r => r.replace(/\.md$/, ''));
  const expires = dateValue(f, 'expires', false);

  let merged = false;
  if (f.data.merged === undefined) {
    error(f.absPath, 1, '필수 항목 "merged"가 없습니다.', '아직 상황 본문에 반영하지 않았다면 merged: false 를 추가하세요.');
  } else if (typeof f.data.merged !== 'boolean') {
    error(f.absPath, f.keyLines.merged, '"merged"는 true 또는 false여야 합니다.', '따옴표 없이 merged: true 또는 merged: false 로 적으세요.');
  } else {
    merged = f.data.merged;
  }

  if (effective && expires && expires < effective) {
    error(f.absPath, f.keyLines.expires, `만료일(${expires})이 시행일(${effective})보다 빠릅니다.`, '날짜를 확인하세요.');
  }
  if (expires && expires < today && !merged) {
    warn(
      f.absPath,
      f.keyLines.expires,
      `만료일(${expires})이 지났는데 아직 상황 본문에 반영되지 않았습니다(merged: false).`,
      '관련 상황 파일에 내용을 반영한 뒤 merged: true 로 바꾸세요.',
    );
  }

  const {sections} = checkSections(f, UPDATE_SECTIONS);

  return {
    id,
    path: path.basename(abs, '.md'),
    title,
    level: levelRaw as UpdateLevel,
    effective,
    source,
    related,
    expires,
    merged,
    sections,
    relatedLine: f.keyLines.related,
    file: f,
  };
}

// ───────────────────────── 출력 ─────────────────────────

function sha256(buf: Buffer | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

function listFilesRecursive(dir: string): string[] {
  const out: string[] = [];
  for (const ent of listDir(dir)) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...listFilesRecursive(abs));
    } else if (ent.isFile()) {
      out.push(abs);
    }
  }
  return out;
}

function writeOutput(bundle: ContentBundle) {
  fs.rmSync(OUT_DIR, {recursive: true, force: true});
  fs.mkdirSync(OUT_DIR, {recursive: true});

  const files: Record<string, string> = {};

  const json = JSON.stringify(bundle, null, 2) + '\n';
  fs.writeFileSync(path.join(OUT_DIR, 'content.json'), json, 'utf8');
  files['content.json'] = sha256(json);

  // 첨부 파일(서식·이미지)을 그대로 복사합니다.
  for (const abs of listFilesRecursive(ASSETS_DIR)) {
    const relPath = path.relative(CONTENT_DIR, abs).split(path.sep).join('/');
    const dest = path.join(OUT_DIR, relPath);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.copyFileSync(abs, dest);
    files[relPath] = sha256(fs.readFileSync(abs));
  }

  // 기준일: 콘텐츠 안의 가장 최근 updated / effective 날짜
  const dates = [
    ...bundle.categories.flatMap(c => c.situations.map(s => s.updated)),
    ...bundle.updates.map(u => u.effective),
  ].filter(Boolean);
  const baseDate = dates.sort().at(-1) ?? todayKST();

  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    // 같은 내용이면 같은 버전이 나오도록 기준일 + content.json 해시 앞 8자리로 만듭니다.
    contentVersion: `${baseDate.replace(/-/g, '')}.${files['content.json'].slice(0, 8)}`,
    generatedAt: new Date().toISOString(),
    baseDate,
    minAppVersion: MIN_APP_VERSION,
    files,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

// ───────────────────────── 실행 ─────────────────────────

function main() {
  const today = todayKST();

  if (!fs.existsSync(CATEGORIES_DIR)) {
    error(CATEGORIES_DIR, undefined, 'content/categories 폴더가 없습니다.', '폴더를 만들고 카테고리를 추가하세요.');
  }

  const categories: Category[] = [];
  for (const ent of listDir(CATEGORIES_DIR)) {
    const abs = path.join(CATEGORIES_DIR, ent.name);
    if (!ent.isDirectory()) {
      warn(abs, undefined, 'content/categories 바로 아래의 파일은 읽지 않습니다.', '카테고리 폴더 안으로 옮기세요.');
      continue;
    }
    const c = readCategory(abs);
    if (c) {
      categories.push(c);
    }
  }
  categories.sort((a, b) => a.order - b.order || a.dir.localeCompare(b.dir, 'ko'));

  const situationPaths = new Set(categories.flatMap(c => c.situations.map(s => s.path)));

  const updates: Update[] = [];
  for (const ent of listDir(UPDATES_DIR)) {
    const abs = path.join(UPDATES_DIR, ent.name);
    if (!ent.isFile() || !ent.name.endsWith('.md')) {
      warn(abs, undefined, 'content/updates 에는 .md 파일만 둡니다.', '다른 파일은 content/assets/ 로 옮기세요.');
      continue;
    }
    const u = readUpdate(abs, today);
    if (!u) {
      continue;
    }
    const {relatedLine, file, ...update} = u;
    for (const r of update.related) {
      if (!situationPaths.has(r)) {
        error(
          file.absPath,
          relatedLine,
          `related의 "${r}" 상황을 찾을 수 없습니다.`,
          'content/categories/ 기준 경로를 확장자 없이 적으세요. 예: 01-교통/01-음주운전-단속',
        );
      }
    }
    updates.push(update);
  }
  updates.sort((a, b) => b.effective.localeCompare(a.effective) || a.id.localeCompare(b.id));

  printIssues('경고', warnings);
  printIssues('오류', errors);

  const count = categories.reduce((n, c) => n + c.situations.length, 0);
  console.log('');
  if (errors.length) {
    console.log(`검사 실패: 오류 ${errors.length}개, 경고 ${warnings.length}개. 오류를 고친 뒤 다시 실행하세요.`);
    process.exitCode = 1;
    return;
  }

  const manifest = writeOutput({schemaVersion: SCHEMA_VERSION, categories, updates});
  console.log(
    `검사 통과: 카테고리 ${categories.length}개, 상황 ${count}개, 소식 ${updates.length}개 (경고 ${warnings.length}개)`,
  );
  console.log(`생성: ${rel(path.join(OUT_DIR, 'content.json'))}, ${rel(path.join(OUT_DIR, 'manifest.json'))}`);
  console.log(`콘텐츠 버전: ${manifest.contentVersion} (기준일 ${manifest.baseDate})`);
}

main();
