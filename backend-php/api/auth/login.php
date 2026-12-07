<?php

declare(strict_types=1);

require_once __DIR__ . '/../../middleware/auth_guard.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'POST');

if ($method === 'GET') {
    $auth = requireAuth(['super_admin', 'club_admin']);
    jsonResponse(true, ['user' => $auth]);
}

if ($method !== 'POST') {
    jsonError("Method {$method} is not allowed.", 405);
}

$input = readJsonBody();
$email = strtolower(trim((string) ($input['email'] ?? '')));
$password = (string) ($input['password'] ?? '');

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    jsonError('Please enter a valid email address.', 422);
}
if ($password === '') {
    jsonError('Password is required.', 422);
}

$pdo = getDbConnection();
$stmt = $pdo->prepare(
    'SELECT u.id, u.full_name, u.email, u.password_hash, u.role, u.club_id, u.avatar_url, u.is_active AS user_active,
            c.name AS club_name, c.slug AS club_slug, c.logo_url AS club_logo_url, c.is_active AS club_active
     FROM users u
     LEFT JOIN clubs c ON c.id = u.club_id
     WHERE LOWER(u.email) = :email
     LIMIT 1'
);
$stmt->execute([':email' => $email]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, (string) $user['password_hash'])) {
    jsonError('Invalid email or password.', 401);
}

if (!in_array((string) $user['role'], ['super_admin', 'club_admin'], true)) {
    jsonError('Invalid email or password.', 401);
}

if (!$user['user_active']) {
    jsonError('Your account has been deactivated. Contact the Super Admin.', 403);
}

if ($user['role'] === 'club_admin') {
    if (!$user['club_id'] || !$user['club_slug']) {
        jsonError('Coordinator account is not linked to any club.', 403);
    }
    if (!$user['club_active']) {
        jsonError('Your club is currently inactive. Contact the Super Admin.', 403);
    }
}

$userPayload = [
    'user_id' => (string) $user['id'],
    'email' => (string) $user['email'],
    'full_name' => (string) $user['full_name'],
    'role' => (string) $user['role'],
    'avatar_url' => $user['avatar_url'] !== null ? (string) $user['avatar_url'] : null,
    'club_id' => $user['club_id'] !== null ? (string) $user['club_id'] : null,
    'club_name' => $user['club_name'] !== null ? (string) $user['club_name'] : null,
    'club_slug' => $user['club_slug'] !== null ? (string) $user['club_slug'] : null,
    'club_logo_url' => $user['club_logo_url'] !== null ? (string) $user['club_logo_url'] : null,
];

$token = generateJwt($userPayload);

jsonResponse(true, [
    'token' => $token,
    'user' => $userPayload,
], 'Login successful.');
