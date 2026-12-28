<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ClienteController;
use App\Http\Controllers\Api\SuiteController;
use App\Http\Controllers\Api\ModuleController;
use App\Http\Controllers\Api\ApiKeyController;
use App\Http\Controllers\Api\ClienteImplementationController;
use App\Http\Controllers\Api\SupportTicketController;
use App\Http\Controllers\Api\SystemConfigController;
use App\Http\Controllers\Api\StorefrontController;
use App\Http\Controllers\Api\CloudflareController;
use App\Http\Controllers\Api\DominioController;

// ── Auth ──────────────────────────────────────────────────────────────────────
Route::post('/auth/login',  [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/auth/logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
Route::get('/auth/me',      [AuthController::class, 'me'])->middleware('auth:sanctum');

// ── Internal Sister-System Bridge (X-Internal-Secret) ─────────────────────────
Route::get('/internal/clients',           [SystemConfigController::class, 'internalClients']);
Route::middleware('throttle:60,1')->prefix('internal/dominios')->group(function () {
    Route::get('/',             [DominioController::class, 'portalVer']);
    Route::post('/conectar',    [DominioController::class, 'portalConectar']);
    Route::post('/comprobar',   [DominioController::class, 'portalComprobar']);
    Route::post('/desconectar', [DominioController::class, 'portalDesconectar']);
});
Route::get('/internal/storefront/tenant', [StorefrontController::class, 'internalTenant']);

// ── Protected ─────────────────────────────────────────────────────────────────
Route::middleware('auth:sanctum')->group(function () {

    Route::get('/dashboard', [DashboardController::class, 'index']);

    // Suites catalog, modules & demos
    Route::get('/suites',                   [SuiteController::class, 'index']);
    Route::patch('/suites/{id}/modules',    [SuiteController::class, 'syncModules']);
    Route::post('/suites/{id}/demo',        [SuiteController::class, 'launchDemo']);
    Route::patch('/suites/{id}/demo/toggle',[SuiteController::class, 'toggleDemo']);

    // Modules catalog
    Route::get('/modules',                  [ModuleController::class, 'index']);
    Route::post('/modules',                 [ModuleController::class, 'store']);
    Route::patch('/modules/{id}',           [ModuleController::class, 'update']);

    // Clientes
    Route::get('/clientes',                 [ClienteController::class, 'index']);
    Route::post('/clientes',                [ClienteController::class, 'store']);
    Route::get('/clientes/{id}',            [ClienteController::class, 'show']);
    Route::patch('/clientes/{id}',          [ClienteController::class, 'update']);
    Route::delete('/clientes/{id}',         [ClienteController::class, 'destroy']);

    // Dominio propio por sistema (Cloudflare)
    Route::get('/clientes/{id}/dominios',                              [DominioController::class, 'index']);
    Route::put('/clientes/{id}/suites/{suiteId}/dominio',              [DominioController::class, 'guardar']);
    Route::delete('/clientes/{id}/suites/{suiteId}/dominio',           [DominioController::class, 'desconectar']);
    Route::post('/clientes/{id}/suites/{suiteId}/dominio/conectar',    [DominioController::class, 'conectar']);
    Route::post('/clientes/{id}/suites/{suiteId}/dominio/comprobar',   [DominioController::class, 'comprobar']);

    Route::get('/clientes/{id}/modules',    [ClienteController::class, 'modules']);
    Route::patch('/clientes/{id}/modules',  [ClienteController::class, 'syncModules']);
    Route::post('/clientes/{id}/reset-admin', [ClienteController::class, 'resetAdmin']);
    Route::get('/clientes/{id}/tenant-users',                        [ClienteController::class, 'listTenantUsers']);
    Route::post('/clientes/{id}/tenant-users/{uid}/reset-password',  [ClienteController::class, 'resetTenantUserPassword']);
    Route::patch('/clientes/{id}/tenant-users/{uid}/toggle',         [ClienteController::class, 'toggleTenantUser']);

    // API Keys per cliente
    Route::get('/clientes/{id}/api-keys',           [ApiKeyController::class, 'index']);
    Route::post('/clientes/{id}/api-keys',          [ApiKeyController::class, 'store']);
    Route::delete('/clientes/{id}/api-keys/{keyId}', [ApiKeyController::class, 'destroy']);

    // Custom Implementations / External APIs per cliente
    Route::get('/clientes/{id}/implementations',                  [ClienteImplementationController::class, 'index']);
    Route::post('/clientes/{id}/implementations',                 [ClienteImplementationController::class, 'store']);
    Route::patch('/clientes/{id}/implementations/{implId}',       [ClienteImplementationController::class, 'update']);
    Route::delete('/clientes/{id}/implementations/{implId}',      [ClienteImplementationController::class, 'destroy']);
    Route::post('/clientes/{id}/implementations/{implId}/test',   [ClienteImplementationController::class, 'test']);
    Route::post('/clientes/{id}/implementations/{implId}/sync',   [ClienteImplementationController::class, 'sync']);

    // Storefront / Sitio Web per cliente (leymaken-storefront bridge)
    Route::get('/clientes/{id}/storefront',    [StorefrontController::class, 'show']);
    Route::put('/clientes/{id}/storefront',    [StorefrontController::class, 'upsert']);
    Route::delete('/clientes/{id}/storefront', [StorefrontController::class, 'destroy']);

    // Cloudflare Pages picker
    Route::get('/cloudflare/pages', [CloudflareController::class, 'pages']);

    // Support Tickets
    Route::get('/tickets',            [SupportTicketController::class, 'index']);
    Route::post('/tickets',           [SupportTicketController::class, 'store']);
    Route::patch('/tickets/{id}',     [SupportTicketController::class, 'update']);
    Route::delete('/tickets/{id}',    [SupportTicketController::class, 'destroy']);

    // Global System Config, Bridge Tokens & Sister-System Implementations
    Route::get('/system/config',              [SystemConfigController::class, 'index']);
    Route::patch('/system/config',            [SystemConfigController::class, 'update']);
    Route::post('/system/tokens/rotate',      [SystemConfigController::class, 'rotateBridgeToken']);
    Route::post('/system/test-bridge',        [SystemConfigController::class, 'testAgentBridge']);
    Route::get('/system/agent-clients',       [SystemConfigController::class, 'agentClients']);
    Route::post('/system/admins',             [SystemConfigController::class, 'createAdmin']);
    Route::delete('/system/admins/{id}',      [SystemConfigController::class, 'deleteAdmin']);
});
