# ── Stage 1: Scaffold Laravel 12 + install deps ──────────────────────────────
FROM composer:2 AS vendor
WORKDIR /app

# Base Laravel 12 scaffold
RUN composer create-project laravel/laravel . --prefer-dist --no-interaction --no-scripts 2>&1

# Copy our custom application files on top of the scaffold
COPY app/Http/Controllers/ app/Http/Controllers/
COPY app/Models/ app/Models/
COPY app/Support/ app/Support/
COPY database/migrations/ database/migrations/
COPY routes/api.php routes/api.php
COPY bootstrap/app.php bootstrap/app.php
COPY .env.example .env.example

# Add Sanctum
RUN composer require laravel/sanctum --no-interaction --no-scripts

# Optimized autoload
RUN composer dump-autoload --optimize --no-scripts

# ── Stage 2: Production image ─────────────────────────────────────────────────
FROM php:8.4-fpm-alpine

RUN apk add --no-cache nginx supervisor libpng-dev libzip-dev zip git

RUN docker-php-ext-install pdo_mysql opcache pcntl \
    && docker-php-ext-enable opcache

RUN printf "opcache.enable=1\nopcache.memory_consumption=128\nopcache.max_accelerated_files=10000\nopcache.validate_timestamps=0\n" \
    > /usr/local/etc/php/conf.d/opcache.ini

WORKDIR /var/www/html
COPY --from=vendor /app .

COPY docker/nginx.conf /etc/nginx/http.d/default.conf
COPY docker/supervisord.conf /etc/supervisord.conf
COPY docker/entrypoint.sh /entrypoint.sh

RUN chown -R www-data:www-data /var/www/html \
    && chmod -R 755 /var/www/html/storage \
    && chmod -R 755 /var/www/html/bootstrap/cache \
    && chmod +x /entrypoint.sh

EXPOSE 80
ENTRYPOINT ["/entrypoint.sh"]
