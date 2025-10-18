# mini-hmr

최소 구성의 Node.js + TypeScript 개발 서버로, Vite처럼 순수 ESM 기반 HMR과 esbuild 번들 빌드를 제공합니다.

## 설치

```bash
npm install
```

## 개발 서버

```bash
npm run dev
# http://localhost:5173 에 접속
```

- 브라우저가 `src/*.ts` 파일을 직접 요청하면 서버가 esbuild로 변환한 뒤 HMR 컨텍스트를 주입합니다.
- 파일을 수정하면 WebSocket을 통해 해당 모듈 경로가 브로드캐스트되고, self-accept 모듈은 모듈 단위로 교체됩니다. accept 콜백이 없으면 전체 리프레시가 일어납니다.

## 빌드

```bash
npm run build
```

- `scripts/build.ts`가 esbuild를 사용해 `dist/main.js`로 번들하고, `public/index.html`을 복사해 엔트리 경로를 `/main.js`로 재작성합니다.

## 정적 서비스

```bash
npm run start
# serve dist
```

## 프로젝트 구조

```
mini-hmr/
├─ package.json        # npm 스크립트 및 devDependencies
├─ tsconfig.json       # TS 컴파일 옵션
├─ server.ts           # dev 서버 + HMR 엔진
├─ hmr-client.js       # 브라우저 측 HMR 클라이언트
├─ scripts/
│  └─ build.ts         # esbuild 번들 스크립트
├─ public/
│  └─ index.html       # 개발용 HTML 템플릿
└─ src/
   ├─ env.d.ts         # import.meta.hot 타입 선언
   ├─ main.ts          # 두 카운터를 병렬 마운트하는 엔트리
   ├─ counter.ts       # 첫 번째 self-accept HMR 카운터
   └─ counter2.ts      # 두 번째 self-accept HMR 카운터 (영역 분리)
```

## 동작 개요

1. dev 서버가 `src/**` 변경을 감시하고 WebSocket을 통해 브라우저로 업데이트 메시지를 보냅니다.
2. 브라우저는 `/@hmr` 모듈(`hmr-client.js`)을 통해 메시지를 받고, self-accept 모듈은 HMR로 교체됩니다.
   - `counter.ts`와 `counter2.ts`는 각각 자신이 담당하는 DOM 영역만 재마운트하므로 서로의 상태를 건드리지 않습니다.
3. 빌드 시 esbuild 번들 + public 복사로 최소한의 배포 결과물을 생성합니다.
