import copy
import json
from unittest import TestCase, main
from unittest.mock import patch

from evaluate import BASE, SUITES, compare, development, node, score
from freeze import FILES, load_inputs, sha256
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
            self.assertEqual((metrics['fp'], metrics['fn'], metrics['topic_grounded']), (0, 0, len(rows)))
            if name == 'diagnostic120':
                answers = {r['id']: r['analysis'] for r in results}
                boundaries = [c['id'] for c in diagnosis['cases'] for i in c['issues']
                              if i['axis'] == 'intent' and i['cause'] == 'boundary']
                self.assertEqual(len(boundaries), 11)
                for row in rows:
                    if row['id'] in boundaries:
                        self.assertEqual(answers[row['id']]['intent'], row['intent'])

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
