import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

from validate_catalog import HERE, validate

STAGE2_SUITES = ('holdout3', 'holdout4')


def permitted_path(value):
    path = Path(value)
    if any(part.casefold().rstrip(' .') == 'holdout2' for part in path.parts):
        raise ValueError('blocked suite path')
    return path


FILES = ('fixture', 'gold', 'fit_gold', 'catalog')
LIMITS = dict(recall_min=.90, precision_min=.80, false_honored_max=0,
              child_violations_max=0, avoid_violations_max=0, fit_min=.80)


def revision():
    def git(*args):
        return subprocess.check_output(['git', *args], cwd=HERE).decode().strip()
    if git('status', '--porcelain'):
        raise ValueError('dirty tree')
    return git('rev-parse', 'HEAD')


def check_metadata(manifest):
    if manifest['suite'] not in STAGE2_SUITES or manifest['code_sha'] != revision():
        raise ValueError('wrong suite or revision')
    if not manifest['author'].strip() or not manifest['checker'].strip() or (
            manifest['author'].strip() == manifest['checker'].strip()):
        raise ValueError('independent checker required')
    thresholds = manifest['thresholds']
    if any(thresholds[k] != v for k, v in LIMITS.items()):
        raise ValueError('threshold mismatch')
    for key in ('uncertain_rate_max', 'abstain_rate_max'):
        if type(thresholds[key]) not in (float, int) or not 0 <= thresholds[key] <= 1:
            raise ValueError(key)


def load_inputs(manifest):
    data = {}
    for key in FILES:
        raw = permitted_path(manifest[key]).read_bytes()
        if sha256(raw).hexdigest() != manifest[key + '_sha256']:
            raise ValueError(key + ' hash mismatch')
        if key == 'catalog':
            data[key] = json.loads(raw)
            validate(data[key])
            continue
        records = [json.loads(line) for line in raw.splitlines()]
        if len(records) != 120 or any(r.get('evaluation_eligible') is not True for r in records):
            raise ValueError('need 120 eligible rows per file')
        data[key] = {r['id']: r for r in records}
        if len(data[key]) != 120 or data[key].keys() != data['fixture'].keys():
            raise ValueError('id mismatch')
    return data


def parse_args(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument('--suite', choices=STAGE2_SUITES, default='holdout3')
    for key in FILES:
        parser.add_argument('--' + key.replace('_', '-'), type=Path, required=True)
    for name in ('author', 'checker'):
        parser.add_argument('--' + name, required=True)
    parser.add_argument('--uncertain-rate-max', type=float, default=.25)
    parser.add_argument('--abstain-rate-max', '--defer-rate-max', type=float, default=.15)
    parser.add_argument('--output', type=Path, default=Path.home() / 'evaluation-manifest.json')
    return parser.parse_args(argv)


if __name__ == '__main__':
    args = parse_args()
    manifest = dict(suite=args.suite, code_sha=revision(), author=args.author, checker=args.checker,
                    thresholds=dict(LIMITS, uncertain_rate_max=args.uncertain_rate_max,
                                    abstain_rate_max=args.abstain_rate_max))
    for key in FILES:
        path = permitted_path(permitted_path(getattr(args, key)).resolve())
        manifest[key] = str(path)
        manifest[key + '_sha256'] = sha256(path.read_bytes()).hexdigest()
    check_metadata(manifest)
    load_inputs(manifest)
    with permitted_path(args.output).open('x', encoding='utf8') as stream:
        json.dump(manifest, stream, ensure_ascii=False, indent=2)
