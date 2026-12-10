# 장기 웹 플래너 기술 설계서 (`DESIGN.md`)

> 본 문서는 `docs/PLAN.md`의 요구사항을 실제 구현하기 위한 아키텍처, 데이터베이스(Google Drive `appDataFolder`) 스키마, 보안 정책, 화면 및 모듈 상세 설계서입니다.

---

## 1. 기술 스택 및 프로젝트 구조

### 1.1 기술 스택
- **Frontend:** `Vite` + `React 19` + `TypeScript`
- **Styling:** CSS Variables 기반 모던 디자인 시스템 (라이트/다크 모드 지원, 외부 UI 프레임워크 없이 경량화 유지)
- **Auth & Storage:** Google Identity Services (GIS OAuth 2.0) + Google Drive API v3 (`appDataFolder`)
- **Offline / Cache:** IndexedDB (대용량 필기/연도 데이터 로컬 캐싱) + `localStorage` (UI 상태/테마/최근 동기화 메타데이터)
- **Hosting & PWA:** Cloudflare Pages (`public/_headers` 보안 헤더) + `vite-plugin-pwa` (Service Worker & Web App Manifest)

### 1.2 권장 디렉토리 구조
```text
/
├── public/
│   ├── _headers                 # Cloudflare Pages 보안 헤더 (CSP, HSTS 등)
│   ├── manifest.webmanifest     # PWA 매니페스트
│   └── icons/                   # 앱 아이콘 (192x192, 512x512)
├── src/
│   ├── main.tsx
│   ├── App.tsx                  # 레이아웃, 상단 헤더, 탭 라우팅, 모달
│   ├── styles/
│   │   ├── tokens.css           # 새 디자인 시스템 색상/타이포/간격 토큰 (라이트/다크)
│   │   └── global.css
│   ├── types/
│   │   └── schema.ts            # config, year-YYYY, notes JSON 타입 정의
│   ├── services/
│   │   ├── auth.ts              # GIS OAuth 로그인, 메모리 전용 Access Token 관리, 개발자 판별
│   │   ├── driveSync.ts         # Google Drive appDataFolder CRUD, modifiedTime 충돌 감지
│   │   ├── localCache.ts        # IndexedDB / localStorage 캐시 및 디바운싱 저장 큐
│   │   ├── migration.ts         # 구버전(planner2027.v1) 백업 JSON 변환 및 스키마 업그레이드
│   │   └── feedbackApi.ts       # 피드백 전송 및 개발자용 피드백 조회 연동
│   ├── store/
│   │   └── PlannerContext.tsx   # 전역 상태, 양방향 일정/투두/시간표/가계부 액션
│   ├── components/
│   │   ├── Header.tsx           # 상단 6개 탭, 피드백 퀵 버튼, 우측 상단 프로필 드롭다운
│   │   ├── ProfileMenu.tsx      # 프로필 정보, 동기화 상태, 설정·백업, 개발자 콘솔 진입
│   │   ├── DonutProgress.tsx    # 투두 + 일정 기반 진행률 도넛 차트
│   │   ├── SettingsModal.tsx    # 설정 · 백업 · 테마 · 수동 JSON 내보내기/가져오기
│   │   └── DevConsoleModal.tsx  # 개발자 전용 DB 인스펙터, 동기화 로그, 피드백 관리
│   └── pages/
│       ├── TodayPage.tsx        # 오늘 (진행률, 투두, 요일 일정, 다가오는 일정, 시간표 요약, 메모)
│       ├── CalendarPage.tsx     # 캘린더 (월간 달력, 공휴일, 메인과 양방향 연동되는 일정)
│       ├── TimetablePage.tsx    # 대학 시간표 (학기별 주간 시간표)
│       ├── LectureNotesPage.tsx # 강의노트 (과목별 목록 + Canvas 필기/텍스트 에디터)
│       ├── MoneyPage.tsx        # 가계부 (수입, 고정지출, 변동지출, 카테고리/주차별 통계)
│       └── FeedbackPage.tsx     # 피드백 작성 (및 개발자 로그인 시 피드백 관리 뷰)
└── docs/
    ├── PLAN.md
    ├── DESIGN.md
    └── CONTEXT.md
```

