<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';

function base64UrlEncode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string|false
{
    $remainder = strlen($data) % 4;
    if ($remainder !== 0) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    return base64_decode(strtr($data, '-_', '+/'), true);
}

function getJwtSecret(): string
{
    $secret = envValue('JWT_SECRET');
    if (!$secret) {
        jsonError('JWT_SECRET is not configured on the server.', 500);
    }
    return $secret;
}

/**
 * Generates an HS256-signed JWT token.
 */
function generateJwt(array $claims): string
{
    $now = time();
    $ttl = (int) envValue('JWT_TTL_SECONDS', '86400');

    $header = ['alg' => 'HS256', 'typ' => 'JWT'];
    $payload = array_merge($claims, [
        'iat' => $now,
        'exp' => $now + max(300, $ttl),
    ]);

    $headerEncoded = base64UrlEncode(json_encode($header, JSON_THROW_ON_ERROR));
    $payloadEncoded = base64UrlEncode(json_encode($payload, JSON_THROW_ON_ERROR));

    $signature = hash_hmac('sha256', "{$headerEncoded}.{$payloadEncoded}", getJwtSecret(), true);
    $signatureEncoded = base64UrlEncode($signature);

    return "{$headerEncoded}.{$payloadEncoded}.{$signatureEncoded}";
}

/**
 * Verifies an HS256 JWT token and returns its decoded payload.
 */
function verifyJwt(string $token): array
{
    $parts = explode('.', trim($token));
    if (count($parts) !== 3) {
        jsonError('Invalid authentication token format.', 401);
    }

    [$headerEncoded, $payloadEncoded, $signatureEncoded] = $parts;

    $headerJson = base64UrlDecode($headerEncoded);
    $payloadJson = base64UrlDecode($payloadEncoded);
    $signature = base64UrlDecode($signatureEncoded);

    if ($headerJson === false || $payloadJson === false || $signature === false) {
        jsonError('Malformed authentication token.', 401);
    }

    $header = json_decode($headerJson, true);
    $payload = json_decode($payloadJson, true);

    if (!is_array($header) || !is_array($payload) || ($header['alg'] ?? '') !== 'HS256') {
        jsonError('Unsupported authentication token.', 401);
    }

    $expectedSig = hash_hmac('sha256', "{$headerEncoded}.{$payloadEncoded}", getJwtSecret(), true);
    if (!hash_equals($expectedSig, $signature)) {
        jsonError('Invalid authentication token signature.', 401);
    }

    if (!isset($payload['exp']) || !is_numeric($payload['exp']) || (int) $payload['exp'] < time()) {
        jsonError('Authentication token has expired. Please log in again.', 401);
    }

    return $payload;
}

function extractBearerToken(): ?string
{
    $authHeader = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? null;

    if ($authHeader === null && function_exists('getallheaders')) {
        foreach (getallheaders() as $key => $value) {
            if (strtolower((string) $key) === 'authorization') {
                $authHeader = (string) $value;
                break;
            }
        }
    }

    if (!$authHeader || !preg_match('/^Bearer\s+(.+)$/i', trim($authHeader), $matches)) {
        return null;
    }

    return trim($matches[1]);
}

function isValidUuid(?string $value): bool
{
    if ($value === null) {
        return false;
    }
    return (bool) preg_match(
        '/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
        $value
    );
}

/**
 * Normalizes a mobile number string to 10-15 digits (stripping leading +91 / 0 for 10-digit numbers).
 */
function normalizeMobileNumber(?string $raw): ?string
{
    if ($raw === null) {
        return null;
    }
    $digits = preg_replace('/\D+/', '', trim($raw));
    if (!is_string($digits) || $digits === '') {
        return null;
    }
    if (strlen($digits) === 12 && str_starts_with($digits, '91')) {
        $digits = substr($digits, 2);
    } elseif (strlen($digits) === 11 && str_starts_with($digits, '0')) {
        $digits = substr($digits, 1);
    }
    $len = strlen($digits);
    if ($len < 10 || $len > 15) {
        return null;
    }
    return $digits;
}

/**
 * Validates JWT, verifies active user & club state in PostgreSQL, and enforces roles.
 *
 * @param string[]|null $allowedRoles
 * @return array{user_id: string, email: string, full_name: string, role: string, club_id: ?string, club_name: ?string, club_slug: ?string}
 */
function requireAuth(?array $allowedRoles = null): array
{
    $token = extractBearerToken();
    if ($token === null) {
        jsonError('Authorization Bearer token is required.', 401);
    }

    $claims = verifyJwt($token);
    $userId = $claims['user_id'] ?? null;

    if (!is_string($userId) || !isValidUuid($userId)) {
        jsonError('Invalid user identity in token.', 401);
    }

    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        'SELECT u.id, u.full_name, u.email, u.phone, u.role, u.club_id, u.avatar_url, u.is_active AS user_active,
                c.name AS club_name, c.slug AS club_slug, c.logo_url AS club_logo_url, c.is_active AS club_active
         FROM users u
         LEFT JOIN clubs c ON c.id = u.club_id
         WHERE u.id = :id
         LIMIT 1'
    );
    $stmt->execute([':id' => $userId]);
    $user = $stmt->fetch();

    if (!$user || !$user['user_active']) {
        jsonError('Your account is inactive or no longer exists.', 401);
    }

    if ($user['role'] === 'club_admin') {
        if (!$user['club_id'] || !$user['club_slug']) {
            jsonError('Club coordinator is not assigned to a valid club.', 403);
        }
        if (!$user['club_active']) {
            jsonError('Your club is currently disabled by the Super Admin.', 403);
        }
    }

    if ($allowedRoles !== null && !in_array($user['role'], $allowedRoles, true)) {
        jsonError('You do not have permission to access this resource.', 403);
    }

    return [
        'user_id' => (string) $user['id'],
        'email' => (string) $user['email'],
        'phone' => $user['phone'] !== null ? (string) $user['phone'] : null,
        'full_name' => (string) $user['full_name'],
        'role' => (string) $user['role'],
        'avatar_url' => $user['avatar_url'] !== null ? (string) $user['avatar_url'] : null,
        'club_id' => $user['club_id'] !== null ? (string) $user['club_id'] : null,
        'club_name' => $user['club_name'] !== null ? (string) $user['club_name'] : null,
        'club_slug' => $user['club_slug'] !== null ? (string) $user['club_slug'] : null,
        'club_logo_url' => $user['club_logo_url'] !== null ? (string) $user['club_logo_url'] : null,
    ];
}
