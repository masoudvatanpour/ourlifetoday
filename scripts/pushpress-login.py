"""One manual sign-in on macOS/Linux. No session file or token output."""
import base64
import getpass
import json
import re
import subprocess
import sys
import time
import urllib.request
import warnings


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError()


def gym_token(payload, subdomain):
    # Never substitute a global session or the first account in a multi-gym login.
    matches = [c for c in payload.get('clients', []) if isinstance(c, dict)
               and str(c.get('subdomain', '')).lower() == subdomain and c.get('active') in (True, 1)]
    if len(matches) != 1:
        raise ValueError()
    gym = matches[0]
    token = gym.get('accessToken', '')
    if not re.fullmatch(r'[\w-]+\.[\w-]+\.[\w-]+', token, re.ASCII):
        raise ValueError()
    claims = json.loads(base64.urlsafe_b64decode(token.split('.')[1] + '==='))
    for actual, expected in [(claims.get('clientUuid'), gym.get('clientUuid')),
                             (claims.get('userUuid') or claims.get('sub'), gym.get('userUuid'))]:
        if not isinstance(actual, str) or not re.fullmatch(r'[\w-]{3,128}', actual, re.ASCII) or actual != expected:
            raise ValueError()
    if type(claims.get('exp')) is not int or not time.time()+60 < claims['exp'] < 10**11:
        raise ValueError()
    return token


def main():
    if not sys.stdin.isatty() or not sys.stderr.isatty():
        raise ValueError()
    warnings.simplefilter('error', getpass.GetPassWarning)
    if input("Do you have written permission from PushPress for automated member access? Type YES: ") != 'YES':
        return
    ref = input("Supabase project reference (check the dashboard URL): ").strip()
    if not re.fullmatch('[a-z0-9]{20}', ref):
        raise ValueError()
    subdomain = input('Gym subdomain (only the part before .pushpress.com): ').strip().lower()
    if not re.fullmatch('[a-z0-9-]{1,63}', subdomain):
        raise ValueError()
    email = getpass.getpass('Member email (hidden): ').strip()
    password = getpass.getpass('Member password (hidden): ')
    if not email or not password:
        raise ValueError()
    request = urllib.request.Request('https://api.pushpress.com/v2/auth/login',
        data=json.dumps(dict(username=email, password=password)).encode(),
        headers={'Content-Type': 'application/json'})
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    with client.open(request, timeout=12) as response:
        payload = json.load(response)
    token = gym_token(payload, subdomain)
    if input('Save only the JWT and reset access to read-only in '+ref+'? Type SAVE: ') != 'SAVE':
        return
    subprocess.run(['supabase','secrets','set','--project-ref',ref,'--env-file','/dev/stdin'],
        input=('PUSHPRESS_JWT='+token+'\nPUSHPRESS_PERMISSION=read\nPUSHPRESS_POLICY_CONFIRMED=no\n').encode(),
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=40,check=True)
    print('Secret update submitted. Verify the profile in Connection Center.')


if __name__ == '__main__':
    try:
        main()
    except (Exception,KeyboardInterrupt):
        sys.exit('Setup not confirmed. Check CLI login and the provider response format. No automatic retries.')