---

## 2. UI/UX 및 디자인 개편 설계

### 2.1 상단 헤더 레이아웃
기존 `2027플래너.html`의 상단 바 구조를 개선해 **직관성과 접근성**을 높입니다.
- **좌측:** 앱 로고/타이틀 (클릭 시 `오늘` 탭 이동)
- **중앙 (네비게이션 탭 6개):**
  - `오늘` · `캘린더` · `시간표` · `강의노트` · `가계부` · `피드백`
  - 모바일에서는 하단 고정 탭바 또는 가로 스크롤 알약(Pill) 탭으로 반응형 전환
- **우측 (액션 & 프로필 영역):**
  1. **동기화 상태 배지:** `동기화됨` / `저장 중…` / `오프라인`
  2. **피드백 버튼:** 눈에 잘 띄는 퀵 버튼 (`피드백`) — 클릭 시 즉시 피드백 작성 모달 또는 `피드백` 탭으로 이동
  3. **설정 · 백업 버튼:** 톱니바퀴 아이콘 또는 버튼 (클릭 시 설정·백업 모달 오픈)
  4. **오른쪽 상단 프로필:**
     - 비로그인 시: `Google 로그인` 버튼
     - 로그인 시: **Google 프로필 아바타(사진 또는 이름 이니셜)** + 개발자 계정일 경우 `DEV` 배지 표시
     - 프로필 클릭 시 드롭다운: 사용자 이름/이메일, 마지막 동기화 시각, 수동 동기화, 로그아웃, (개발자 전용) `개발자 DB 관리` 메뉴

### 2.2 새로운 디자인 시스템 (`tokens.css`)
기존의 무거운 네이비/골드 글래스모피즘을 벗어나, **장시간 학습·필기·기록에 눈이 편안한 모던 미니멀 디자인**으로 개편합니다.
- **라이트 모드 (기본):** 깨끗한 웜 화이트/슬레이트 배경(`#F8FAFC`), 순백 카드(`#FFFFFF`), 1px 미세 보더(`#E2E8F0`), 딥 슬레이트 잉크(`#0F172A`), 포인트 컬러는 차분한 인디고/블루(`#3B82F6` 또는 `#4F46E5`)
- **다크 모드 지원:** 야간 학습·필기 시 눈부심을 줄이는 다크 슬레이트(`#0B1120` 배경 / `#1E293B` 카드)
- **모바일·태블릿 최적화:** 캘린더/시간표/필기 캔버스는 터치 타겟 최소 44px 확보 및 제스처 충돌 방지(`touch-action: none` on Canvas)

---

## 3. 데이터베이스(Google Drive) 및 JSON 스키마 설계

모든 데이터는 사용자의 Google Drive **`appDataFolder`**에 JSON 파일로 저장됩니다. 5~10년 장기 사용과 강의노트 필기 데이터 용량을 고려해 **4종류로 파일을 분리**합니다.

### 3.1 파일 분리 구조
| 파일명 | 용도 | 로드 시점 |
| :--- | :--- | :--- |
| `config.json` | 사용자 이름, 테마, 대학 시간표(학기별), 고정 수입/고정 지출, 반복 일정 규칙, 스키마 버전 | 앱 시작 시 즉시 로드 |
| `year-YYYY.json` | 해당 연도의 **투두 리스트, 캘린더/오늘 통합 일정, 변동 지출, 납부 체크, 일일 메모** | 앱 시작 시 올해 파일 1개만 로드 (과거 연도 조회 시 추가 로드) |
| `notes-index.json` | 강의노트 전체 목록 메타데이터 (노트 ID, 과목명, 제목, 수정 시각, 미리보기 텍스트) | `강의노트` 탭 진입 시 로드 |
| `note-<id>.json` | 특정 강의노트 1개의 본문 텍스트 + 필기 스트로크(벡터 좌표) 데이터 | 사용자가 해당 노트를 열 때만 Lazy Load |

