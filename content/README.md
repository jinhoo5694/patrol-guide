# 콘텐츠 편집 안내

앱에 들어가는 모든 글은 이 `content/` 폴더의 마크다운(.md) 파일로 관리합니다.
파일을 고친 뒤에는 반드시 `npm run content`로 검사하세요.

## 폴더 구조

```
content/
  categories/
    01-교통/                 ← 카테고리 폴더 (앞 번호는 정렬용)
      _category.md           ← 카테고리 정보 (필수)
      01-음주운전-단속.md     ← 상황 파일
  updates/
    2026-11-27-소식-이름.md   ← 소식 파일 (날짜-이름.md)
  assets/
    forms/                   ← 첨부 서식 파일 (hwp, pdf 등)
    images/                  ← 이미지
```

## 공통 규칙

- 파일 맨 위는 `---`로 감싼 front matter(항목: 값)로 시작합니다.
- `id`는 영문 소문자·숫자·하이픈(`-`)만 쓰고, 모든 파일에서 서로 달라야 합니다. 한 번 배포한 id는 바꾸지 마세요.
- 날짜는 `YYYY-MM-DD` 형식으로 씁니다. 예: `2026-01-31`
- 섹션 제목은 아래에 정해진 것만 `## 제목` 형태로 씁니다. 띄어쓰기까지 똑같아야 합니다. 섹션 안에서 작은 제목이 필요하면 `###`을 쓰세요.
- `[예시]`가 붙은 글은 견본입니다. 실제 배포 전에 모두 지우거나 바꾸세요. (남아 있으면 경고가 나옵니다.)

## 카테고리 파일 (`_category.md`)

```markdown
---
id: traffic
title: "교통"
summary: "한 줄 설명 (선택)"
order: 1
---

카테고리 소개 글 (선택)
```

## 상황 파일

```markdown
---
id: drunk-driving-check
title: "상황 이름"
summary: "한 줄 요약"
tags: ["태그1", "태그2"]
forms:
  - file: 서식파일.hwp        # content/assets/forms/ 안의 파일 이름
    name: "화면에 보일 서식 이름"
updated: 2026-11-27
---

## 초동 조치        ← 필수
## 법적 근거        ← 필수
## 고지 멘트        ← 선택
## 작성 서류        ← 선택
## 현장 노하우      ← 선택
```

- 첨부 서식이 없으면 `forms: []`로 둡니다. 적은 파일이 실제로 없으면 오류가 납니다.
- 고지 멘트는 한 줄에 하나씩 이 형식으로 씁니다.

  ```markdown
  > **피의자에게**: 읽어 줄 멘트
  ```

## 소식 파일

```markdown
---
id: some-change-2026-11
title: "소식 제목"
level: 중요                 # 중요 | 주의 | 참고
effective: 2026-12-01       # 시행일
source: "공문 번호 또는 법령 이름"
related:                    # 관련 상황 (content/categories/ 기준, 확장자 없이)
  - 01-교통/01-음주운전-단속
expires: 2027-03-01         # 선택: 이 날짜 이후에는 소식으로 보여 줄 필요 없음
merged: false               # 상황 본문에 반영했으면 true
---

## 무엇이 바뀌었나
## 현장에서 조심할 점
```

- 만료일이 지났는데 `merged: false`이면 경고가 나옵니다. 관련 상황 파일에 내용을 반영한 뒤 `merged: true`로 바꾸세요.

## `npm run content` 사용법

프로젝트 폴더(patrol-guide)에서 실행합니다.

```
npm run content
```

- **오류**가 있으면 파일 이름:줄 번호, 문제, 고치는 법이 출력되고 결과 파일은 만들어지지 않습니다. 모두 고친 뒤 다시 실행하세요.
- **경고**는 결과 파일을 막지 않지만 배포 전에 확인하세요.
- 통과하면 `dist/content/`에 다음이 만들어집니다. (git에는 올리지 않습니다.)
  - `content.json`: 앱이 읽는 전체 콘텐츠
  - `manifest.json`: 콘텐츠 버전(contentVersion), 생성 시각(generatedAt), 기준일(baseDate, 가장 최근 updated/effective 날짜), 필요한 최소 앱 버전(minAppVersion), 파일별 sha256
  - `assets/`: 첨부 파일 복사본
