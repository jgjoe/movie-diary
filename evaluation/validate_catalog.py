import argparse
import itertools
import json
from pathlib import Path
import re
import subprocess

HERE = Path(__file__).resolve().parent
AXES = ('폭력', '공포', '상실', '비극', '로맨스', '갈등')
DIRECTIONS = ('위로', '이어가기', '해소', '기분전환')


def node(payload, *args):
    output = subprocess.check_output(
        ['node', str(HERE / 'run-recommendations.mjs'), *args],
        input=json.dumps(payload).encode())
    return json.loads(output)


def check_option1(movies):
    seen = set()
    for m in movies:
        key = (m['title'].strip(), m.get('year'))
        if key in seen:
            raise ValueError('duplicate title/year')
        seen.add(key)
        display = m['display_safety']
        if not m.get('synopsis') or display['synopsis'] != 'safe':
            raise ValueError('safe synopsis required')
        if display['ott'] == 'safe' or m.get('ott') is not None:
            raise ValueError('catalog OTT links forbidden')
        rating = m['kr_rating']
        if (rating['verified'] is not True or rating['value'] not in ('ALL', '12', '15', '18')
                or not re.search(r'(?<![A-Za-z0-9])(?:KOFIC|KMRB)(?![A-Za-z0-9])', rating['source'], re.I)):
            raise ValueError('verified KOFIC/KMRB rating required')
        reviewers = m.get('reviewers')
        if (not isinstance(reviewers, list) or len(reviewers) != 2
                or not all(isinstance(r, str) and r.strip() for r in reviewers)
                or len({r.strip() for r in reviewers}) != 2):
            raise ValueError('two independent reviewers required')


def validate(catalog, dev=False, mode='all_safe'):
    if not dev and catalog.get('evaluation_eligible') is not True:
        raise ValueError('development catalog')
    payload = {'catalog': catalog}
    inspected = node(payload, '--inspect', '--mode', mode)
    movies = inspected['movies']
    if len(movies) != len(catalog['movies']):
        raise ValueError('invalid, duplicate or unresolved movies')
    minimum = 150 if mode == 'option1' else 36
    if not dev and len(movies) < minimum:
        raise ValueError(f'expected at least {minimum} movies')
    if mode == 'option1':
        check_option1(movies)
    if not dev:
        for m in movies:
            reviewers = m.get('reviewers', [])
            if m['display_safety']['poster'] == 'safe':
                digest = m.get('poster_sha256', '')
                if len(digest) != 64 or set(digest) - set('0123456789abcdef') or m.get('poster') != f'posters/{digest}.webp':
                    raise ValueError('poster binding')
            if mode == 'all_safe' and (not isinstance(reviewers, list) or len(set(reviewers)) != 2 or not all(
                    isinstance(r, str) and r.strip() for r in reviewers)):
                raise ValueError('two independent reviewers required')
    if mode == 'all_safe':
        return coverage(inspected['pool'])
    return {
        'child': coverage(node(payload, '--inspect')['pool']),
        'default': coverage(inspected['pool']),
        'adult': coverage(node(payload, '--inspect', '--mode', mode, '--include-adult')['pool']),
    }


def coverage(pool):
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
    parser.add_argument('--mode', choices=('all_safe', 'option1'), default='all_safe')
    args = parser.parse_args()
    print(json.dumps(validate(json.loads(args.catalog.read_bytes()), args.allow_dev_fixture, args.mode)))
