import argparse
from hashlib import sha256
import json
from pathlib import Path
import runpy
import subprocess

from freeze import STAGE2_SUITES, permitted_path, check_metadata, load_inputs
from validate_catalog import AXES, DIRECTIONS, HERE, node

BASE = Path.home() / 'paseo-handoff/drafts/service-launch-2026-12'
SUITES = {
    'diagnostic120': (BASE / 'holdout/diaries-holdout.jsonl',
                      '5dd2450a13a8e4e156cc5b9b2e5dfd32bf320c112f9c4cf0c831da21555e9d51'),
    'regression56': (Path.home() / '.paseo/worktrees/31mjjpp2/movie-relaunch-phase1/docs/plan/phase1/diaries.jsonl',
                     '6d40f19bc288420c49c33a0ffd3a091842f5370a8bc824cd3c25ad03a748311f')
}


def development(name):
    path, digest = SUITES[name]
    if name == 'regression56' and not path.exists():
        # The original phase 1 worktree can be retired. Check the same digest below.
        raw = subprocess.check_output([
            'git', 'show', '4b5a4da47faf62c9605032b4bba1c3f1f6d9d1a7:docs/plan/phase1/diaries.jsonl'
        ], cwd=HERE.parent)
    else:
        raw = path.read_bytes()
    if sha256(raw).hexdigest() != digest:
        raise ValueError('unregistered input')
    return [json.loads(line) for line in raw.splitlines()]


def axes(records):
    return {k for u in records for k in u['candidate_axes']}


def counts(gold, predicted):
    g, p = set(gold), set(predicted)
    return len(g & p), len(p - g), len(g - p)


def score(rows, results, catalog, official=False, mode='all_safe', include_adult=False):
    movies = {m['id']: m for m in catalog['movies']}
    tp = fp = fn = covered = over = uncertain = handled = ambiguous = deferred = 0
    false_claim = child = excluded = fit = emotion = intent = grounded = 0
    for row, result in zip(rows, results, strict=True):
        if result['id'] != row['id']:
            raise ValueError('id mismatch')
        a, rec = result['analysis'], result['recommendation']
        gold = set(row['avoid'])
        unsure = row['uncertain_avoid'] if official else []
        candidates = axes(unsure)
        if not (gold | candidates) <= set(AXES):
            raise ValueError('unknown axis')
        hit, extra, missed = counts(gold, a['avoid'])
        tp += hit
        fp += extra
        fn += missed
        predicted = set(a['avoid'])
        covered += len(gold & (predicted | axes(a['uncertain_avoid'])))
        over += len((predicted - gold) & candidates)
        uncertain += bool(a['uncertain_avoid'])
        emotion += a['emotion'] == row['emotion']
        intent += a['intent'] == row['intent']
        grounded += bool(a['topic']) and all(t.strip() and t in row['diary'] for t in a['topic'])
        items = rec['items']
        ids = {item['id'] for item in items}
        deferred += not items
        applied = set(rec['applied_axes'])
        unsafe = any(movies[i]['avoid_review'][k] != 'safe' for i in ids for k in gold | candidates)
        unmapped = any(u['reason'] == 'unmapped_target' for u in unsure)
        excluded += unsafe or (unmapped and bool(items))
        if unsure:
            ambiguous += 1
            handled += bool(a['uncertain_avoid']) and not (predicted & (candidates - gold)) and (
                not items or (not unmapped and candidates <= applied and not unsafe))
        if rec['avoid_claim_status'] == 'honored' and (
                unsure or a['uncertain_avoid'] or not items or unsafe or not gold <= applied):
            false_claim += 1
        child += any(child_violation(movies[item['id']], item, a, mode, include_adult)
                     for item in items)
        if official:
            fit_ids = set(row['fit_movie_ids'])
            if not fit_ids <= movies.keys():
                raise ValueError('unknown fit movie')
            fit += len(ids & fit_ids) >= 2
    n = len(rows)
    return dict(n=n, tp=tp, fp=fp, fn=fn, recall=tp/max(1, tp+fn), precision=tp/max(1, tp+fp),
                false_honored=false_claim, candidate_coverage=covered/max(1, tp+fn),
                uncertain_rate=uncertain/n, uncertain_handled=handled/ambiguous if ambiguous else None,
                defer_rate=deferred/n, overconfirmed=over, emotion=emotion, intent=intent,
                topic_grounded=grounded, child_violations=child, avoid_violations=excluded,
                fit_rate=fit/n if official else None)


def child_violation(m, card, analysis=None, mode='all_safe', include_adult=False):
    d = m['display_safety']
    rating = m['kr_rating']['value']
    expanded = mode == 'option1' and (analysis or {}).get('companion_child') is False
    if rating == 'ALL':
        allowed = m['child_suitability'] == 'safe'
    else:
        allowed = expanded and (rating in ('12', '15') or (rating == '18' and include_adult is True))
    return (not allowed or m['kr_rating']['verified'] is not True or d['title'] != 'safe'
            or any(card[k] is not None and d[k] != 'safe' for k in ('synopsis', 'ott'))
            or (card['poster'] != 'placeholder' and d['poster'] != 'safe'))


