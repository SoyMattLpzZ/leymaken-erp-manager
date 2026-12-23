#!/usr/bin/env python3
"""
Hot-deploy ERP Manager backend PHP files.
docker cp → artisan optimize:clear → php-fpm reload. ~5 seconds.

Edit FILES below to select which files to push.
Usage:
  python scripts/deploy_backend.py
"""
import paramiko, os

HOST      = '217.77.7.129'
USER      = 'root'
KEY       = r'C:\Users\MattLpzZ\.ssh\id_ed25519_leymaken'
CONTAINER = 'erp_manager_backend'
APP_ROOT  = '/var/www/html'

SCRIPT_DIR   = os.path.dirname(os.path.abspath(__file__))
BACKEND_ROOT = os.path.normpath(os.path.join(SCRIPT_DIR, '..', 'backend'))

# ── Edit this list before running ─────────────────────────────────────────────
FILES = [
    ('routes/api.php', 'routes/api.php'),
    ('app/Http/Controllers/Api/AuthController.php', 'app/Http/Controllers/Api/AuthController.php'),
    ('app/Http/Controllers/Api/ClienteController.php', 'app/Http/Controllers/Api/ClienteController.php'),
    ('app/Http/Controllers/Api/ApiKeyController.php', 'app/Http/Controllers/Api/ApiKeyController.php'),
    ('app/Http/Controllers/Api/DashboardController.php', 'app/Http/Controllers/Api/DashboardController.php'),
]
# ─────────────────────────────────────────────────────────────────────────────

if not FILES:
    print('No files selected. Edit the FILES list in this script.')
    raise SystemExit(0)

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(HOST, username=USER, key_filename=KEY)
sftp = ssh.open_sftp()

def run(cmd):
    _, stdout, stderr = ssh.exec_command(cmd)
    out = stdout.read().decode().strip()
    err = stderr.read().decode().strip()
    if out: print(out[:400])
    if err: print('ERR:', err[:200])

for local_rel, container_rel in FILES:
    local_path     = os.path.join(BACKEND_ROOT, local_rel.replace('/', os.sep))
    container_path = f'{APP_ROOT}/{container_rel}'
    container_dir  = container_path.rsplit('/', 1)[0]

    print(f'  → {container_rel}')
    run(f'docker exec {CONTAINER} mkdir -p {container_dir}')
    tmp = f'/tmp/erm_be_{os.path.basename(local_path)}'
    sftp.put(local_path, tmp)
    run(f'docker cp {tmp} {CONTAINER}:{container_path} && rm {tmp}')

sftp.close()

run(f'docker exec {CONTAINER} php artisan optimize:clear')
run(f'docker exec {CONTAINER} php artisan route:cache')
# Reload PHP-FPM workers so OPcache picks up new files (master is not PID 1)
run(f'docker exec {CONTAINER} sh -c "kill -USR2 $(pgrep -o php-fpm)"')
print('\n✓ Backend deploy complete')
ssh.close()
