FROM php:8.3-apache

# Install PostgreSQL client headers and PHP PDO_PGSQL extension for Supabase
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev \
    && docker-php-ext-install pdo_pgsql \
    && rm -rf /var/lib/apt/lists/*

# Enable rewrite, headers, setenvif and allow Authorization header inside DocumentRoot
RUN a2enmod rewrite headers setenvif \
    && printf "<Directory /var/www/html>\n    AllowOverride All\n    CGIPassAuth On\n</Directory>\nSetEnvIf Authorization \"(.*)\" HTTP_AUTHORIZATION=\$1\n" > /etc/apache2/conf-available/auth-header.conf \
    && a2enconf auth-header

WORKDIR /var/www/html
COPY . /var/www/html

# Render and Fly.io pass PORT dynamically (defaults to 8000 if unset)
CMD ["sh", "-c", "PORT=${PORT:-8000}; sed -E -i \"s/(Listen )[0-9]+/\\1${PORT}/g\" /etc/apache2/ports.conf && sed -E -i \"s/(<VirtualHost \\*:)[0-9]+(>)/\\1${PORT}\\2/g\" /etc/apache2/sites-available/000-default.conf && apache2-foreground"]