### 3.2 상세 JSON 스키마 (`TypeScript` 인터페이스 기준)

#### ① `config.json`
```typescript
interface ConfigData {
  schemaVersion: 2;
  updatedAt: number;
  profile: {
    displayName: string;
    theme: 'light' | 'dark' | 'system';
  };
  // 요일별 반복 일정 (예: 매주 목요일 일정 등)
  recurringSchedules: Array<{
    id: string;
    time: string;        // "09:00"
    title: string;
    memo?: string;
    days: number[];      // 0(월) ~ 6(일), 매일이면 [0,1,2,3,4,5,6]
  }>;
  // 대학 시간표 (학기별 관리)
  timetables: Array<{
    id: string;
    semester: string;    // 예: "2027-1학기"
    courses: Array<{
      id: string;
      name: string;      // 과목명
      professor?: string;
      room?: string;     // 강의실
      color: string;     // 과목 색상 코드
      slots: Array<{
        day: number;     // 0(월) ~ 5(토)
        startTime: string; // "09:00"
        endTime: string;   // "10:15"
      }>;
    }>;
  }>;
  activeTimetableId: string;
  // 가계부 고정 항목
  incomes: Array<{ id: string; name: string; amount: number }>;
  bills: Array<{ id: string; name: string; amount: number; due: number; cat: string }>;
}
```

#### ② `year-YYYY.json`
```typescript
interface YearData {
  schemaVersion: 2;
  year: number;
  updatedAt: number;
  // [핵심] 메인(오늘)과 캘린더가 공유하는 단일 일정 저장소
  // key: "YYYY-MM-DD"
  events: Record<string, Array<{
    id: string;
    time: string;        // "14:00" (시간 미지정 시 "")
    title: string;
    memo?: string;
    done: boolean;       // 오늘 탭에서 체크 가능
    source?: 'today' | 'calendar'; // 생성 위치 기록(참고용)
  }>>;
  // 반복 일정의 날짜별 완료 체크 (key: "YYYY-MM-DD", value: 완료된 recurringSchedule id 배열)
  recurringDone: Record<string, string[]>;
  // [신규] 투두 리스트 (계획 퍼센트 계산의 핵심)
  // key: "YYYY-MM-DD"
  todos: Record<string, Array<{
    id: string;
    title: string;
    done: boolean;
    priority?: 'high' | 'normal';
  }>>;
  // 일일 메모
  notes: Record<string, string>;
  // 가계부 변동 지출 및 월별 고정지출 납부 여부
  expenses: Array<{ id: string; date: string; amount: number; cat: string; memo: string }>;
  paidBills: Record<string, Record<string, boolean>>; // { "2027-03": { [billId]: true } }
}
```

#### ③ `notes-index.json` & `note-<id>.json` (강의노트 + 실제 필기)
```typescript
interface NotesIndex {
  schemaVersion: 2;
  items: Array<{
    id: string;
    courseName: string;  // 과목명 (시간표 과목과 연결 가능)
    title: string;
    updatedAt: number;
    hasHandwriting: boolean;
  }>;
}

interface Stroke {
  id: string;
  color: string;
  width: number;
  tool: 'pen' | 'highlighter';
  // [x, y, pressure] 정규화 좌표 배열 (0~1000 기준 좌표계로 기기 해상도 무관하게 렌더링)
  points: Array<[number, number, number]>;
}

interface LectureNoteData {
  id: string;
  schemaVersion: 2;
  courseName: string;
  title: string;
  textContent: string;   // 키보드 입력 텍스트 영역
  strokes: Stroke[];     // 실제 Canvas 필기 벡터 데이터
  canvasHeight: number;  // 무한/확장 스크롤 지원용 높이
  updatedAt: number;
}
```

