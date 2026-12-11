<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ClienteController;
use App\Http\Controllers\Api\SuiteController;
use App\Http\Controllers\Api\ApiKeyController;

// ── Auth ──────────────────────────────────────────────────────────────────────
Route::post('/auth/login',  [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/auth/logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
Route::get('/auth/me',      [AuthController::class, 'me'])->middleware('auth:sanctum');

// ── Protected ─────────────────────────────────────────────────────────────────
Route::middleware('auth:sanctum')->group(function () {

    Route::get('/dashboard', [DashboardController::class, 'index']);

    // Suites catalog
    Route::get('/suites', [SuiteController::class, 'index']);

    // Clientes
    Route::get('/clientes',          [ClienteController::class, 'index']);
    Route::post('/clientes',         [ClienteController::class, 'store']);
    Route::get('/clientes/{id}',     [ClienteController::class, 'show']);
    Route::patch('/clientes/{id}',   [ClienteController::class, 'update']);
    Route::delete('/clientes/{id}',  [ClienteController::class, 'destroy']);

    // API Keys per cliente
    Route::get('/clientes/{id}/api-keys',           [ApiKeyController::class, 'index']);
    Route::post('/clientes/{id}/api-keys',          [ApiKeyController::class, 'store']);
    Route::delete('/clientes/{id}/api-keys/{keyId}', [ApiKeyController::class, 'destroy']);
});
