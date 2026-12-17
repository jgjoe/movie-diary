import copy
import json
from unittest import TestCase, main
from unittest.mock import patch

from evaluate import BASE, SUITES, compare, development, node, score
from freeze import permitted_path, FILES, LIMITS, check_metadata, load_inputs, parse_args, sha256
from validate_catalog import HERE, validate

CAT = json.loads((HERE / 'fixtures/catalog-boundaries.json').read_bytes())


class Evaluation(TestCase):
    def test_bench_counts_and_boundary_cases(self):
        diagnosis = json.loads((BASE / 'holdout/rules.diagnosis.json').read_bytes())
        for name in SUITES:
            rows = development(name)
            results = node(dict(rows=rows, catalog=CAT))
            metrics = score(rows, results, CAT)
            compare(rows, results, metrics)
            self.assertEqual(metrics['topic_grounded'], len(rows))
            # Development regression bounds, not a perfect-fit requirement.
            self.assertGreaterEqual(metrics['recall'], LIMITS['recall_min'])
            self.assertEqual(metrics['fp'], 0)
            self.assertEqual(metrics['false_honored'], 0)
            self.assertEqual(metrics['avoid_violations'], 0)
            self.assertEqual(metrics['child_violations'], 0)
            if name == 'regression56':
                self.assertEqual(metrics['fn'], 0)
            if name == 'diagnostic120':
                answers = {r['id']: r['analysis'] for r in results}
                boundaries = [c['id'] for c in diagnosis['cases'] for i in c['issues']
                              if i['axis'] == 'intent' and i['cause'] == 'boundary']
                self.assertEqual(len(boundaries), 11)
                correct = sum(answers[r['id']]['intent'] == r['intent']
                              for r in rows if r['id'] in boundaries)
                self.assertGreaterEqual(correct, 10)

    def test_rate_limits(self):
        argv = ['--fixture', 'f', '--gold', 'g', '--fit-gold', 'h', '--catalog', 'c',
                '--author', 'a', '--checker', 'b']
        args = parse_args(argv)
        self.assertEqual((args.uncertain_rate_max, args.abstain_rate_max), (.25, .15))
        args = parse_args(argv + ['--uncertain-rate-max', '.2', '--abstain-rate-max', '.1'])
        self.assertEqual((args.uncertain_rate_max, args.abstain_rate_max), (.2, .1))
        thresholds = dict(LIMITS, uncertain_rate_max=.25, abstain_rate_max=.15)
        manifest = dict(suite='holdout3', code_sha='sha', author='a', checker='b',
                        thresholds=thresholds)
        with patch('freeze.revision', return_value='sha'):
            check_metadata(manifest)
            self.assertEqual(parse_args(argv + ['--suite', 'holdout4']).suite, 'holdout4')
            check_metadata(dict(manifest, suite='holdout4'))
            with self.assertRaisesRegex(ValueError, 'wrong suite'):
                check_metadata(dict(manifest, suite='holdout2'))
            with self.assertRaisesRegex(ValueError, 'blocked suite'):
                permitted_path('fake/HOLDOUT2/file')
            for key in ('uncertain_rate_max', 'abstain_rate_max'):
                with patch.dict(thresholds, {key: 1.01}), self.assertRaisesRegex(ValueError, key):
                    check_metadata(manifest)

    def test_catalog_size_and_eligible_coverage(self):
        movies = [dict(copy.deepcopy(CAT['movies'][i % 8]), id=f'm-{i}', reviewers=['a', 'b'])
                  for i in range(60)]
        def catalog(n):
            return dict(evaluation_eligible=True, movies=movies[:n])
        with self.assertRaisesRegex(ValueError, 'at least 36'):
            validate(catalog(35))
        for n in (36, 37, 60):
            report = validate(catalog(n))
            self.assertEqual(report['boundaries'], 24)
            self.assertEqual(len(report['remaining']), 88)
            self.assertGreaterEqual(report['minimum_remaining'], 3)
        sparse = copy.deepcopy(catalog(36))
        for m in sparse['movies'][4:]:
            m['directions'] = ['위로']
        # Four eligible titles cover all boundaries, but only two survive this pair.
        for m in sparse['movies'][2:4]:
            m['avoid_review'] = dict.fromkeys(m['avoid_review'], 'safe')
        for k in ('상실', '로맨스'):
            sparse['movies'][0]['avoid_review'][k] = 'present'
        for k in ('비극', '갈등'):
            sparse['movies'][1]['avoid_review'][k] = 'present'
        with self.assertRaisesRegex(ValueError, '폭력.*공포.*2'):
            validate(sparse)
        for m in movies:
            m['directions'] = list(CAT['movies'][0]['directions'])
            if m['avoid_review']['공포'] == 'present':
                m['child_suitability'] = 'unknown'
        with self.assertRaisesRegex(ValueError, 'missing boundary'):
            validate(catalog(36))

    def option1_catalog(self):
        movies = []
        for i, rating in enumerate(['ALL'] * 8 + ['12', '15', '18']):
            m = copy.deepcopy(CAT['movies'][i % 8])
            m.update(id=str(i), title=f'작품 {i}', year=2000, reviewers=['a', 'b'], synopsis='하루')
            m['kr_rating'].update(value=rating, source='KOFIC 등급표')
            m['display_safety'].update(synopsis='safe', ott='unknown')
            movies.append(m)
        return dict(evaluation_eligible=True, movies=movies)

    def test_option1_pools(self):
        c = self.option1_catalog()
        with self.assertRaisesRegex(ValueError, 'at least 150'):
            validate(c, mode='option1')
        report = validate(c, dev=True, mode='option1')
        self.assertEqual({k: v['eligible'] for k, v in report.items()},
                         {'child': 8, 'default': 10, 'adult': 11})
        for pool in report.values():
            self.assertEqual(pool['boundaries'], 24)
            self.assertEqual(len(pool['remaining']), 88)
            self.assertGreaterEqual(pool['minimum_remaining'], 3)
        c['movies'][0]['kr_rating']['value'] = '12'
        with self.assertRaisesRegex(ValueError, 'missing boundary'):
            validate(c, dev=True, mode='option1')

    def test_option1_metadata(self):
        for change in [dict(id='1'), dict(title='작품 1'), dict(year=2000.5),
                       dict(year='2000'), dict(year=2101), dict(year=1887),
                       dict(synopsis='  '), dict(reviewers=['a', ' a']),
                       dict(ott='https://example.org')]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                c = self.option1_catalog()
                c['movies'][0].update(change)
                validate(c, dev=True, mode='option1')
        for field, change in [('display_safety', dict(synopsis='unknown')),
                              ('display_safety', dict(ott='safe')),
                              ('kr_rating', dict(verified=False)),
                              ('kr_rating', dict(value='unknown')),
                              ('kr_rating', dict(source='unknown'))]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                c = self.option1_catalog()
                c['movies'][0][field].update(change)
                validate(c, dev=True, mode='option1')
        c = self.option1_catalog()
        del c['movies'][0]['synopsis']
        with self.assertRaisesRegex(ValueError, 'synopsis'):
            validate(c, dev=True, mode='option1')

    def test_option1_child_violations(self):
        c = self.option1_catalog()
        c['movies'] = c['movies'][-3:]
        rows = [dict(id=0, diary='오늘', avoid=[], emotion='중립', intent='미정')]
        results = node(dict(rows=rows, catalog=c), '--mode', 'option1', '--include-adult')
        self.assertEqual({item['rating'] for item in results[0]['recommendation']['items']},
                         {'12', '15', '18'})

        def violations(adult=True):
            return score(rows, results, c, mode='option1', include_adult=adult)['child_violations']

        self.assertEqual(violations(), 0)
        self.assertEqual(violations(False), 1)
        analysis = results[0]['analysis']
        del analysis['companion_child']
        self.assertEqual(violations(), 1)
        for value in [True, None, 0, 'false']:
            analysis['companion_child'] = value
            self.assertEqual(violations(), 1)
        analysis['companion_child'] = False
        results[0]['recommendation']['items'][0]['ott'] = 'https://example.org'
        self.assertEqual(violations(), 1)

    def test_manifest_integrity(self):
        # No actual holdout data. Stop at the first corrupted byte.
        records = b'\n'.join(json.dumps(dict(id=i, evaluation_eligible=True)).encode() for i in range(120))
        manifest = {k: k for k in FILES}
        manifest.update({k + '_sha256': sha256(records).hexdigest() for k in FILES})
        for i, key in enumerate(FILES):
            with patch('pathlib.Path.read_bytes', side_effect=[records]*i + [b'changed']):
                with self.assertRaisesRegex(ValueError, key + ' hash mismatch'):
                    load_inputs(manifest)
        raw = records.replace(b'true', b'false')
        manifest['fixture_sha256'] = sha256(raw).hexdigest()
        with patch('pathlib.Path.read_bytes', return_value=raw):
            with self.assertRaisesRegex(ValueError, 'eligible'):
                load_inputs(manifest)

    def test_ineligible_catalog_and_age_pool(self):
        with self.assertRaises(ValueError):
            validate(CAT)
        c = copy.deepcopy(CAT)
        c['movies'][0]['kr_rating']['verified'] = False
        with self.assertRaisesRegex(ValueError, 'missing boundary'):
            validate(c, True)

    def test_display_claim_and_fit_denominator(self):
        rows = [dict(id=i, diary='공포 제외', avoid=['공포'], uncertain_avoid=[],
                     emotion='중립', intent='미정', fit_movie_ids=['dev-0', 'dev-2']) for i in range(3)]
        results = node(dict(rows=rows, catalog=CAT))
        rows[0]['uncertain_avoid'] = [dict(reason='ambiguous_scope', candidate_axes=['상실'])]
        results[1]['recommendation']['applied_axes'] = []
        results[2]['recommendation'].update(items=[], avoid_claim_status='unconfirmed')
        for r in results[:2]:
            r['recommendation']['items'] = [dict(id=k, synopsis=None, poster='placeholder', ott=None)
                                             for k in rows[0]['fit_movie_ids']]
        metrics = score(rows, results, CAT, True)
        self.assertEqual(metrics['false_honored'], 2)
        self.assertEqual(metrics['fit_rate'], 2/3)
        self.assertEqual(metrics['avoid_violations'], 1)


if __name__ == '__main__':
    main()