### 3.3 기존 `2027플래너.html` (`planner2027.v1`) 백업 호환 마이그레이션
- 설정·백업 모달에서 기존 단일 HTML 파일의 백업 JSON을 업로드하면:
  - `schedule` → `config.recurringSchedules` (매일 반복)
  - `oneoff[date]` + `events[date]` → `year-YYYY.events[date]`로 통합 병합
  - `reminders` → 오늘 날짜 `todos`로 이관
  - `incomes`, `bills`, `expenses`, `paid` → 새 가계부 스키마로 이관
  - 삭제된 `trackers`, `habits`, `beauty`, `groceries`, `rules`는 안전하게 무시(또는 필요 시 메모로 아카이브)

---

## 4. 핵심 기능 상세 설계

### 4.1 메인(`오늘`) ↔ `캘린더` 양방향 자동 연동
- **단일 진실 공급원(Single Source of Truth):**
  - 기존 HTML은 `oneoff`와 `events`가 분리되어 있었으나, 새 설계에서는 `year-YYYY.events[date]` **하나의 데이터 소스**를 `TodayPage`와 `CalendarPage`가 함께 구독합니다.
- **동작 흐름:**
  1. `오늘` 탭의 `[요일] 일정` 카드에서 특정 날짜(예: 목요일) 일정을 추가·수정·삭제하면 `year-YYYY.events[date]`가 갱신되고, `캘린더` 탭의 해당 날짜 셀에도 즉시 표시됩니다. (반복 체크 시 `config.recurringSchedules`에 저장되어 매주 해당 요일에 표시)
  2. 반대로 `캘린더` 탭에서 날짜를 클릭해 일정을 추가·수정·삭제해도 `year-YYYY.events[date]`가 갱신되어 `오늘` 탭의 해당 요일 일정 및 `다가오는 일정` 카드에 즉시 반영됩니다.

### 4.2 계획 퍼센트(%) 계산 (투두 리스트 기반)
- 기존 `일정 + 자기관리 + 트래커 + 습관` 4분할 계산을 **투두 리스트 중심**으로 단순화합니다.
- `오늘` 탭 상단 도넛 차트:
  - **투두 리스트 완료율** + **오늘 일정 완료율**을 합산(또는 투두 리스트 단독/일정 분리 선택 표시)하여 직관적인 `0% ~ 100%` 달성률을 표시합니다.
  - 주간 날짜 이동 바의 미니 링(`--p`) 역시 해당 날짜의 투두+일정 완료율을 실시간으로 반영합니다.

### 4.3 강의노트 실제 필기 에디터
- **입력 방식:** `Pointer Events API` (`pointerdown`, `pointermove`, `pointerup`)를 사용하여 마우스, 터치, 스타일러스 펜(필압 `e.pressure`)을 모두 지원합니다.
- **기능:** 펜/형광펜 전환, 색상 4~6종, 굵기 3단계, 지우개(스트로크 단위 삭제), 실행 취소(Undo)/다시 실행(Redo), 텍스트 메모 영역 병행.
- **성능 및 저장:** 스트로크는 좌표 간소화(Ramer-Douglas-Peucker 등)를 거쳐 용량을 최소화하며, 수정 후 2초 디바운싱으로 로컬 캐시 및 `note-<id>.json`에 저장됩니다.

### 4.4 피드백 기능 & 개발자(관리자) 모드
- **피드백 수집 구조 (Zero-Backend 대응):**
  - BYOS 구조상 타인의 Google Drive에는 접근할 수 없으므로, **피드백 전송만** 개발자가 지정한 경량 엔드포인트(예: Cloudflare Workers 무료 티어 / Google Apps Script 웹훅 / Formspree 등)로 전송합니다.
  - 전송 데이터: `{ category: '버그' | '기능요청' | '기타', message, appVersion, deviceInfo, createdAt, senderEmail(선택) }` (플래너 개인 데이터는 절대 전송하지 않음).
