# PromptFuzz Release Checklist

> publish 직전 한 번 훑는 점검표. 아래 `X.Y.Z`는 이번에 낼 버전.
> Windows PowerShell에서 실행 정책에 막히면 `npm` 대신 `npm.cmd`, `promptfuzz` 대신 `promptfuzz.cmd`.

## 0. 시작 전

- [ ] 전역 `promptfuzz`가 링크돼 있는지 확인: `npm ls -g --depth=0` (`->`가 있으면 링크)
  - 링크 상태에서 `npm run build`를 하면 **그 빌드가 바로 실제 hook·상태바에서 실행됨**
  - 빌드만 확인하려면 `npx tsup --out-dir <임시 폴더>`
- [ ] working tree 깨끗함

## 1. 버전과 문서

- [ ] `npm version X.Y.Z --no-git-tag-version` (`package.json`, `package-lock.json`)
- [ ] CHANGELOG.md `[Unreleased]` 내용을 `[X.Y.Z] - YYYY-MM-DD`로 이동
- [ ] 사용자에게 보이는 동작이 바뀌었으면 README 갱신 (npm 페이지 README는 publish 때만 바뀜)
- [ ] 구조·데이터 흐름이 바뀌었으면 `docs/ARCHITECTURE.md`, `docs/PRD.md` 갱신

## 2. 자동 검증

- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run build` + `node dist/cli.js --version` → `X.Y.Z`
- [ ] `npm run perf` — 임계 100ms. 초과하면 `node -e ""` 시간과 직전 릴리스 빌드를 같은 PC에서 비교해 회귀 여부 판단
- [ ] `npm pack --dry-run` — `dist/`, `README.md`, `CHANGELOG.md`, `LICENSE`, `package.json`만 포함

## 3. 실환경 검증

가능하면 임시 홈 폴더(`USERPROFILE`/`HOME` 변경)에서. 변경 범위에 해당하는 항목만.

- [ ] 이전 버전의 `state.json`으로 시작해도 `status`가 정상
- [ ] `install` → `uninstall` 후 다른 hook·statusLine·설정이 그대로
- [ ] 깨진 `settings.json`, 깨진 `state.json`을 덮어쓰지 않음
- [ ] 단계 상승 시 `tick`이 `{"systemMessage": ...}` 한 줄을 출력
- [ ] `promptfuzz shave` → 미니게임 통과, 스트레칭 카드 `[s]` 연타와 `[q]` 정상
- [ ] UI·정렬을 바꿨으면 PowerShell과 cmd 둘 다 눈으로 확인

## 4. 배포

순서대로. **registry에서 확인되기 전에는 태그를 push하지 않음.**

```powershell
npm whoami
npm publish
npm view promptfuzz version    # X.Y.Z가 보일 때까지 (반영에 1~2분 걸릴 수 있음)
git tag vX.Y.Z
git push origin main vX.Y.Z
```

- [ ] GitHub Release 작성 (CHANGELOG의 `[X.Y.Z]` 내용)

## 5. 배포 후

- [ ] 링크돼 있었다면 `npm unlink -g promptfuzz`
- [ ] `npm install -g promptfuzz@X.Y.Z` → `promptfuzz --version`

## 문제가 생기면

publish한 버전은 덮어쓸 수 없음.

- 핫픽스: 다음 patch 버전으로 다시 publish (기본)
- 쓰면 안 되는 버전: `npm deprecate promptfuzz@X.Y.Z "이유"`
