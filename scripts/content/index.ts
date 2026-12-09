/// <reference types="node" />
/**
 * 콘텐츠 검사·빌드 스크립트 (v2).
 *
 *   npm run content
 *
 * content/ 폴더를 읽어 규칙을 검사하고, 통과하면
 * dist/content/content.json 과 dist/content/manifest.json 을 만듭니다.
 * 오류가 하나라도 있으면 아무것도 만들지 않고 종료 코드 1로 끝납니다.
 * 구조는 content/README.md, docs/05-direction-v2.md 를 보세요.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import YAML from 'yaml';
import {
  AMENDMENT_KEYS,
  CRIME_KEYS,
  DOMAIN_KEYS,
  EXAMPLE_MARKER,
  FORM_KEYS,
  INTRO_KEYS,
  SHELTER_KEYS,
  TYPEDOCS_KEYS,
  LAW_BADGES,
  MIN_APP_VERSION,
  SCHEMA_VERSION,
  TRACK_FILE_KEYS,
  TRACK_KEYS,
  type Amendment,
  type CompareCell,
  type CompareTable,
  type ContentBundle,
  type Crime,
  type Diagnosis,
  type DocRef,
  type Domain,
  type Form,
  type FormExample,
  type FormRow,
  type Intro,
  type Law,
  type LawBadge,
  type Principle,
  type Shelter,
  type TabLabel,
  type Track,
  type TrackKey,
  type TypeDocs,
} from './schema';

const ROOT = path.resolve(__dirname, '..', '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const DOMAINS_DIR = path.join(CONTENT_DIR, 'domains');
const FORMS_DIR = path.join(CONTENT_DIR, 'forms');
const ASSETS_DIR = path.join(CONTENT_DIR, 'assets');
const FORM_ASSETS_DIR = path.join(ASSETS_DIR, 'forms');
/** 유형별 서류 그림: 이 이름 그대로 바꿔 넣습니다 (앱이 이 경로를 직접 읽음). */
const TYPEDOCS_IMAGE = path.join(ASSETS_DIR, 'typedocs', 'typedocs.png');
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

function error(
  file: string,
  line: number | undefined,
  message: string,
  fix: string,
) {
  errors.push({ file: rel(file), line, message, fix });
}

