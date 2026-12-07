<?php

declare(strict_types=1);

require_once __DIR__ . '/../../middleware/auth_guard.php';
require_once __DIR__ . '/../../services/ImageUrlHelper.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'POST');

if ($method === 'GET') {
    $auth = requireAuth(['customer']);
    jsonResponse(true, ['user' => $auth]);
}

if ($method === 'PATCH') {
    $auth = requireAuth(['customer']);
    handleUpdateProfile($auth, readJsonBody());
}

if ($method !== 'POST') {
    jsonError("Method {$method} is not allowed.", 405);
}

$input = readJsonBody();
$action = strtolower(trim((string) ($input['action'] ?? 'login')));

if ($action === 'register') {
    handleCustomerRegister($input);
}

if ($action === 'update_profile') {
    $auth = requireAuth(['customer']);
    handleUpdateProfile($auth, $input);
}

handleCustomerLogin($input);

function handleCustomerLogin(array $input): never
{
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
        'SELECT id, full_name, email, password_hash, role, club_id, avatar_url, is_active
         FROM users
         WHERE LOWER(email) = :email AND role = \'customer\'
         LIMIT 1'
    );
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string) $user['password_hash'])) {
        jsonError('Invalid email or password.', 401);
    }

    if (!$user['is_active']) {
        jsonError('Your account is inactive. Please contact support.', 403);
    }

    $userPayload = [
        'user_id' => (string) $user['id'],
        'email' => (string) $user['email'],
        'full_name' => (string) $user['full_name'],
        'role' => 'customer',
        'avatar_url' => $user['avatar_url'] !== null ? (string) $user['avatar_url'] : null,
        'club_id' => null,
        'club_name' => null,
        'club_slug' => null,
        'club_logo_url' => null,
    ];

    $token = generateJwt($userPayload);

    jsonResponse(true, [
        'token' => $token,
        'user' => $userPayload,
    ], 'Signed in successfully.');
}

function handleCustomerRegister(array $input): never
{
    $fullName = trim((string) ($input['full_name'] ?? ''));
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $password = (string) ($input['password'] ?? '');
    $rawAvatar = trim((string) ($input['avatar_url'] ?? ''));
    $avatarUrl = $rawAvatar !== '' ? normalizeExternalImageUrl($rawAvatar) : null;

    if ($fullName === '' || strlen($fullName) < 2 || strlen($fullName) > 120) {
        jsonError('Full name must be between 2 and 120 characters.', 422);
    }
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonError('Please enter a valid email address.', 422);
    }
    if (strlen($password) < 6) {
        jsonError('Password must be at least 6 characters.', 422);
    }

    $pdo = getDbConnection();
    $dupCheck = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = :email LIMIT 1');
    $dupCheck->execute([':email' => $email]);
    if ($dupCheck->fetch()) {
        jsonError('An account with this email already exists.', 409);
    }

    $passwordHash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]);

    $stmt = $pdo->prepare(
        'INSERT INTO users (full_name, email, password_hash, role, club_id, avatar_url, is_active)
         VALUES (:full_name, :email, :password_hash, \'customer\', NULL, :avatar_url, TRUE)
         RETURNING id, full_name, email, avatar_url'
    );
    $stmt->execute([
        ':full_name' => $fullName,
        ':email' => $email,
        ':password_hash' => $passwordHash,
        ':avatar_url' => $avatarUrl,
    ]);
    $created = $stmt->fetch();

    $userPayload = [
        'user_id' => (string) $created['id'],
        'email' => (string) $created['email'],
        'full_name' => (string) $created['full_name'],
        'role' => 'customer',
        'avatar_url' => $created['avatar_url'] !== null ? (string) $created['avatar_url'] : null,
        'club_id' => null,
        'club_name' => null,
        'club_slug' => null,
        'club_logo_url' => null,
    ];

    $token = generateJwt($userPayload);

    jsonResponse(true, [
        'token' => $token,
        'user' => $userPayload,
    ], 'Account created successfully.', 201);
}

function handleUpdateProfile(array $auth, array $input): never
{
    $pdo = getDbConnection();

    $fullName = array_key_exists('full_name', $input)
        ? trim((string) $input['full_name'])
        : (string) $auth['full_name'];

    if ($fullName === '' || strlen($fullName) < 2 || strlen($fullName) > 120) {
        jsonError('Full name must be between 2 and 120 characters.', 422);
    }

    $avatarUrl = $auth['avatar_url'] ?? null;
    if (array_key_exists('avatar_url', $input)) {
        $rawAvatar = trim((string) ($input['avatar_url'] ?? ''));
        $avatarUrl = $rawAvatar !== '' ? normalizeExternalImageUrl($rawAvatar) : null;
    }

    $stmt = $pdo->prepare(
        'UPDATE users
         SET full_name = :full_name, avatar_url = :avatar_url
         WHERE id = :id AND role = \'customer\'
         RETURNING id, full_name, email, avatar_url'
    );
    $stmt->execute([
        ':full_name' => $fullName,
        ':avatar_url' => $avatarUrl,
        ':id' => $auth['user_id'],
    ]);
    $updated = $stmt->fetch();

    if (!$updated) {
        jsonError('Customer account not found.', 404);
    }

    jsonResponse(true, [
        'user' => [
            'user_id' => (string) $updated['id'],
            'email' => (string) $updated['email'],
            'full_name' => (string) $updated['full_name'],
            'role' => 'customer',
            'avatar_url' => $updated['avatar_url'] !== null ? (string) $updated['avatar_url'] : null,
            'club_id' => null,
            'club_name' => null,
            'club_slug' => null,
            'club_logo_url' => null,
        ],
    ], 'Profile updated successfully.');
}
