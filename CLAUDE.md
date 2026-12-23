# leymaken-erp-manager

Sistema standalone para gestionar las suites ERP de Leymaken. **Repo hermano** de `leymaken-agent-manager`. Ambos son sistemas independientes que comparten diseño y pueden compartir clientes vía API.

> **IMPORTANTE:** Este repo NO toca `soymatt-platform` ni `leymaken-hub`. Es un sistema nuevo desde cero.

---

## Stack

```
frontend/   React 19 + Vite + TypeScript + Tailwind v4 + Zustand 5  → puerto 5174 dev
backend/    Laravel 12 + Sanctum                                      → puerto 8001 dev
```

**DB:** `leymaken_erp_manager` (MySQL, independiente de leymaken_hub)

---

## Estructura

```
leymaken-erp-manager/
├── frontend/
│   └── src/
│       ├── pages/
│       │   ├── Login.tsx
│       │   ├── Dashboard.tsx       ← KPIs: total clientes, por suite, trials
│       │   ├── Suites.tsx          ← 7 tiles + tabla filtrable por suite
│       │   ├── Clientes.tsx        ← lista completa con búsqueda
│       │   └── ClienteDetail.tsx   ← tabs: General | Base de datos | Módulos | Actividad
│       ├── components/Layout.tsx   ← top bar: Dashboard · Suites · Clientes
│       ├── stores/authStore.ts
│       ├── api/client.ts
│       └── types/index.ts
└── backend/
    ├── routes/api.php
    ├── app/Http/Controllers/Api/
    │   ├── AuthController.php
    │   ├── DashboardController.php
    │   ├── ClienteController.php
    │   ├── SuiteController.php
    │   └── ApiKeyController.php
    ├── app/Models/
    │   ├── Cliente.php
    │   ├── Suite.php
    │   └── ApiKey.php
    └── database/migrations/
        ├── ..._create_suites_table.php      ← seed con las 7 suites
        ├── ..._create_clientes_table.php
        └── ..._create_api_keys_table.php
```

---

## Setup inicial del backend

El backend necesita un scaffold de Laravel 12 base. Ejecutar UNA VEZ:

```bash
cd leymaken-erp-manager/

# 1. Crear el proyecto Laravel en /backend
composer create-project laravel/laravel backend

# 2. Copiar los archivos custom de este repo a /backend
# (routes/api.php, app/Http/Controllers/Api/*, app/Models/*, database/migrations/*)

# 3. Instalar Sanctum
cd backend
composer require laravel/sanctum
php artisan vendor:publish --provider="Laravel\Sanctum\SanctumServiceProvider"

# 4. Configurar .env
cp .env.example .env
php artisan key:generate
# Editar DB_DATABASE, DB_USERNAME, DB_PASSWORD

# 5. Migrar (crea tablas + seed de las 7 suites)
php artisan migrate

# 6. Crear usuario admin
php artisan tinker
# >>> \App\Models\User::create(['name'=>'Matt','email'=>'matt@leymaken.com','password'=>bcrypt('password'),'role'=>'admin'])

# 7. En config/cors.php — agregar el frontend:
# 'allowed_origins' => ['http://localhost:5174', 'https://erp-manager.leymaken.com']

# 8. En bootstrap/app.php — asegurarse de que api.php usa Sanctum:
# ->withMiddleware(fn($m) => $m->statefulApi())
```

---

## Desarrollo

```bash
# Frontend
cd frontend
pnpm install
pnpm dev        # → http://localhost:5174

# Backend
cd backend
php artisan serve --port=8001
```

---

## API Keys — Arquitectura

Cada cliente puede tener su API habilitada desde el tab **Base de datos** en su perfil:

```
POST /api/clientes/:id/api-keys
→ Genera: lk_live_<32 chars random>
→ Guarda: SHA-256 hash (nunca el plain text)
→ Devuelve: plain key UNA SOLA VEZ al frontend
```

El WA Agent Manager consumirá estas keys para:
- `GET /api/v1/:slug/catalog` — catálogo de productos
- `GET /api/v1/:slug/clients` — clientes del ERP
- `POST /api/v1/:slug/orders` — crear pedido desde WhatsApp

Los endpoints de consumo público (con API key en header `X-ERP-Key`) se implementarán en la siguiente fase.

---

## Tablas DB

| Tabla | Propósito |
|-------|-----------|
| `users` | Admins del manager (Matt) |
| `suites` | Catálogo de las 7 suites (seed en migration) |
| `clientes` | Empresas usando ERP — una DB aislada cada una |
| `api_keys` | Keys generadas por cliente, SHA-256 hasheadas |

---

## Design system

Apple minimalist — mismo que `leymaken-agent-manager` (hermanos visuales).

| Token | Valor |
|-------|-------|
| `--app-bg` | `#0d0d10` |
| `--surface` | `#141418` |
| `--border` | `rgba(255,255,255,0.065)` |
| `--text-1` | `#f5f5f7` |
| `--text-2` | `#636366` |
| `--accent` | `#059669` |

---

## Deploy en VPS

> **Sin Coolify.** Deploy manual via scripts Python + paramiko. Mismo patrón que `leymaken-agents`.

**Dominio:** `erp-manager.leymaken.com`
**Containers:** `erp_manager_frontend` (puerto 8111) · `erp_manager_backend` (puerto 8114 interno)
**DB:** `leymaken_erp_manager` en `leymaken_mysql` (red Docker `leymaken_leymaken`)
**Nginx VPS:** `/etc/nginx/conf.d/erp-manager.leymaken.com.conf` → proxy a 8111
**Nginx API VPS:** `/etc/nginx/conf.d/erp-manager-api.leymaken.com.conf` → proxy a 8114

### Hot-deploy frontend (el más común)

```bash
cd leymaken-erp-manager/frontend
pnpm build
C:\Users\MattLpzZ\AppData\Local\Python\pythoncore-3.14-64\python.exe scripts/deploy_frontend.py
```

Tiempo: ~10 segundos. El script: pack dist → SSH → docker cp → nginx reload.

### Hot-deploy backend PHP (cambios a controllers/routes)

```bash
# 1. Editar FILES en scripts/deploy_backend.py para incluir los archivos modificados
# 2. Correr:
C:\Users\MattLpzZ\AppData\Local\Python\pythoncore-3.14-64\python.exe scripts/deploy_backend.py
```

### Migraciones

```bash
docker exec erp_manager_backend php artisan migrate --force
docker exec erp_manager_backend php artisan optimize:clear
```

### Rebuild completo (cuando cambia Dockerfile o docker-compose)

```bash
# En el VPS via SSH:
cd /opt/erp-manager   # o el directorio donde está el docker-compose.yml
git pull
docker compose up -d --build
```

### Ver logs

```bash
docker logs erp_manager_backend -f
docker logs erp_manager_frontend -f
```
