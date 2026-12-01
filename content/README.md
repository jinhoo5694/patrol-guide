# 콘텐츠 편집 안내 (v2)

앱에 들어가는 모든 글은 이 `content/` 폴더의 파일로 관리합니다.
파일을 고친 뒤에는 반드시 `npm run content`로 검사하세요. 구조를 정한 배경은 `docs/05-direction-v2.md`에 있습니다.

- 법률 내용(처벌 수위, 조문, 시행일)은 형이 확인한 문장을 **그대로** 적습니다. 개발 쪽에서 고치지 않습니다.
- 실제 사건 서류나 개인정보는 넣지 않습니다. 예시는 가상 인물(홍길동 등)로 다시 만든 것만 씁니다.
  검사 스크립트가 주민등록번호·전화번호처럼 보이는 글자를 찾으면 경고를 냅니다. (010-0000-0000 같은 가상 번호와 112·1366 같은 공개 대표번호는 제외)
- 굵게 보이게 하려면 `**글자**`로 감쌉니다.

## 폴더 구조

```
content/
  domains/
    relational/                ← 분야 (앞으로 음주운전·화재·보호조치 등 추가 가능)
      _domain.md               ← 분야 이름, 법령 기준, 6대 원칙, 탭 이름
      compare.md               ← 한눈에 비교표
      diagnosis.yaml           ← 교제폭력 자가진단 항목과 결과 문구
      rights.md                ← 피해자 권리고지 큰글씨
      deadlines.yaml           ← 기한 계산기 카드 제목·근거 문구
      crimes/
        01-dv/                 ← 유형 (앞 번호는 정렬용)
          _crime.md            ← 이름, 홈 버튼 힌트, 본문 = 핵심 유의
          unfiled.md           ← 가. 미접수 시: 서류 목록 + (선택) 본문 = 현장 조치 순서
          filed.md             ← 나. 접수 시
          laws.yaml            ← 다. 처벌 법령 및 고려사항 카드
  forms/
    warning.yaml               ← 서류 하나 = 파일 하나 (파일 이름 = id)
  holidays/
    2026.yaml                  ← 기한 계산기용 공휴일 (연도별)
  assets/
    forms/                     ← 서류 예시 이미지 (png, jpg, webp)
```

분야가 하나뿐이면 앱 홈에서 바로 유형 4개를 보여 줍니다.

## 유형: `_crime.md`

```markdown
---
id: dv                  # 영문 소문자. 한 번 배포한 id는 바꾸지 마세요
order: 1
title: 1. 가정폭력       # 상세 화면 제목
label: 1. 가정폭력       # 홈 버튼의 번호 표시
name: 가정폭력
hint:                   # 홈 버튼 아래 작은 글씨 (줄마다)
  - 법률혼·사실혼·친족
  - 긴급임시조치 · 6대 위반법령
---

**핵심 유의:** 핵심 유의 문장을 적습니다.
```

- 핵심 유의에 "개정·시행·폐지·상향"이 들어 있으면 홈의 **최근 개정** 띠에도 보입니다.

## 미접수·접수: `unfiled.md`, `filed.md`

```markdown
---
docs:
  - form: dv_assessment        # content/forms/ 의 서류 id
    title: 통합판단조사표       # 이 목록에서 보일 이름
    sub: 한 줄 설명
---

1. 현장 조치 순서를 적으면 서류 목록 위에 보입니다. (비워 두면 보이지 않음)
```

## 처벌 법령: `laws.yaml`

```yaml
- name: ① 경찰 긴급임시조치 위반
  badge: fine          # criminal(형사, 빨강) | fine(과태료, 노랑) | info(안내, 파랑)
  badgeText: 300만원 이하 과태료
  statute: 가정폭력처벌법 제66조 2호
  tip: 현장 팁
  form: violation_notice   # "관련 서류 보기"로 열 서류 id
```

## 서류: `forms/<id>.yaml`

```yaml
id: warning
order: 3               # 서류 전체 목록의 순서
title: 경고장 (관계성범죄 현장 고지)
subtitle: 한 줄 설명
category: 4대 관계성범죄 공통 · 미접수 시 필수
rows:                  # 항목 표 (작성 예시 / 빈 서식 전환)
  - k: 항목명
    ex: 작성 예시 (가상 사례)
    bl: 빈 서식 칸 (비워 두면 "(현장 기재란)")
tips:                  # 현장 핵심 기재 포인트
  - ...
requirements:          # (선택) 작성 요건: 어떤 경우에 작성하는지
  - ...
image: warning-example.png   # (선택) content/assets/forms/ 의 예시 이미지
```

- `rows`와 `image` 중 하나 이상 있어야 합니다. 둘 다 있으면 앱에서 전환해 볼 수 있습니다.
- 이미지를 추가하면 개발 쪽에서 `src/screens/FormScreen.tsx`의 이미지 목록에도 한 줄을 추가해야 합니다.

## 공휴일: `holidays/<연도>.yaml`

```yaml
year: 2027
updated: 2026-12-01      # 마지막으로 확인한 날
days:
  - { date: 2027-02-09, name: 설날 대체공휴일 }
```

- 일요일은 따로 적지 않아도 공휴일로 계산합니다.
- 확정 공고된 날만 적습니다. 임시공휴일이 새로 지정되면 추가하고 `updated`를 고치세요.
- 파일이 없는 연도에 걸치면 계산기는 연장 마감을 계산하지 않고 "공휴일 정보 없음"을 보여 줍니다.

## `npm run content` 사용법

프로젝트 폴더(patrol-guide)에서 실행합니다. (npm install / start / android / test 전과 안드로이드 빌드 때도 자동으로 실행됩니다.)

```
npm run content
```

- **오류**가 있으면 파일 이름:줄 번호, 문제, 고치는 법이 출력되고 결과 파일은 만들어지지 않습니다.
- **경고**는 결과 파일을 막지 않지만 배포 전에 확인하세요.
- 통과하면 `dist/content/`에 `content.json`, `manifest.json`, `assets/`가 만들어집니다. (git에는 올리지 않습니다.)
