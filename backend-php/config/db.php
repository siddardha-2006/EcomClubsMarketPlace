<?php

declare(strict_types=1);

require_once __DIR__ . '/cors.php';

/**
 * Returns a shared PDO instance connected to Supabase PostgreSQL.
 */
function getDbConnection(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = envValue('DB_HOST');
    $port = envValue('DB_PORT', '5432');
    $dbName = envValue('DB_NAME', 'postgres');
    $user = envValue('DB_USER');
    $password = envValue('DB_PASSWORD');
    $sslMode = envValue('DB_SSLMODE', 'require');

    if (!$host || !$user || $password === null) {
        jsonError('Database configuration is missing. Check backend-php/.env.', 500);
    }

    $dsn = sprintf(
        'pgsql:host=%s;port=%s;dbname=%s;sslmode=%s',
        $host,
        $port,
        $dbName,
        $sslMode
    );

    $persistent = filter_var(envValue('DB_PERSISTENT', 'false'), FILTER_VALIDATE_BOOLEAN);

    try {
        $pdo = new PDO($dsn, $user, $password, [
            PDO::ATTR_PERSISTENT => $persistent,
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $e) {
        error_log('PostgreSQL connection error: ' . $e->getMessage());
        jsonError('Failed to connect to the database.', 500);
    }

    return $pdo;
}
