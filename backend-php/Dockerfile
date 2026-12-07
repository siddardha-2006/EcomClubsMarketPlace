FROM php:8.3-apache

# Install PostgreSQL client headers and PHP PDO_PGSQL extension for Supabase
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev \
    && docker-php-ext-install pdo_pgsql \
    && rm -rf /var/lib/apt/lists/*

# Ensure Apache passes Authorization headers (needed for JWT Bearer auth) and enables rewrite
RUN a2enmod rewrite headers \
    && printf "CGIPassAuth On\nSetEnvIf Authorization \"(.*)\" HTTP_AUTHORIZATION=\$1\n" > /etc/apache2/conf-available/auth-header.conf \
    && a2enconf auth-header

WORKDIR /var/www/html
COPY . /var/www/html

# Render and Fly.io pass PORT dynamically (defaults to 8000 if unset)
CMD ["sh", "-c", "PORT=${PORT:-8000}; sed -i \"s/80/$PORT/g\" /etc/apache2/sites-available/000-default.conf /etc/apache2/ports.conf && apache2-foreground"]
