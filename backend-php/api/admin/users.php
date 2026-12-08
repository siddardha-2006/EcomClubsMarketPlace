<?php

declare(strict_types=1);

require_once __DIR__ . '/../../middleware/auth_guard.php';

$auth = requireAuth(['super_admin']);
$pdo = getDbConnection();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

match ($method) {
    'GET' => listUsers($pdo),
    'PATCH' => toggleUserStatus($pdo, (string) $auth['user_id']),
    default => jsonError("Method {$method} is not allowed.", 405),
};

function listUsers(PDO $pdo): never
{
    $conditions = [];
    $params = [];

    if (!empty($_GET['role'])) {
        $role = trim((string) $_GET['role']);
        if (!in_array($role, ['customer', 'club_admin', 'super_admin'], true)) {
            jsonError('Invalid role filter.', 400);
        }
        $conditions[] = 'u.role = :role';
        $params[':role'] = $role;
    }

    if (!empty($_GET['search'])) {
        $search = '%' . trim((string) $_GET['search']) . '%';
        $conditions[] = '(u.full_name ILIKE :search OR u.email ILIKE :search OR COALESCE(u.phone, \'\') ILIKE :search OR COALESCE(c.name, \'\') ILIKE :search)';
        $params[':search'] = $search;
    }

    $whereClause = $conditions ? ('WHERE ' . implode(' AND ', $conditions)) : '';

    $sql = "
    SELECT json_build_object(
        'users', COALESCE((
            SELECT json_agg(row_to_json(user_rows))
            FROM (
                SELECT u.id::text AS id,
                       u.full_name,
                       u.email,
                       u.phone,
                       u.role,
                       u.club_id::text AS club_id,
                       c.name AS club_name,
                       c.slug AS club_slug,
                       u.avatar_url,
                       u.is_active,
                       u.created_at,
                       u.updated_at
                FROM users u
                LEFT JOIN clubs c ON c.id = u.club_id
                {$whereClause}
                ORDER BY u.created_at DESC
            ) AS user_rows
        ), '[]'::json),
        'stats', (
            SELECT json_build_object(
                'total_users', COUNT(*)::int,
                'customers', COUNT(*) FILTER (WHERE role = 'customer')::int,
                'club_admins', COUNT(*) FILTER (WHERE role = 'club_admin')::int,
                'super_admins', COUNT(*) FILTER (WHERE role = 'super_admin')::int,
                'active_users', COUNT(*) FILTER (WHERE is_active = TRUE)::int
            )
            FROM users
        )
    )::text AS payload";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $payloadJson = (string) ($stmt->fetchColumn() ?: '{"users":[],"stats":{}}');

    echo '{"success":true,"data":' . $payloadJson . '}';
    exit;
}

function toggleUserStatus(PDO $pdo, string $currentAdminId): never
{
    $input = readJsonBody();
    $targetId = trim((string) ($input['id'] ?? ''));

    if (!isValidUuid($targetId)) {
        jsonError('A valid user id is required.', 422);
    }

    if ($targetId === $currentAdminId) {
        jsonError('You cannot deactivate your own Super Admin account.', 422);
    }

    $existingStmt = $pdo->prepare('SELECT id, is_active FROM users WHERE id = :id LIMIT 1');
    $existingStmt->execute([':id' => $targetId]);
    $existing = $existingStmt->fetch();

    if (!$existing) {
        jsonError('User not found.', 404);
    }

    $isActive = array_key_exists('is_active', $input)
        ? filter_var($input['is_active'], FILTER_VALIDATE_BOOLEAN)
        : !(bool) $existing['is_active'];

    $updateStmt = $pdo->prepare(
        'UPDATE users
         SET is_active = :is_active
         WHERE id = :id
         RETURNING id, is_active, updated_at'
    );
    $updateStmt->execute([
        ':is_active' => $isActive ? 'true' : 'false',
        ':id' => $targetId,
    ]);
    $updated = $updateStmt->fetch();

    jsonResponse(true, [
        'user' => [
            'id' => (string) $updated['id'],
            'is_active' => (bool) $updated['is_active'],
            'updated_at' => (string) $updated['updated_at'],
        ],
    ], $isActive ? 'User enabled successfully.' : 'User disabled successfully.');
}