function warn(
  file: string,
  line: number | undefined,
  message: string,
  fix?: string,
) {
  warnings.push({ file: rel(file), line, message, fix });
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

/** 읽은 파일 하나. md는 front matter(data) + 본문(body), yaml은 data만 */
interface Source {
  absPath: string;
  raw: string;
  data: Record<string, unknown> | unknown[];
  body: string;
}

function readRaw(absPath: string): string {
  return fs
    .readFileSync(absPath, 'utf8')
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n');
}

/** 날짜를 Date로 바꾸지 않도록 YAML 1.2 core 스키마로 읽습니다. */
function parseYaml(text: string): unknown {
  return YAML.parse(text, { schema: 'core' });
}

function yamlError(absPath: string, e: unknown, fix: string) {
  const pos = (e as { linePos?: { line: number }[] }).linePos?.[0]?.line;
  error(
    absPath,
    pos,
    `형식이 잘못되었습니다. (${(e as Error).message.split('\n')[0]})`,
    fix,
  );
}

const YAML_FIX =
  '콜론(:) 뒤에 한 칸 띄웠는지, 따옴표가 짝이 맞는지, 들여쓰기(빈칸 2개)가 맞는지 확인하세요.';

function readMarkdown(absPath: string): Source | null {
  const raw = readRaw(absPath);
  if (!raw.startsWith('---\n')) {
    error(
      absPath,
      1,
      'front matter가 없습니다.',
      '파일 첫 줄을 "---"로 시작하고, 항목을 적은 뒤 다시 "---" 줄로 닫으세요.',
    );
    return null;
  }
  try {
    const m = matter(raw, { engines: { yaml: s => parseYaml(s) as object } });
    return {
      absPath,
      raw,
      data: (m.data ?? {}) as Record<string, unknown>,
      body: m.content.trim(),
    };
  } catch (e) {
    yamlError(absPath, e, YAML_FIX);
    return null;
  }
}

function readYaml(absPath: string): Source | null {
  const raw = readRaw(absPath);
  try {
    return {
      absPath,
      raw,
      data: (parseYaml(raw) ?? {}) as Record<string, unknown>,
      body: '',
    };
  } catch (e) {
    yamlError(absPath, e, YAML_FIX);
    return null;
  }
}

/** 원문에서 "key:" 가 처음 나오는 줄 번호 */
function lineOf(src: Source, key: string): number | undefined {
  const idx = src.raw
    .split('\n')
    .findIndex(l => new RegExp(`^\\s*-?\\s*${key}\\s*:`).test(l));
  return idx === -1 ? undefined : idx + 1;
}

function listDir(dir: string): fs.Dirent[] {
  if (!fs.existsSync(dir)) {
    return [];
  }
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(d => !d.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

// ───────────────────────── 값 검사 도우미 ─────────────────────────

function obj(src: Source): Record<string, unknown> {
  return Array.isArray(src.data) ? {} : src.data;
}

function checkUnknownKeys(src: Source, allowed: string[]) {
  for (const key of Object.keys(obj(src))) {
    if (!allowed.includes(key)) {
      warn(
        src.absPath,
        lineOf(src, key),
        `알 수 없는 항목 "${key}"는 무시됩니다.`,
        `오타인지 확인하세요. 쓸 수 있는 항목: ${allowed.join(', ')}`,
      );
    }
  }
}

function str(
  src: Source,
  data: Record<string, unknown>,
  key: string,
  example: string,
  required = true,
): string {
  const v = data[key];
  if (v === undefined || v === null || v === '') {
    if (required) {
      error(
        src.absPath,
        lineOf(src, key) ?? 1,
        `필수 항목 "${key}"가 없거나 비어 있습니다.`,
        `${key}: ${example} 형식으로 추가하세요.`,
      );
    }
    return '';
  }
  if (typeof v !== 'string' && typeof v !== 'number') {
    error(
      src.absPath,
      lineOf(src, key),
      `"${key}"는 글자여야 합니다.`,
      `${key}: ${example} 처럼 글자로 적으세요.`,
    );
    return '';
  }
  return String(v);
}

function int(src: Source, data: Record<string, unknown>, key: string): number {
  const v = data[key];
  if (v === undefined) {
    return 0;
  }
  if (typeof v !== 'number' || !Number.isInteger(v)) {
    error(
      src.absPath,
      lineOf(src, key),
      `"${key}"는 정수여야 합니다.`,
      `${key}: 1 처럼 숫자만 적으세요.`,
    );
    return 0;
  }
  return v;
}

function strList(
  src: Source,
  data: Record<string, unknown>,
  key: string,
  example: string,
  required = false,
): string[] {
  const v = data[key];
  if (v === undefined || v === null) {
    if (required) {
      error(
        src.absPath,
        1,
        `필수 항목 "${key}"가 없습니다.`,
        `${key}: ${example} 형식으로 추가하세요.`,
      );
    }
    return [];
  }
  if (!Array.isArray(v) || v.some(x => typeof x !== 'string' || !x.trim())) {
    error(
      src.absPath,
      lineOf(src, key),
      `"${key}"는 글자 목록이어야 합니다.`,
      `${key}: ${example} 형식으로 적으세요.`,
    );
    return [];
  }
  return v as string[];
}

/** 목록 항목(객체)의 글자 필드. 없으면 오류 */
function itemStr(
  src: Source,
  item: Record<string, unknown>,
  key: string,
  where: string,
  allowEmpty = false,
): string {
  const v = item[key];
  if (typeof v === 'string' && (allowEmpty || v.trim())) {
    return v;
  }
  if (allowEmpty && (v === undefined || v === null)) {
    return '';
  }
  error(
    src.absPath,
    lineOf(src, key),
    `${where}의 "${key}"가 없거나 글자가 아닙니다.`,
    `${where}에 ${key}: ... 을 적으세요.`,
  );
  return '';
}

function objList(
  src: Source,
  v: unknown,
  where: string,
): Record<string, unknown>[] {
  if (
    !Array.isArray(v) ||
    v.some(x => !x || typeof x !== 'object' || Array.isArray(x))
  ) {
    error(
      src.absPath,
      1,
      `${where}는 "- 항목: 값" 형식의 목록이어야 합니다.`,
      '다른 파일의 형식을 참고해 목록으로 적으세요.',
    );
    return [];
  }
  return v as Record<string, unknown>[];
}

// ───────────────────────── 예시 표시·개인정보 모양 검사 ─────────────────────────

/** 공개된 대표번호는 개인정보가 아니므로 경고하지 않습니다. */
const PUBLIC_NUMBERS = [
  '112',
  '119',
  '1366',
  '1388',
  '182',
  '1577-1295',
  '1644-7077',
  '1899-3075',
];

const PII_PATTERNS: { re: RegExp; what: string }[] = [
  { re: /(?<!\d)\d{6}\s?-\s?[1-8]\d{6}(?!\d)/g, what: '주민등록번호' },
  {
    re: /(?<!\d)01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}(?!\d)/g,
    what: '휴대전화번호',
  },
  {
    re: /(?<!\d)0(2|[3-6][1-5]|70)[-\s.)]\d{3,4}[-\s.]\d{4}(?!\d)/g,
    what: '전화번호',
  },
];

/** 010-0000-0000, 010-1111-2222 처럼 뒤 묶음이 한 숫자의 반복인 가상 번호 */
function isDummyNumber(s: string): boolean {
  const groups = s
    .split(/[-\s.)]/)
    .filter(Boolean)
    .slice(1);
  return groups.length >= 2 && groups.every(g => /^(\d)\1+$/.test(g));
}

