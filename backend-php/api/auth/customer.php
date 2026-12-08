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

function formatCustomerPayload(array $row): array
{
    return [
        'user_id' => (string) $row['id'],
        'email' => (string) $row['email'],
        'phone' => isset($row['phone']) && $row['phone'] !== null ? (string) $row['phone'] : null,
        'full_name' => (string) $row['full_name'],
        'role' => 'customer',
        'avatar_url' => $row['avatar_url'] !== null ? (string) $row['avatar_url'] : null,
        'club_id' => null,
        'club_name' => null,
        'club_slug' => null,
        'club_logo_url' => null,
    ];
}

function handleCustomerLogin(array $input): never
{
    $rawIdentifier = trim((string) ($input['identifier'] ?? $input['email'] ?? $input['phone'] ?? ''));
    $password = (string) ($input['password'] ?? '');

    if ($rawIdentifier === '') {
        jsonError('Please enter your email address or mobile number.', 422);
    }
    if ($password === '') {
        jsonError('Password is required.', 422);
    }

    $pdo = getDbConnection();

    if (str_contains($rawIdentifier, '@')) {
        $email = strtolower($rawIdentifier);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonError('Please enter a valid email address.', 422);
        }
        $stmt = $pdo->prepare(
            'SELECT id, full_name, email, phone, password_hash, role, club_id, avatar_url, is_active
             FROM users
             WHERE LOWER(email) = :identifier AND role = \'customer\'
             LIMIT 1'
        );
        $stmt->execute([':identifier' => $email]);
    } else {
        $normalizedPhone = normalizeMobileNumber($rawIdentifier);
        if ($normalizedPhone === null) {
            jsonError('Please enter a valid email address or 10-digit mobile number.', 422);
        }
        $stmt = $pdo->prepare(
            'SELECT id, full_name, email, phone, password_hash, role, club_id, avatar_url, is_active
             FROM users
             WHERE phone = :identifier AND role = \'customer\'
             LIMIT 1'
        );
        $stmt->execute([':identifier' => $normalizedPhone]);
    }

    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string) $user['password_hash'])) {
        jsonError('Invalid email/mobile number or password.', 401);
    }

    if (!$user['is_active']) {
        jsonError('Your account is inactive. Please contact support.', 403);
    }

    $userPayload = formatCustomerPayload($user);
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
    $rawPhone = trim((string) ($input['phone'] ?? ''));
    $normalizedPhone = normalizeMobileNumber($rawPhone);
    $password = (string) ($input['password'] ?? '');
    $rawAvatar = trim((string) ($input['avatar_url'] ?? ''));
    $avatarUrl = $rawAvatar !== '' ? normalizeExternalImageUrl($rawAvatar) : null;

    if ($fullName === '' || strlen($fullName) < 2 || strlen($fullName) > 120) {
        jsonError('Full name must be between 2 and 120 characters.', 422);
    }
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonError('Please enter a valid email address.', 422);
    }
    if ($normalizedPhone === null) {
        jsonError('Please enter a valid 10-digit mobile number.', 422);
    }
    if (strlen($password) < 6) {
        jsonError('Password must be at least 6 characters.', 422);
    }

    $pdo = getDbConnection();
    $dupEmail = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = :email LIMIT 1');
    $dupEmail->execute([':email' => $email]);
    if ($dupEmail->fetch()) {
        jsonError('An account with this email already exists.', 409);
    }

    $dupPhone = $pdo->prepare('SELECT id FROM users WHERE phone = :phone LIMIT 1');
    $dupPhone->execute([':phone' => $normalizedPhone]);
    if ($dupPhone->fetch()) {
        jsonError('An account with this mobile number already exists.', 409);
    }

    $passwordHash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]);

    $stmt = $pdo->prepare(
        'INSERT INTO users (full_name, email, phone, password_hash, role, club_id, avatar_url, is_active)
         VALUES (:full_name, :email, :phone, :password_hash, \'customer\', NULL, :avatar_url, TRUE)
         RETURNING id, full_name, email, phone, avatar_url'
    );
    $stmt->execute([
        ':full_name' => $fullName,
        ':email' => $email,
        ':phone' => $normalizedPhone,
        ':password_hash' => $passwordHash,
        ':avatar_url' => $avatarUrl,
    ]);
    $created = $stmt->fetch();

    $userPayload = formatCustomerPayload($created);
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

    $phone = $auth['phone'] ?? null;
    if (array_key_exists('phone', $input)) {
        $normalizedPhone = normalizeMobileNumber((string) ($input['phone'] ?? ''));
        if ($normalizedPhone === null) {
            jsonError('Please enter a valid 10-digit mobile number.', 422);
        }
        $dupPhone = $pdo->prepare('SELECT id FROM users WHERE phone = :phone AND id <> :id LIMIT 1');
        $dupPhone->execute([':phone' => $normalizedPhone, ':id' => $auth['user_id']]);
        if ($dupPhone->fetch()) {
            jsonError('Another account is already using this mobile number.', 409);
        }
        $phone = $normalizedPhone;
    }

    $avatarUrl = $auth['avatar_url'] ?? null;
    if (array_key_exists('avatar_url', $input)) {
        $rawAvatar = trim((string) ($input['avatar_url'] ?? ''));
        $avatarUrl = $rawAvatar !== '' ? normalizeExternalImageUrl($rawAvatar) : null;
    }

    $stmt = $pdo->prepare(
        'UPDATE users
         SET full_name = :full_name, phone = :phone, avatar_url = :avatar_url
         WHERE id = :id AND role = \'customer\'
         RETURNING id, full_name, email, phone, avatar_url'
    );
    $stmt->execute([
        ':full_name' => $fullName,
        ':phone' => $phone,
        ':avatar_url' => $avatarUrl,
        ':id' => $auth['user_id'],
    ]);
    $updated = $stmt->fetch();

    if (!$updated) {
        jsonError('Customer account not found.', 404);
    }

    jsonResponse(true, [
        'user' => formatCustomerPayload($updated),
    ], 'Profile updated successfully.');
}