- **개발자 버전 로그인 및 관리 UI:**
  - `VITE_DEV_EMAILS` 환경변수(또는 공개 가능한 개발자 식별자)와 OAuth 로그인된 사용자 이메일을 비교하여 개발자 UI(`DEV` 배지 + `개발자 콘솔`)를 활성화합니다.
  - **보안 주의:** 클라이언트 코드에 관리자 비밀키를 넣지 않습니다. 개발자가 피드백 목록을 조회/상태 변경할 때는 피드백 서버(예: Cloudflare Worker)에 **Google ID Token(또는 OAuth 토큰 검증)**을 보내 서버 측에서 개발자 이메일 여부를 2차 검증한 뒤 데이터를 반환하도록 설계합니다.
  - **개발자 콘솔 기능:**
    1. **DB(Drive) 인스펙터:** `appDataFolder` 내 파일 목록, 파일별 용량, `modifiedTime`, 로컬 캐시와의 동기화 상태 및 충돌 로그 확인
    2. **피드백 관리함:** 사용자들이 보낸 피드백 목록 열람 및 처리 상태 변경

---

## 5. 인증 · 동기화 · 보안 업데이트 명세

### 5.1 Google Drive 동기화 및 충돌 방지 흐름
1. **초기 로드:** 로컬 캐시(IndexedDB)로 0.1초 내 화면 즉시 렌더링 → 백그라운드에서 Google Drive `config.json` 및 `year-YYYY.json`의 `modifiedTime` 확인 후 최신 데이터 병합.
2. **디바운싱 저장:** 사용자 수정 후 2.5초 대기 뒤 Drive API `PATCH /upload/drive/v3/files/{fileId}` 호출.
3. **충돌 감지 (`modifiedTime` 비교):**
   - 업로드 직전 `GET /drive/v3/files/{fileId}?fields=modifiedTime` 확인.
   - 로컬이 마지막으로 동기화한 `modifiedTime`보다 Drive 파일이 더 최신이면 덮어쓰기를 중단하고, **충돌 알림 모달**을 띄워 `[최신 데이터 불러오기]` / `[내 변경사항 덮어쓰기]` 선택을 제공합니다.

### 5.2 보안 강화 체크리스트
| 항목 | 적용 설계 |
| :--- | :--- |
| **Drive 최소 권한** | `https://www.googleapis.com/auth/drive.appdata` 스코프만 사용 (일반 드라이브 파일 접근 불가) |
| **토큰 저장 금지** | Access Token은 React/JS 메모리 변수에만 보관 (`localStorage`, `sessionStorage`, `cookie` 저장 금지) |
| **Cloudflare Pages `_headers`** | 엄격한 CSP 적용: `default-src 'self'; script-src 'self' https://accounts.google.com; connect-src 'self' https://www.googleapis.com https://accounts.google.com <피드백_웹훅_도메인>; img-src 'self' data: https://*.googleusercontent.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none';` |
| **XSS & JSON 인젝션 방어** | React 기본 이스케이프 유지 (`dangerouslySetInnerHTML` 금지), JSON 백업 가져오기 시 허용된 키만 추출(화이트리스트 파싱)해 Prototype Pollution(`__proto__`) 차단 |
| **OAuth 접근 제한** | Google Cloud Console OAuth 동의 화면을 `Testing` 모드로 유지, 허가된 지인만 Test Users로 등록 및 배포 Origin 1개만 승인 |
| **GitHub 업로드 보안** | `.gitignore`로 `.env*`, 인증 키, 로컬 빌드/캐시 파일 제외. 공개 저장소에는 `.env.example`만 포함하고, `Client ID`나 개발자 식별자는 환경변수로 분리 |
| **고유 ID·비밀번호 암호화** | Web Crypto API(`crypto.subtle`) 기반 보안 모듈(`crypto.ts`): ① 개발자/사용자 고유 ID(`sub`·이메일)는 평문 저장 대신 `SHA-256` 단방향 해시 비교, ② 로컬 잠금 비밀번호(PIN)는 `PBKDF2`(100,000+ iterations, Salt)로 키 파생 후 해시 검증, ③ 로컬 캐시 및 암호화 백업은 `AES-GCM(256-bit)` 암호화 저장 지원 |