function checkText(src: Source) {
  const lines = src.raw.split('\n');
  lines.forEach((text, i) => {
    if (text.includes(EXAMPLE_MARKER)) {
      warn(
        src.absPath,
        i + 1,
        `"${EXAMPLE_MARKER}" 표시가 남아 있습니다.`,
        '예시 내용을 실제 내용으로 바꾸거나 지우세요.',
      );
    }
    for (const { re, what } of PII_PATTERNS) {
      for (const m of text.matchAll(re)) {
        if (PUBLIC_NUMBERS.includes(m[0]) || isDummyNumber(m[0])) {
          continue;
        }
        warn(
          src.absPath,
          i + 1,
          `${what}처럼 보이는 "${m[0]}"이(가) 있습니다.`,
          '실제 개인정보라면 지우고 가상 값(예: 010-0000-0000, OOO)으로 바꾸세요. 공개된 대표번호라면 scripts/content/index.ts 의 PUBLIC_NUMBERS에 추가하세요.',
        );
      }
    }
  });
}

// ───────────────────────── id ─────────────────────────

const ID_RE = /^[a-z0-9][a-z0-9_-]*$/;

function checkId(
  src: Source,
  id: string,
  seen: Map<string, string>,
  kind: string,
) {
  if (!id) {
    return;
  }
  if (!ID_RE.test(id)) {
    error(
      src.absPath,
      lineOf(src, 'id'),
      `id "${id}"에 쓸 수 없는 글자가 있습니다.`,
      '영문 소문자, 숫자, 밑줄(_), 하이픈(-)만 쓰세요.',
    );
  }
  const prev = seen.get(id);
  if (prev) {
    error(
      src.absPath,
      lineOf(src, 'id'),
      `${kind} id "${id}"가 이미 ${prev}에서 쓰이고 있습니다.`,
      `${kind} id는 서로 달라야 합니다. 한 번 배포한 id는 바꾸지 마세요.`,
    );
  } else {
    seen.set(id, rel(src.absPath));
  }
}

// ───────────────────────── 서류 ─────────────────────────

