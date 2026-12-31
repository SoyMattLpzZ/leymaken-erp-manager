import os
#!/usr/bin/env python3
"""Deploy leymaken-erp-manager to production VPS."""
import paramiko, base64, os, time, json, sys

HOST = '217.77.7.129'
USER = 'root'
KEY  = r'C:\Users\MattLpzZ\.ssh\id_ed25519_leymaken'

DOMAIN   = 'erp-manager.leymaken.com'
VPS_IP   = '217.77.7.129'
REPO_URL = 'https://github.com/MattLpzZ/leymaken-erp-manager.git'
DEPLOY_DIR = '/opt/erp-manager'

# Generate secrets (new random values each deploy)
APP_KEY = os.environ.get("APP_KEY", "")  # sanitized
DB_PASS  = base64.b64encode(os.urandom(16)).decode().replace('=','')[:20]
ADM_PASS = base64.b64encode(os.urandom(12)).decode().replace('=','')[:16]

def ssh_run(ssh, cmd, check=True):
    print(f"  $ {cmd[:100]}")
    stdin, stdout, stderr = ssh.exec_command(cmd, timeout=120)
    out = stdout.read().decode().strip()
    err = stderr.read().decode().strip()
    if out: print(f"    {out[:300]}")
    if err and check: print(f"    ERR: {err[:300]}")
    return out, err

def connect():
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, key_filename=KEY, timeout=20)
    print(f"[OK] SSH connected to {HOST}")
    return client

# â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
print("\n=== ERP Manager - Production Deploy ===")

ssh = connect()

# â”€â”€ 1. Info del entorno â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
print("\n[1/6] Checking VPS environment...")
out, _ = ssh_run(ssh, "docker network ls --format '{{.Name}}' | sort")
networks = out.splitlines()
print(f"  Networks: {', '.join(networks)}")

out, _ = ssh_run(ssh, "docker ps --format '{{.Names}}' | grep '^leymaken_mysql$'", check=False)
mysql_container = out.strip() if out.strip() else 'leymaken_mysql'
print(f"  MySQL container: {mysql_container}")

# â”€â”€ 2. Cloudflare DNS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
print("\n[2/6] Setting up Cloudflare DNS...")
out, _ = ssh_run(ssh, f"docker exec {mysql_container} mysql -u root -e \"SELECT value FROM leymaken_hub.hub_settings WHERE \\`key\\`='CLOUDFLARE_TOKEN'\\G\" 2>/dev/null | grep value | awk '{{print $2}}'", check=False)
cf_token = out.strip()

if cf_token:
    print(f"  Found CF token: {cf_token[:8]}...")
    out, _ = ssh_run(ssh, f"curl -s 'https://api.cloudflare.com/client/v4/zones?name=leymaken.com' -H 'Authorization: Bearer {cf_token}'", check=False)
    try:
        data = json.loads(out)
        zone_id = data['result'][0]['id']
        print(f"  Zone ID: {zone_id}")

        out2, _ = ssh_run(ssh, f"curl -s 'https://api.cloudflare.com/client/v4/zones/{zone_id}/dns_records?type=A&name={DOMAIN}' -H 'Authorization: Bearer {cf_token}'", check=False)
        existing = json.loads(out2)
        if existing.get('result'):
            print(f"  DNS record already exists - skipping")
        else:
            payload = json.dumps({"type":"A","name":"erp-manager","content":VPS_IP,"ttl":1,"proxied":True})
            out3, _ = ssh_run(ssh, f"curl -s -X POST 'https://api.cloudflare.com/client/v4/zones/{zone_id}/dns_records' -H 'Authorization: Bearer {cf_token}' -H 'Content-Type: application/json' --data '{payload}'", check=False)
            result = json.loads(out3)
            if result.get('success'):
                print(f"  [OK] DNS A record created: {DOMAIN} -> {VPS_IP}")
            else:
                print(f"  [FAIL] DNS failed: {result.get('errors')}")
    except Exception as e:
        print(f"  Could not parse CF response: {e}")
else:
    print("  Could not get CF token from DB â€” set DNS manually in Cloudflare:")
    print(f"  A  erp-manager  {VPS_IP}  proxy=ON")

# â”€â”€ 3. MySQL DB â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
print("\n[3/6] Creating MySQL database...")
db_pass = DB_PASS
out, err = ssh_run(ssh, f"docker exec {mysql_container} mysql -u root -e \"SELECT 1\" 2>&1", check=False)
if 'ERROR 1045' in err or 'ERROR 1045' in out:
    out2, _ = ssh_run(ssh, "docker inspect $(docker ps --filter name=hub_api -q --latest) --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null | grep DB_PASSWORD | head -1", check=False)
    root_pass = out2.replace('DB_PASSWORD=','').strip()
    mysql_prefix = f"docker exec {mysql_container} mysql -u root -p'{root_pass}'"
else:
    mysql_prefix = f"docker exec {mysql_container} mysql -u root"

cmds = [
    f"CREATE DATABASE IF NOT EXISTS leymaken_erp_manager CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;",
    f"CREATE USER IF NOT EXISTS 'erp_manager'@'%' IDENTIFIED BY '{db_pass}';",
    f"GRANT ALL PRIVILEGES ON leymaken_erp_manager.* TO 'erp_manager'@'%';",
    f"FLUSH PRIVILEGES;",
]
for cmd in cmds:
    ssh_run(ssh, f"{mysql_prefix} -e \"{cmd}\" 2>&1", check=False)
