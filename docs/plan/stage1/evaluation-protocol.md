# 평가 절차

1a는 기기 내 코드와 개발 회귀, 1b는 실제 영화 36편 이상(필요 시 60편)의 독립 검토, 1c는 독립 일기 120건과 정답 작성이다. 1b·1c의 평가자와 조정자, 작성 주체는 별도 결정 사항이다.

`Start-Task.ps1:77`이 로컬 `refs/heads/<Base>`만 확인하므로 fetch 후 `origin/main`이 `210625a505c97079398aa8895bbed5ae05b68b88`인지 확인하고 git worktree add --no-track으로 직접 분기했다.

## 개발 재현

저장소 루트에서 Node 22.21.1, Python 3.14.7로 실행했다. `npm --prefix frontend ci` 후 아래 명령을 쓴다. 개발 입력은 evaluate.py의 SUITES에 등록한 로컬 경로와 고정 SHA-256으로 검증한다. 원본과 bench.py, rules.diagnosis.json은 저장소에 복사하지 않는다.

```sh
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix frontend run build
python -B evaluation/validate_catalog.py --catalog evaluation/fixtures/catalog-boundaries.json --allow-dev-fixture
python -B evaluation/evaluate.py --suite diagnostic120
python -B evaluation/evaluate.py --suite regression56
python -B evaluation/test_evaluation.py
node evaluation/crosscheck.mjs --suite development
```

run-rules.mjs는 표준 입력 JSON 배열의 id와 diary를 읽는다. run-recommendations.mjs는 rows 배열과 catalog를 담은 객체를 읽는다. crosscheck는 Vite의 ?worker&url로 별도 빌드한 JS 자산을 worker_threads에서 메시지 API와 함께 실행한다. 실제 모바일 실행 시간은 측정하지 않는다.

## 동결과 판정

중간 점검은 holdout3만 사용한다. holdout2는 최종 출시 후보 전 축 동시 1회용으로 봉인한다. 그 전에는 목록·내부 파일 접근 및 공유를 금지한다. 채점 뒤에는 진단용으로만 쓰고 재검증에는 새 독립 세트를 마련한다.

깨끗한 커밋에서 저장소 밖에 있는 JSONL 세 파일과 카탈로그 JSON을 준비한다. 세 JSONL은 같은 고유 id 120개를 각각 갖고 모든 행과 카탈로그에 evaluation_eligible을 true로 명시한다. fixture는 diary, gold는 emotion·intent·avoid·uncertain_avoid, fit_gold는 fit_movie_ids를 포함한다. 개발 자료는 공식 평가에서 거부한다.

`python -B evaluation/freeze.py`에 --fixture, --gold, --fit-gold, --catalog, --author, --checker, --output을 지정한다. 12월 12일 승인된 불확실률 상한 `uncertain_rate_max`은 0.25, 보류율 상한 `abstain_rate_max`는 0.15가 기본이다. 동결 전에 --uncertain-rate-max와 --abstain-rate-max(기존 별칭 --defer-rate-max)로 0~1 사이에서 조정할 수 있다. 채점 출력의 defer_rate가 보류율이다. 외부 경로 evaluation-manifest.json에 코드 SHA, 네 파일 해시, 합격선과 작성자·확인자를 기록하고 독립 보관한다. 이미 있는 파일은 덮어쓰지 않는다. `python -B evaluation/evaluate.py --stage 2 --suite holdout3 --manifest <경로>`에서 같은 clean HEAD와 네 해시를 재확인한다.

- 2단계는 확정 제외 micro 재현율 0.90 이상, 정밀도 0.80 이상, ‘지킴’ 오표시 0건 및 사전 고정한 두 상한 이내여야 한다. 감정과 의도는 참고치다.
- 후보 포함 커버리지는 정답 확정 태그 중 확정 또는 후보로 검출한 비율이다. 불확실 처리율은 불확실 정답 일기 중 불확실성을 인식하고 과확정 없이 보류하거나 후보를 안전하게 거른 비율이다. 과확정은 정답 후보만인 축을 확정한 수다. 불확실률과 보류율은 전체 일기 중 각각 불확실 예측이 있는 비율과 빈 추천 비율이다.
- 최종 공통 기준은 제외·아동 위반 각 0건과 적합작 2편 이상인 일기 비율 80% 이상이다. 빈 결과와 부분 반환도 전체 분모에 포함한다. 실제 영화가 없는 개발 단계에서는 적합률을 산출하지 않는다.
- 카탈로그 검증은 연령 미확인 적격·표시 가능 작품(한국 전체 관람가·아동 적합 확인) 중 6축 × 4방향 각각에 safe와 present가 모두 있는지, 0~2축 제외 후 최소 3편이 남는지 본다. 최소 3편은 시험 풀 구성 기준이다. 실제 추천의 빈자리는 강제로 채우지 않는다.