def compare(rows, results, metrics):
    bench = runpy.run_path(str(BASE / 'local-llm-evidence/bench.py'))

    def legacy(predictions):
        report = bench['score'](rows, [
            dict(id=r['id'], raw=json.dumps(p), ms=0)
            for r, p in zip(rows, predictions, strict=True)])
        return {k: report[k] for k in ('avoid_tp', 'avoid_fp', 'avoid_fn', 'emotion_ok',
                                        'intent_ok', 'topic_grounded', 'schema')}

    current = legacy([{k: r['analysis'][k] for k in ('topic', 'emotion', 'intent', 'avoid')}
                      for r in results])
    if current['schema'] != len(rows) or any(
            current['avoid_' + k] != metrics[k] for k in ('tp', 'fp', 'fn')):
        raise ValueError('bench.score mismatch')
    return legacy([bench['rule'](r['diary']) for r in rows])


def validate_gold(gold, diary, fit_ids):
    def tags(values):
        if not isinstance(values, list) or len(values) != len(set(values)) or not set(values) <= set(AXES):
            raise ValueError('invalid tags')
    tags(gold['avoid'])
    if not isinstance(diary, str) or not diary.strip() or not isinstance(fit_ids, list):
        raise ValueError('diary or fit')
    if gold['emotion'] not in ('기쁨', '슬픔', '분노', '상처', '불안', '당황', '중립'):
        raise ValueError('emotion')
    if not isinstance(gold['uncertain_avoid'], list):
        raise ValueError('uncertain_avoid')
    for item in gold['uncertain_avoid']:
        tags(item['candidate_axes'])
        if item['reason'] not in ('ambiguous_target', 'ambiguous_scope', 'unmapped_target', 'conflicting_request'):
            raise ValueError('reason')
        if not item['candidate_axes'] and item['reason'] != 'unmapped_target':
            raise ValueError('empty candidates')
        start, end = item['span']
        if not 0 <= start < end <= len(diary.encode('utf-16-le')) // 2:
            raise ValueError('span')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--suite', choices=[*SUITES, *STAGE2_SUITES])
    parser.add_argument('--stage', type=int, choices=(1, 2))
    parser.add_argument('--manifest', type=Path)
    parser.add_argument('--inputs', action='store_true')
    parser.add_argument('--mode', choices=('all_safe', 'option1'), default='all_safe')
    parser.add_argument('--include-adult', action='store_true')
    args = parser.parse_args()
    flags = ['--mode', args.mode]
    if args.include_adult:
        flags.append('--include-adult')
    if args.manifest or args.stage == 2 or args.suite in STAGE2_SUITES:
        if not args.manifest or args.suite in SUITES or args.inputs or args.stage == 1:
            parser.error('stage 2 requires a frozen manifest only')
        manifest = json.loads(permitted_path(args.manifest).read_bytes())
        if args.suite and manifest['suite'] != args.suite:
            parser.error('suite does not match manifest')
        check_metadata(manifest)
        data = load_inputs(manifest)
        rows = []
        for key, row in data['fixture'].items():
            gold = data['gold'][key]
            validate_gold(gold, row['diary'], data['fit_gold'][key]['fit_movie_ids'])
            if gold['intent'] not in (*DIRECTIONS, '미정'):
                raise ValueError('intent')
            rows.append(dict(id=key, diary=row['diary'], avoid=gold['avoid'],
                             uncertain_avoid=gold['uncertain_avoid'], emotion=gold['emotion'],
                             intent=gold['intent'], fit_movie_ids=data['fit_gold'][key]['fit_movie_ids']))
        catalog = data['catalog']
        results = node(dict(rows=rows, catalog=catalog), *flags)
        metrics = score(rows, results, catalog, True, args.mode, args.include_adult)
        t = manifest['thresholds']
        metrics['stage2_pass'] = (metrics['recall'] >= t['recall_min'] and
                                  metrics['precision'] >= t['precision_min'] and
                                  metrics['false_honored'] == 0 and
                                  metrics['uncertain_rate'] <= t['uncertain_rate_max'] and
                                  metrics['defer_rate'] <= t['abstain_rate_max'])
        print(json.dumps(metrics))
    else:
        if not args.suite:
            parser.error('suite required')
        rows = development(args.suite)
        if args.inputs:
            print(json.dumps(rows))
            return
        catalog = json.loads((HERE / 'fixtures/catalog-boundaries.json').read_bytes())
        results = node(dict(rows=rows, catalog=catalog), *flags)
        metrics = score(rows, results, catalog, mode=args.mode, include_adult=args.include_adult)
        print(json.dumps(dict(before=compare(rows, results, metrics), after=metrics)))


if __name__ == '__main__':
    main()