function readForms(): Form[] {
  const forms: Form[] = [];
  const seen = new Map<string, string>();
  for (const ent of listDir(FORMS_DIR)) {
    const abs = path.join(FORMS_DIR, ent.name);
    if (!ent.isFile() || !ent.name.endsWith('.yaml')) {
      warn(
        abs,
        undefined,
        'content/forms 에는 .yaml 파일만 둡니다.',
        '이미지는 content/assets/forms/ 에 두세요.',
      );
      continue;
    }
    const src = readYaml(abs);
    if (!src) {
      continue;
    }
    checkText(src);
    checkUnknownKeys(src, FORM_KEYS);
    const d = obj(src);
    const id = str(src, d, 'id', 'warning');
    checkId(src, id, seen, '서류');
    if (id && id !== path.basename(ent.name, '.yaml')) {
      error(
        abs,
        lineOf(src, 'id'),
        `id "${id}"와 파일 이름이 다릅니다.`,
        `파일 이름을 ${id}.yaml 로 맞추세요.`,
      );
    }
    const rows: FormRow[] = objList(src, d.rows, 'rows').map((r, i) => ({
      k: itemStr(src, r, 'k', `rows ${i + 1}번째 항목`),
      ex: itemStr(src, r, 'ex', `rows ${i + 1}번째 항목`, true),
    }));
    const examples: FormExample[] = [];
    (d.examples === undefined || d.examples === null
      ? []
      : objList(src, d.examples, 'examples')
    ).forEach((x, i) => {
      const where = `examples ${i + 1}번째 그림`;
      const file = itemStr(src, x, 'file', where);
      const caption = itemStr(src, x, 'caption', where, true);
      if (!file) {
        return;
      }
      const target = path.resolve(FORM_ASSETS_DIR, file);
      if (!target.startsWith(FORM_ASSETS_DIR + path.sep)) {
        error(
          abs,
          lineOf(src, file),
          `${where} "${file}"가 content/assets/forms/ 밖을 가리킵니다.`,
          '서류id/파일이름.png 처럼 적으세요.',
        );
      } else if (!/[.](png|jpe?g)$/i.test(file)) {
        error(
          abs,
          lineOf(src, file),
          `${where} "${file}"는 png 또는 jpg 여야 합니다.`,
          'pdf는 쪽마다 png로 바꿔서 넣으세요.',
        );
      } else if (!fs.existsSync(target)) {
        error(
          abs,
          lineOf(src, file),
          `${where} "${file}"를 찾을 수 없습니다.`,
          `content/assets/forms/${file} 위치에 파일을 넣거나 이름을 맞추세요.`,
        );
      } else {
        examples.push({ file, caption });
      }
    });
    if (rows.length === 0 && examples.length === 0) {
      error(
        abs,
        1,
        '항목 표(rows)도 예시 서류(examples)도 없습니다.',
        'rows 또는 examples 중 하나 이상을 적으세요.',
      );
    }
    forms.push({
      id,
      order: int(src, d, 'order'),
      title: str(src, d, 'title', '"경고장"'),
      subtitle: str(src, d, 'subtitle', '"한 줄 설명"', false),
      category: str(src, d, 'category', '"4대 관계성범죄 공통"', false),
      rows,
      tips: strList(src, d, 'tips', '["기재 포인트"]'),
      requirements: strList(src, d, 'requirements', '["작성 요건"]'),
      examples,
    });
  }
  return forms.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

// ───────────────────────── 분야·유형 ─────────────────────────

function readTrack(abs: string, formIds: Set<string>): Track {
  const empty: Track = { steps: '', docs: [] };
  if (!fs.existsSync(abs)) {
    error(
      abs,
      undefined,
      '파일이 없습니다.',
      '다른 유형 폴더의 unfiled.md / filed.md 를 복사해 고치세요.',
    );
    return empty;
  }
  const src = readMarkdown(abs);
  if (!src) {
    return empty;
  }
  checkText(src);
  checkUnknownKeys(src, TRACK_FILE_KEYS);
  const docs: DocRef[] = objList(src, obj(src).docs ?? [], 'docs').map(
    (x, i) => {
      const where = `docs ${i + 1}번째 서류`;
      const form = itemStr(src, x, 'form', where);
      if (form && !formIds.has(form)) {
        error(
          abs,
          lineOf(src, 'form'),
          `${where}의 서류 "${form}"를 content/forms/ 에서 찾을 수 없습니다.`,
          'content/forms/<id>.yaml 의 id와 똑같이 적으세요.',
        );
      }
      return {
        form,
        title: itemStr(src, x, 'title', where),
        sub: itemStr(src, x, 'sub', where, true),
      };
    },
  );
  // 본문 = 현장 조치 순서 (비어 있으면 앱에서 보이지 않음)
  return { steps: src.body, docs };
}

function readLaws(abs: string, formIds: Set<string>): Law[] {
  if (!fs.existsSync(abs)) {
    error(
      abs,
      undefined,
      'laws.yaml 파일이 없습니다.',
      '다른 유형 폴더의 laws.yaml 을 복사해 고치세요.',
    );
    return [];
  }
  const src = readYaml(abs);
  if (!src) {
    return [];
  }
  checkText(src);
  return objList(src, src.data, '처벌 법령 목록').map((x, i) => {
    const where = `${i + 1}번째 법령 카드`;
    const badge = itemStr(src, x, 'badge', where) as LawBadge;
    if (badge && !(LAW_BADGES as readonly string[]).includes(badge)) {
      error(
        abs,
        lineOf(src, 'badge'),
        `${where}의 badge "${badge}"는 쓸 수 없는 값입니다.`,
        `${LAW_BADGES.join(', ')} 중 하나로 적으세요. (형사 / 과태료 / 안내)`,
      );
    }
    // 관련 서류는 없어도 됩니다 (없으면 '관련 서류 보기' 링크가 보이지 않음).
    const form = itemStr(src, x, 'form', where, true);
    if (form && !formIds.has(form)) {
      error(
        abs,
        lineOf(src, 'form'),
        `${where}의 관련 서류 "${form}"를 찾을 수 없습니다.`,
        'content/forms/<id>.yaml 의 id와 똑같이 적으세요.',
      );
    }
    return {
      name: itemStr(src, x, 'name', where),
      badge,
      badgeText: itemStr(src, x, 'badgeText', where),
      statute: itemStr(src, x, 'statute', where),
      tip: itemStr(src, x, 'tip', where),
      note: itemStr(src, x, 'note', where, true),
      form,
    };
  });
}

function readCrime(
  dirAbs: string,
  formIds: Set<string>,
  seen: Map<string, string>,
): Crime | null {
  const file = path.join(dirAbs, '_crime.md');
  if (!fs.existsSync(file)) {
    error(
      dirAbs,
      undefined,
      '유형 폴더에 _crime.md 파일이 없습니다.',
      '다른 유형의 _crime.md 를 복사해 고치세요.',
    );
    return null;
  }
  const src = readMarkdown(file);
  if (!src) {
    return null;
  }
  checkText(src);
  checkUnknownKeys(src, CRIME_KEYS);
  const d = obj(src);
  const id = str(src, d, 'id', 'dv');
  checkId(src, id, seen, '유형');
  if (!src.body) {
    warn(
      file,
      undefined,
      '핵심 유의(본문)가 비어 있습니다.',
      'front matter 아래에 핵심 유의 문장을 적으세요.',
    );
  }
  return {
    id,
    dir: path.basename(dirAbs),
    order: int(src, d, 'order'),
    title: str(src, d, 'title', '"1. 가정폭력"'),
    label: str(src, d, 'label', '"1. 가정폭력"'),
    name: str(src, d, 'name', '"가정폭력"'),
    hint: strList(src, d, 'hint', '["한 줄", "두 번째 줄"]'),
    alert: src.body,
    unfiled: readTrack(path.join(dirAbs, 'unfiled.md'), formIds),
    filed: readTrack(path.join(dirAbs, 'filed.md'), formIds),
    laws: readLaws(path.join(dirAbs, 'laws.yaml'), formIds),
  };
}

function readCompare(abs: string): CompareTable | null {
  const src = fs.existsSync(abs) ? readMarkdown(abs) : null;
  if (!src) {
    return null;
  }
  checkText(src);
  const d = obj(src);
  const columns = strList(src, d, 'columns', '["범죄 유형", "..."]', true);
  const rows = objList(src, d.rows, 'rows').map((r, i) => {
    const cells = objList(src, r.cells, `rows ${i + 1}번째 줄의 cells`).map(
      (c, j): CompareCell => {
        const where = `rows ${i + 1}번째 줄 ${j + 1}번째 칸`;
        const cell: CompareCell = {
          text: itemStr(src, c, 'text', where, true),
        };
        if (c.badge !== undefined) {
          if (c.badge !== 'criminal' && c.badge !== 'fine') {
            error(
              abs,
              lineOf(src, 'badge'),
              `${where}의 badge "${String(c.badge)}"는 쓸 수 없는 값입니다.`,
              'criminal(형사) 또는 fine(과태료)로 적으세요.',
            );
          } else {
            cell.badge = c.badge;
            cell.badgeText = itemStr(src, c, 'badgeText', where);
          }
        }
        return cell;
      },
    );
    if (columns.length && cells.length !== columns.length - 1) {
      error(
        abs,
        lineOf(src, 'type'),
        `rows ${i + 1}번째 줄의 칸 수(${cells.length})가 제목 칸 수(${
          columns.length - 1
        })와 다릅니다.`,
        '칸 수를 맞추세요.',
      );
    }
    return { type: itemStr(src, r, 'type', `rows ${i + 1}번째 줄`), cells };
  });
  return {
    title: str(src, d, 'title', '"비교표"'),
    description: src.body,
    columns,
    rows,
  };
}

function readDiagnosis(abs: string): Diagnosis | null {
  const src = fs.existsSync(abs) ? readYaml(abs) : null;
  if (!src) {
    return null;
  }
  checkText(src);
  const d = obj(src);
  const seen = new Set<string>();
  const items = objList(src, d.items, 'items').map((x, i) => {
    const where = `items ${i + 1}번째 항목`;
    const id = itemStr(src, x, 'id', where);
    if (seen.has(id)) {
      error(
        abs,
        lineOf(src, 'id'),
        `${where}의 id "${id}"가 중복됩니다.`,
        '항목 id는 서로 달라야 합니다.',
      );
    }
    seen.add(id);
    return {
      id,
      label: itemStr(src, x, 'label', where),
      result: itemStr(src, x, 'result', where),
    };
  });
  return {
    title: str(src, d, 'title', '"자가진단"'),
    description: str(src, d, 'description', '"설명"', false),
    items,
    empty: str(src, d, 'empty', '"체크하면 여기에 표시됩니다."'),
  };
}

function readShelter(abs: string): Shelter | null {
  const src = fs.existsSync(abs) ? readMarkdown(abs) : null;
  if (!src) {
    return null;
  }
  checkText(src);
  checkUnknownKeys(src, SHELTER_KEYS);
  if (!src.body) {
    error(
      abs,
      undefined,
      '본문이 비어 있습니다.',
      '--- 아래에 신청 방법을 적으세요.',
    );
  }
  return {
    title: str(src, obj(src), 'title', '"임시숙소 신청 방법"'),
    body: src.body,
  };
}

function readTypeDocs(abs: string): TypeDocs | null {
  const src = fs.existsSync(abs) ? readMarkdown(abs) : null;
  if (!src) {
    return null;
  }
  checkText(src);
  checkUnknownKeys(src, TYPEDOCS_KEYS);
  if (!fs.existsSync(TYPEDOCS_IMAGE)) {
    error(
      abs,
      undefined,
      `그림 ${rel(TYPEDOCS_IMAGE)} 이(가) 없습니다.`,
      '그 위치에 typedocs.png 라는 이름으로 그림을 넣으세요. (png만 됩니다)',
    );
  }
  const d = obj(src);
  return {
    title: str(src, d, 'title', '"유형별 서류 (2026 개정판)"'),
    caption: str(src, d, 'caption', '"관계성 범죄 유형별 작성서류"', false),
  };
}

function readIntro(abs: string): Intro | null {
  const src = fs.existsSync(abs) ? readMarkdown(abs) : null;
  if (!src) {
    return null;
  }
  checkText(src);
  checkUnknownKeys(src, INTRO_KEYS);
  const d = obj(src);
  const credits = objList(src, d.credits ?? [], 'credits').map((c, i) => ({
    role: itemStr(src, c, 'role', `credits ${i + 1}번째`),
    names: itemStr(src, c, 'names', `credits ${i + 1}번째`),
  }));
  if (!src.body.trim()) {
    error(
      abs,
      undefined,
      '안내 본문이 비어 있습니다.',
      '--- 아래에 안내 문단을 적으세요.',
    );
  }
  return {
    maker: str(src, d, 'maker', '"OO경찰서 OO지구대 제작"'),
    credits,
    body: src.body.trim(),
    button: str(src, d, 'button', '"확인"'),
  };
}

/** amendments/*.md: 홈 '최근 개정' 한 줄 = 파일 하나 */
function readAmendments(
  dirAbs: string,
  crimeIds: Set<string>,
  seen: Map<string, string>,
): Amendment[] {
  const out: Amendment[] = [];
  for (const ent of listDir(dirAbs)) {
    const abs = path.join(dirAbs, ent.name);
    if (!ent.isFile() || !ent.name.endsWith('.md')) {
      warn(
        abs,
        undefined,
        'amendments 폴더에는 .md 파일만 둡니다.',
        '다른 파일은 지우거나 옮기세요.',
      );
      continue;
    }
    const src = readMarkdown(abs);
    if (!src) {
      continue;
    }
    checkText(src);
    checkUnknownKeys(src, AMENDMENT_KEYS);
    const d = obj(src);
    const id = str(src, d, 'id', 'dv-2026');
    checkId(src, id, seen, '최근 개정');
    const crime = str(src, d, 'crime', 'dv');
    if (crime && !crimeIds.has(crime)) {
      error(
        abs,
        lineOf(src, 'crime'),
        `crime "${crime}"를 이 분야의 유형에서 찾을 수 없습니다.`,
        `crimes/ 아래 _crime.md 의 id 중 하나로 적으세요: ${[...crimeIds].join(
          ', ',
        )}`,
      );
    }
    if (!src.body) {
      error(
        abs,
        undefined,
        '본문이 비어 있습니다.',
        '--- 아래에 화면에 보일 개정 내용을 적으세요.',
      );
    }
    out.push({
      id,
      order: int(src, d, 'order'),
      crime,
      title: str(src, d, 'title', '"가정폭력 핵심 유의"'),
      summary: str(
        src,
        d,
        'summary',
        '"가정폭력방지법 출입·조사방해죄 신설 (’26.7.8. 시행)"',
      ),
      body: src.body,
    });
  }
  return out.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

function readDomain(
  dirAbs: string,
  formIds: Set<string>,
  domainIds: Map<string, string>,
  crimeIds: Map<string, string>,
  amendmentIds: Map<string, string>,
): Domain | null {
  const file = path.join(dirAbs, '_domain.md');
  if (!fs.existsSync(file)) {
    error(
      dirAbs,
      undefined,
      '분야 폴더에 _domain.md 파일이 없습니다.',
      '다른 분야의 _domain.md 를 복사해 고치세요.',
    );
    return null;
  }
  const src = readMarkdown(file);
  if (!src) {
    return null;
  }
  checkText(src);
  checkUnknownKeys(src, DOMAIN_KEYS);
  const d = obj(src);
  const id = str(src, d, 'id', 'relational');
  checkId(src, id, domainIds, '분야');

  const principles: Principle[] = objList(
    src,
    d.principles ?? [],
    'principles',
  ).map((p, i) => ({
    title: itemStr(src, p, 'title', `principles ${i + 1}번째`),
    text: itemStr(src, p, 'text', `principles ${i + 1}번째`),
  }));
  const tabs: TabLabel[] = objList(src, d.tabs, 'tabs').map((t, i) => ({
    key: itemStr(src, t, 'key', `tabs ${i + 1}번째`) as TrackKey,
    label: itemStr(src, t, 'label', `tabs ${i + 1}번째`),
  }));
  if (tabs.map(t => t.key).join(',') !== TRACK_KEYS.join(',')) {
    error(
      file,
      lineOf(src, 'tabs'),
      `tabs의 key는 ${TRACK_KEYS.join(', ')} 순서로 3개여야 합니다.`,
      '탭 이름(label)만 바꾸고 key와 순서는 그대로 두세요.',
    );
  }

  const crimesDir = path.join(dirAbs, 'crimes');
  const crimes: Crime[] = [];
  for (const ent of listDir(crimesDir)) {
    const abs = path.join(crimesDir, ent.name);
    if (!ent.isDirectory()) {
      warn(
        abs,
        undefined,
        'crimes 바로 아래의 파일은 읽지 않습니다.',
        '유형 폴더(예: 01-dv) 안에 두세요.',
      );
      continue;
    }
    const c = readCrime(abs, formIds, crimeIds);
    if (c) {
      crimes.push(c);
    }
  }
  crimes.sort((a, b) => a.order - b.order || a.dir.localeCompare(b.dir, 'ko'));
  if (crimes.length === 0) {
    error(
      crimesDir,
      undefined,
      '유형이 하나도 없습니다.',
      'crimes/ 아래에 유형 폴더를 만드세요.',
    );
  }

  return {
    id,
    dir: path.basename(dirAbs),
    order: int(src, d, 'order'),
    title: str(src, d, 'title', '"관계성범죄 지역경찰 업무 매뉴얼"'),
    subtitle: str(src, d, 'subtitle', '"한 줄 설명"', false),
    lawBase: str(src, d, 'lawBase', '"2026.11"'),
    principlesTitle: str(
      src,
      d,
      'principlesTitle',
      '"공통 현장 대응 원칙"',
      principles.length > 0,
    ),
    principlesSummary: str(src, d, 'principlesSummary', '"한 줄 요약"', false),
    principlesIntro: src.body,
    principles,
    tabs,
    crimes,
    compare: readCompare(path.join(dirAbs, 'compare.md')),
    diagnosis: readDiagnosis(path.join(dirAbs, 'diagnosis.yaml')),
    shelter: readShelter(path.join(dirAbs, 'shelter.md')),
    typeDocs: readTypeDocs(path.join(dirAbs, 'typedocs.md')),
    intro: readIntro(path.join(dirAbs, 'intro.md')),
    amendmentsTitle: str(
      src,
      d,
      'amendmentsTitle',
      '"최근 개정 (2026년 핵심 시행 법령)"',
      false,
    ),
    amendments: readAmendments(
      path.join(dirAbs, 'amendments'),
      new Set(crimes.map(c => c.id)),
      amendmentIds,
    ),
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
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const files: Record<string, string> = {};
  const json = JSON.stringify(bundle, null, 2) + '\n';
  fs.writeFileSync(path.join(OUT_DIR, 'content.json'), json, 'utf8');
  files['content.json'] = sha256(json);

  // 첨부 파일(서류 예시 이미지 등)을 그대로 복사합니다.
  for (const abs of listFilesRecursive(ASSETS_DIR)) {
    const relPath = path.relative(CONTENT_DIR, abs).split(path.sep).join('/');
    const dest = path.join(OUT_DIR, relPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(abs, dest);
    files[relPath] = sha256(fs.readFileSync(abs));
  }

  // 앱은 그림을 require로만 읽을 수 있어서, 서류 예시 그림 목록 파일을 만들어 둡니다.
  const examples = [
    ...new Set(bundle.forms.flatMap(f => f.examples.map(x => x.file))),
  ].sort();
  fs.writeFileSync(
    path.join(OUT_DIR, 'formImages.js'),
    [
      '// npm run content 가 만든 파일입니다. 직접 고치지 마세요.',
      'module.exports = {',
      ...examples.map(
        f =>
          `  ${JSON.stringify(f)}: require(${JSON.stringify(
            `./assets/forms/${f}`,
          )}),`,
      ),
      '};',
      '',
    ].join('\n'),
    'utf8',
  );

  // 기준: 분야의 법령 기준(lawBase) 중 가장 최근 값
  const baseDate =
    bundle.domains
      .map(d => d.lawBase)
      .filter(Boolean)
      .sort()
      .at(-1) ?? '';
  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    // 같은 내용이면 같은 버전이 나오도록 기준 + content.json 해시 앞 8자리로 만듭니다.
    contentVersion: `${baseDate.replace(/\D/g, '')}.${files[
      'content.json'
    ].slice(0, 8)}`,
    generatedAt: new Date().toISOString(),
    baseDate,
    minAppVersion: MIN_APP_VERSION,
    files,
  };
  fs.writeFileSync(
    path.join(OUT_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8',
  );
  return manifest;
}

// ───────────────────────── 실행 ─────────────────────────

function main() {
  const forms = readForms();
  const formIds = new Set(forms.map(f => f.id));

  const domains: Domain[] = [];
  const domainIds = new Map<string, string>();
  const crimeIds = new Map<string, string>();
  const amendmentIds = new Map<string, string>();
  if (!fs.existsSync(DOMAINS_DIR)) {
    error(
      DOMAINS_DIR,
      undefined,
      'content/domains 폴더가 없습니다.',
      '폴더를 만들고 분야(예: relational)를 추가하세요.',
    );
  }
  for (const ent of listDir(DOMAINS_DIR)) {
    const abs = path.join(DOMAINS_DIR, ent.name);
    if (!ent.isDirectory()) {
      warn(
        abs,
        undefined,
        'content/domains 바로 아래의 파일은 읽지 않습니다.',
        '분야 폴더 안으로 옮기세요.',
      );
      continue;
    }
    const d = readDomain(abs, formIds, domainIds, crimeIds, amendmentIds);
    if (d) {
      domains.push(d);
    }
  }
  domains.sort((a, b) => a.order - b.order || a.dir.localeCompare(b.dir, 'ko'));

  // 어디에서도 쓰지 않는 서류
  const used = new Set(
    domains.flatMap(d =>
      d.crimes.flatMap(c =>
        [...c.unfiled.docs, ...c.filed.docs]
          .map(x => x.form)
          .concat(c.laws.map(l => l.form).filter(Boolean)),
      ),
    ),
  );
  for (const f of forms) {
    if (!used.has(f.id)) {
      warn(
        path.join(FORMS_DIR, `${f.id}.yaml`),
        undefined,
        `서류 "${f.id}"는 어느 유형에서도 쓰이지 않습니다.`,
        '서류 전체 목록에는 보이지만, 유형의 서류 목록에 넣을지 확인하세요.',
      );
    }
  }

  printIssues('경고', warnings);
  printIssues('오류', errors);

  const crimeCount = domains.reduce((n, d) => n + d.crimes.length, 0);
  const lawCount = domains.reduce(
    (n, d) => n + d.crimes.reduce((m, c) => m + c.laws.length, 0),
    0,
  );
  console.log('');
  if (errors.length) {
    console.log(
      `검사 실패: 오류 ${errors.length}개, 경고 ${warnings.length}개. 오류를 고친 뒤 다시 실행하세요.`,
    );
    process.exitCode = 1;
    return;
  }

  const manifest = writeOutput({
    schemaVersion: SCHEMA_VERSION,
    domains,
    forms,
  });
  console.log(
    `검사 통과: 분야 ${domains.length}개, 유형 ${crimeCount}개, 법령 카드 ${lawCount}개, 서류 ${forms.length}종 (경고 ${warnings.length}개)`,
  );
  console.log(
    `생성: ${rel(path.join(OUT_DIR, 'content.json'))}, ${rel(
      path.join(OUT_DIR, 'manifest.json'),
    )}`,
  );
  console.log(
    `콘텐츠 버전: ${manifest.contentVersion} (법령 기준 ${manifest.baseDate})`,
  );
}

main();
