#!/usr/bin/env python3
"""Runs ON the Coolify host. Creates or updates the qxpspace TEST PREVIEW as its
own Coolify service (own project), then waits until the new image serves the
expected commit.

Usage: server-release.py <sha256 image id> <git commit> <preview hostname>

- Mints a short-lived Coolify API token (1 h) and ALWAYS revokes it at the end.
- Touches only the resource recorded in coolify-resource.json (created by this
  script); never the production service, DNS or certificates.
- Host-specific ids are read from coolify-target.json next to this script
  (root-only, not in git): {"server_uuid": "...", "destination_uuid": "..."}.
"""
import base64
import json
import pathlib
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

BASE = pathlib.Path(__file__).resolve().parent
IMAGE, COMMIT, HOST = sys.argv[1], sys.argv[2], sys.argv[3]
assert IMAGE.startswith('sha256:') and len(IMAGE) == 71
assert len(COMMIT) == 40 and all(c in '0123456789abcdef' for c in COMMIT)
assert re.fullmatch(r'[a-z0-9.-]+', HOST)
TARGET = json.loads((BASE / 'coolify-target.json').read_text())
NAME = 'qxpspace-preview-release'
STAGE = '/tmp/qxpspace-preview-api.token'


def tinker(php: str) -> str:
    out = subprocess.run(['docker', 'exec', 'coolify', 'php', 'artisan', 'tinker', '--execute=' + php],
                         check=True, capture_output=True, text=True)
    return out.stdout.strip().splitlines()[-1]


def create_token():
    php = (f"$p='{STAGE}'; if(file_exists($p)){{unlink($p);}} session(['currentTeam'=>App\\Models\\Team::findOrFail(0)]); "
           f"$t=App\\Models\\User::findOrFail(0)->createToken('{NAME}',['read','write','deploy'],now()->addHours(1)); "
           "$h=fopen($p,'x'); chmod($p,0600); fwrite($h,$t->plainTextToken); fclose($h); echo json_encode(['id'=>$t->accessToken->id]);")
    token_id = json.loads(tinker(php))['id']
    secret = subprocess.run(['docker', 'exec', 'coolify', 'cat', STAGE], check=True, capture_output=True, text=True).stdout.strip()
    subprocess.run(['docker', 'exec', 'coolify', 'rm', STAGE], check=True)
    return token_id, secret


def revoke(token_id: int) -> None:
    php = (f"$t=Laravel\\Sanctum\\PersonalAccessToken::find({token_id}); if($t && $t->name==='{NAME}'){{$t->delete();}} "
           f"echo json_encode(['gone'=>!Laravel\\Sanctum\\PersonalAccessToken::find({token_id})]);")
    assert json.loads(tinker(php))['gone']


token_id, token = create_token()


def api(method, path, data=None):
    req = urllib.request.Request(
        'http://127.0.0.1:8000/api/v1' + path,
        data=None if data is None else json.dumps(data).encode(), method=method,
        headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json', 'Accept': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read()
            return json.loads(body) if body else {}
    except urllib.error.HTTPError as e:
        print('API error', e.code, path, e.read().decode()[:1500])
        raise


def origin(path: str) -> str:
    """Response through the local proxy (HTTP :80 with the Host header), no CDN."""
    return subprocess.run(['curl', '-s', '-m', '4', '--resolve', f'{HOST}:80:127.0.0.1', f'http://{HOST}{path}'],
                          capture_output=True, text=True).stdout


try:
    state_file = BASE / 'coolify-resource.json'
    state = json.loads(state_file.read_text()) if state_file.exists() else {}
    compose = (BASE / 'compose.template.yml').read_text().replace('__IMAGE__', IMAGE).replace('__HOST__', HOST)
    encoded = base64.b64encode(compose.encode()).decode()
    if 'project_uuid' not in state:
        state['project_uuid'] = api('POST', '/projects', {
            'name': 'qxpspace preview',
            'description': 'Test preview of qxpspace.com (noindex), separate from production'})['uuid']
        state_file.write_text(json.dumps(state))
    if 'service_uuid' not in state:
        created = api('POST', '/services', {
            'name': 'qxpspace-preview', 'description': 'nginx static site, test preview (noindex)',
            'project_uuid': state['project_uuid'], 'environment_name': 'production',
            'server_uuid': TARGET['server_uuid'], 'destination_uuid': TARGET['destination_uuid'],
            'docker_compose_raw': encoded, 'instant_deploy': False,
        })
        state['service_uuid'] = created['uuid']
        state_file.write_text(json.dumps(state))
    else:
        api('PATCH', f"/services/{state['service_uuid']}", {'docker_compose_raw': encoded})
    uuid = state['service_uuid']
    api('POST', f'/services/{uuid}/restart') if state.get('started') else api('POST', f'/services/{uuid}/start')
    state['started'] = True
    state_file.write_text(json.dumps(state))

    def image_of(name: str) -> str:
        return subprocess.run(['docker', 'inspect', name, '--format', '{{.Image}}'], capture_output=True, text=True).stdout.strip()

    seen = ''
    for _ in range(45):
        time.sleep(4)
        try:
            seen = json.loads(origin('/version.json') or '{}').get('commit') or ''
        except ValueError:
            seen = ''
        if image_of(f'web-{uuid}') == IMAGE and seen == COMMIT and origin('/healthz').strip() == 'ok':
            break
    else:
        raise SystemExit(f'service did not come up with the expected version (saw {seen!r})')
    state['previous_image'] = state.get('image')
    state['image'] = IMAGE
    state['commit'] = COMMIT
    state_file.write_text(json.dumps(state))
    print(json.dumps({'service': uuid, 'image': IMAGE, 'commit': COMMIT, 'host': HOST}))
finally:
    revoke(token_id)
    print('token revoked')
