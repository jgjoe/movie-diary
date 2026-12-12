import argparse
import itertools
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
AXES = ('폭력', '공포', '상실', '비극', '로맨스', '갈등')
DIRECTIONS = ('위로', '이어가기', '해소', '기분전환')


def node(payload, *args):
    output = subprocess.check_output(
        ['node', str(HERE / 'run-recommendations.mjs'), *args],
        input=json.dumps(payload).encode())
    return json.loads(output)


def validate(catalog, dev=False):
    if not dev and catalog.get('evaluation_eligible') is not True:
        raise ValueError('development catalog')
    inspected = node({'catalog': catalog}, '--inspect')
    if len(inspected['movies']) != len(catalog['movies']):
        raise ValueError('invalid, duplicate or unresolved movies')
    if not dev:
        if len(catalog['movies']) < 36:
            raise ValueError('expected at least 36 movies')
        for m in catalog['movies']:
            reviewers = m.get('reviewers', [])
            if m['display_safety']['poster'] == 'safe':
                digest = m.get('poster_sha256', '')
                if len(digest) != 64 or set(digest) - set('0123456789abcdef') or m.get('poster') != f'posters/{digest}.webp':
                    raise ValueError('poster binding')
            if not isinstance(reviewers, list) or len(set(reviewers)) != 2 or not all(
                    isinstance(r, str) and r.strip() for r in reviewers):
                raise ValueError('two independent reviewers required')
    pool = inspected['pool']
    counts = {}
    for direction in DIRECTIONS:
        movies = [m for m in pool if direction in m['directions']]
        for axis in AXES:
            states = {m['avoid_review'][axis] for m in movies}
            if not {'present', 'safe'} <= states:
                raise ValueError((direction, axis, 'missing boundary'))
        for n in range(3):
            for keys in itertools.combinations(AXES, n):
                count = sum(all(m['avoid_review'][k] == 'safe' for k in keys) for m in movies)
                if count < 3:
                    raise ValueError((direction, keys, count))
                counts[direction + '/' + '+'.join(keys)] = count
    return {'eligible': len(pool), 'boundaries': 24, 'minimum_remaining': min(counts.values()),
            'remaining': counts}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--catalog', type=Path, required=True)
    parser.add_argument('--allow-dev-fixture', action='store_true')
    args = parser.parse_args()
    print(json.dumps(validate(json.loads(args.catalog.read_bytes()), args.allow_dev_fixture)))