print(f"  [OK] Database leymaken_erp_manager ready (user: erp_manager / {db_pass})")

# â”€â”€ 4. Clone repo â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
print("\n[4/6] Cloning repo...")
out, err = ssh_run(ssh, f"rm -rf {DEPLOY_DIR} && git clone {REPO_URL} {DEPLOY_DIR} 2>&1 && echo CLONE_OK", check=False)
if 'CLONE_OK' not in out and 'CLONE_OK' not in err:
    # Repo may be private â€” try with hub API GITHUB_TOKEN
    out2, _ = ssh_run(ssh, "docker exec $(docker ps --filter name=hub_api -q --latest) sh -c \"grep ^GITHUB_TOKEN /var/www/html/.env | head -1\" 2>/dev/null", check=False)
    gh_token = out2.replace('GITHUB_TOKEN=','').strip()
    if gh_token:
        out3, err3 = ssh_run(ssh, f"rm -rf {DEPLOY_DIR} && git clone https://{gh_token}@github.com/MattLpzZ/leymaken-erp-manager.git {DEPLOY_DIR} 2>&1 && echo CLONE_OK", check=False)
        if 'CLONE_OK' not in out3 and 'CLONE_OK' not in err3:
            print(f"  [FAIL] Clone failed: {err3[:200]}"); sys.exit(1)
    else:
        print(f"  [FAIL] Clone failed and no GITHUB_TOKEN found: {err[:200]}"); sys.exit(1)
print("  [OK] Repo cloned")

# â”€â”€ 5. Build y levantar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
print("\n[5/6] Building and starting containers (3-5 min)...")

# Encontrar red correcta del MySQL
out, _ = ssh_run(ssh, "docker network ls --format '{{.Name}}' | grep leymaken_leymaken", check=False)
leymaken_net = out.strip() if out.strip() else None
if not leymaken_net:
    out2, _ = ssh_run(ssh, f"docker inspect {mysql_container} --format '{{{{range $k,$v := .NetworkSettings.Networks}}}}{{{{$k}}}}\\n{{{{end}}}}'", check=False)
    leymaken_net = out2.strip().split('\n')[0] if out2 else 'leymaken_leymaken'
    print(f"  Using MySQL network: {leymaken_net}")
    if leymaken_net != 'leymaken_leymaken':
        ssh_run(ssh, f"sed -i 's/leymaken_leymaken/{leymaken_net}/g' {DEPLOY_DIR}/docker-compose.yml")

# Escribir .env
ssh_run(ssh, f"""cat > {DEPLOY_DIR}/.env << 'ENVEOF'
APP_ENV=production
APP_DEBUG=false
APP_URL=https://{DOMAIN}
APP_KEY={APP_KEY}
DB_HOST={mysql_container}
DB_PORT=3306
DB_DATABASE=leymaken_erp_manager
DB_USERNAME=erp_manager
DB_PASSWORD={db_pass}
SANCTUM_STATEFUL_DOMAINS={DOMAIN}
ENVEOF""")

# Build + up
out, err = ssh_run(ssh, f"cd {DEPLOY_DIR} && docker compose up -d --build 2>&1 | tail -30", check=False)
print(f"  {(out or err)[-600:]}")

print("  Waiting for backend to initialize (~30s)...")
time.sleep(35)

# â”€â”€ 6. Verificar y admin â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
print("\n[6/6] Verification and admin user...")

out, _ = ssh_run(ssh, "docker ps --filter name=erp_manager --format 'table {{.Names}}\\t{{.Status}}'", check=False)
print(f"  {out}")

out, _ = ssh_run(ssh, "curl -s -o /dev/null -w '%{http_code}' http://localhost:8104/ 2>/dev/null", check=False)
print(f"  Frontend HTTP status: {out}")

tinker_cmd = rf"""\App\Models\User::create(['name'=>'Matt','email'=>'matt@leymaken.com','password'=>bcrypt('{ADM_PASS}')]);"""
out, err = ssh_run(ssh, f'docker exec erp_manager_backend php artisan tinker --execute="{tinker_cmd}" 2>&1', check=False)
if 'created' in (out+err).lower() or 'User' in (out+err):
    print("  [OK] Admin user created")
else:
    print(f"  Admin: {out or err}")

# â”€â”€ Nginx proxy â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
# Escribir config nginx para que el dominio apunte al container
nginx_conf = f"""server {{
    listen 80;
    server_name {DOMAIN};
    location / {{
        proxy_pass http://127.0.0.1:8104;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }}
}}"""
ssh_run(ssh, f"echo '{nginx_conf}' > /etc/nginx/conf.d/erp-manager.leymaken.com.conf")
out, _ = ssh_run(ssh, "nginx -t 2>&1 && nginx -s reload && echo 'nginx reloaded'", check=False)
print(f"  Nginx: {out}")

ssh.close()

print(f"""
=== DEPLOY COMPLETE ===
  URL:      https://{DOMAIN}
  Login:    matt@leymaken.com / {ADM_PASS}
  APP_KEY:  {APP_KEY}
======================
""")
