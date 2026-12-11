#!/usr/bin/env python3
"""
Hot-deploy ERP Manager frontend.
Build local -> docker cp -> nginx reload. ~10 seconds.

Usage:
  cd leymaken-erp-manager/frontend && pnpm build
  python scripts/deploy_frontend.py
"""
import paramiko, base64, os, tarfile, io, subprocess, sys

HOST      = '217.77.7.129'
USER      = 'root'
KEY       = r'C:\Users\MattLpzZ\.ssh\id_ed25519_leymaken'
CONTAINER = 'erp_manager_frontend'
NGINX_DIR = '/usr/share/nginx/html'

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DIST       = os.path.join(SCRIPT_DIR, '..', 'frontend', 'dist')
DIST       = os.path.normpath(DIST)

# -- 1. Build if dist is missing -----------------------------------------------
if not os.path.isdir(DIST):
    print('dist/ not found -- building frontend...')
    frontend_dir = os.path.join(SCRIPT_DIR, '..', 'frontend')
    result = subprocess.run(['pnpm', 'build'], cwd=os.path.normpath(frontend_dir), shell=True)
    if result.returncode != 0:
        print('Build failed'); sys.exit(1)

print(f'Packing {DIST}...')

# -- 2. Pack dist into tar.gz in memory ----------------------------------------
buf = io.BytesIO()
with tarfile.open(fileobj=buf, mode='w:gz') as tar:
    for root, _, files in os.walk(DIST):
        for f in files:
            fp      = os.path.join(root, f)
            arcname = os.path.relpath(fp, DIST)
            tar.add(fp, arcname=arcname)

buf.seek(0)
b64 = base64.b64encode(buf.read()).decode()
print(f'Packed -- {len(b64):,} chars')

# -- 3. SSH --------------------------------------------------------------------
ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, username=USER, key_filename=KEY)

def run(cmd, silent=False):
    _, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode().strip()
    err = stderr.read().decode().strip()
    if out and not silent: print(out[:400])
    if err and not silent: print('ERR:', err[:200])
    return out

# -- 4. Upload in chunks -------------------------------------------------------
CHUNK = 60_000
chunks = [b64[i:i+CHUNK] for i in range(0, len(b64), CHUNK)]
print(f'Uploading {len(chunks)} chunks...')

run('> /tmp/erm.b64')
for i, chunk in enumerate(chunks):
    run(f"printf '%s' '{chunk}' >> /tmp/erm.b64", silent=True)
    if (i + 1) % 10 == 0:
        print(f'  {i+1}/{len(chunks)}')

# -- 5. Decode + copy + reload -------------------------------------------------
run('base64 -d /tmp/erm.b64 > /tmp/erm.tar.gz && rm /tmp/erm.b64')
run('mkdir -p /tmp/erm_out && tar -xzf /tmp/erm.tar.gz -C /tmp/erm_out && rm /tmp/erm.tar.gz')
run(f'docker cp /tmp/erm_out/. {CONTAINER}:{NGINX_DIR}/')
run('rm -rf /tmp/erm_out')
run(f'docker exec {CONTAINER} nginx -s reload')

print('\nDeploy complete: https://erp-manager.leymaken.com')
ssh.close()
