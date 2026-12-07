<?php

declare(strict_types=1);

require_once __DIR__ . '/../../middleware/auth_guard.php';
require_once __DIR__ . '/../../services/ImageUrlHelper.php';

$auth = requireAuth(['super_admin']);
$pdo = getDbConnection();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

match ($method) {
    'GET' => listClubsAndStats($pdo),
    'POST' => createClubWithCoordinator($pdo),
    'PATCH' => updateClub($pdo),
    default => jsonError("Method {$method} is not allowed.", 405),
};

function listClubsAndStats(PDO $pdo): never
{
    $sql = "
    SELECT json_build_object(
        'clubs', COALESCE((
            SELECT json_agg(row_to_json(club_rows))
            FROM (
                SELECT c.id::text AS id,
                       c.name,
                       c.slug,
                       c.description,
                       c.logo_url,
                       c.is_active,
                       COUNT(DISTINCT p.id)::int AS product_count,
                       COUNT(DISTINCT p.id) FILTER (WHERE p.status = 'published')::int AS published_count,
                       COUNT(DISTINCT p.id) FILTER (WHERE p.stock_quantity <= 5)::int AS low_stock_count,
                       MAX(u.full_name) AS coordinator_name,
                       MAX(u.email) AS coordinator_email,
                       c.created_at,
                       c.updated_at
                FROM clubs c
                LEFT JOIN products p ON p.club_id = c.id
                LEFT JOIN users u ON u.club_id = c.id AND u.role = 'club_admin'
                GROUP BY c.id
                ORDER BY c.created_at DESC
            ) AS club_rows
        ), '[]'::json),
        'stats', json_build_object(
            'total_clubs', (SELECT COUNT(*)::int FROM clubs),
            'active_clubs', (SELECT COUNT(*)::int FROM clubs WHERE is_active = TRUE),
            'total_products', (SELECT COUNT(*)::int FROM products),
            'published_products', (SELECT COUNT(*)::int FROM products WHERE status = 'published'),
            'low_stock_products', (SELECT COUNT(*)::int FROM products WHERE stock_quantity <= 5),
            'total_users', (SELECT COUNT(*)::int FROM users),
            'customer_users', (SELECT COUNT(*)::int FROM users WHERE role = 'customer')
        )
    )::text AS payload";

    $payloadJson = (string) ($pdo->query($sql)->fetchColumn() ?: '{"clubs":[],"stats":{}}');
    echo '{"success":true,"data":' . $payloadJson . '}';
    exit;
}

function createClubWithCoordinator(PDO $pdo): never
{
    $input = readJsonBody();

    $name = trim((string) ($input['name'] ?? ''));
    $description = trim((string) ($input['description'] ?? ''));
    $rawLogo = trim((string) ($input['logo_url'] ?? ''));
    $logoUrl = $rawLogo !== '' ? normalizeExternalImageUrl($rawLogo) : null;
    $coordinatorName = trim((string) ($input['coordinator_name'] ?? ''));
    $coordinatorEmail = strtolower(trim((string) ($input['coordinator_email'] ?? '')));
    $coordinatorPassword = (string) ($input['coordinator_password'] ?? '');

    if ($name === '' || strlen($name) > 120) {
        jsonError('Club name is required (max 120 characters).', 422);
    }
    if ($coordinatorEmail === '' || !filter_var($coordinatorEmail, FILTER_VALIDATE_EMAIL)) {
        jsonError('A valid coordinator email is required.', 422);
    }
    if (strlen($coordinatorPassword) < 6) {
        jsonError('Coordinator password must be at least 6 characters.', 422);
    }

    if ($coordinatorName === '') {
        $coordinatorName = "{$name} Coordinator";
    }

    $slug = slugify($name);

    $dupClub = $pdo->prepare('SELECT id FROM clubs WHERE LOWER(name) = LOWER(:name) OR slug = :slug LIMIT 1');
    $dupClub->execute([':name' => $name, ':slug' => $slug]);
    if ($dupClub->fetch()) {
        jsonError('A club with this name or slug already exists.', 409);
    }

    $dupUser = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = :email LIMIT 1');
    $dupUser->execute([':email' => $coordinatorEmail]);
    if ($dupUser->fetch()) {
        jsonError('A user account with this coordinator email already exists.', 409);
    }

    $passwordHash = password_hash($coordinatorPassword, PASSWORD_BCRYPT, ['cost' => 10]);

    try {
        $pdo->beginTransaction();

        $clubStmt = $pdo->prepare(
            'INSERT INTO clubs (name, slug, description, logo_url, is_active)
             VALUES (:name, :slug, :description, :logo_url, TRUE)
             RETURNING id, name, slug, description, logo_url, is_active, created_at, updated_at'
        );
        $clubStmt->execute([
            ':name' => $name,
            ':slug' => $slug,
            ':description' => $description,
            ':logo_url' => $logoUrl,
        ]);
        $club = $clubStmt->fetch();

        $userStmt = $pdo->prepare(
            'INSERT INTO users (full_name, email, password_hash, role, club_id, is_active)
             VALUES (:full_name, :email, :password_hash, \'club_admin\', :club_id, TRUE)'
        );
        $userStmt->execute([
            ':full_name' => $coordinatorName,
            ':email' => $coordinatorEmail,
            ':password_hash' => $passwordHash,
            ':club_id' => $club['id'],
        ]);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('Create club transaction failed: ' . $e->getMessage());
        jsonError('Failed to create club and coordinator account.', 500);
    }

    jsonResponse(true, [
        'club' => [
            'id' => (string) $club['id'],
            'name' => (string) $club['name'],
            'slug' => (string) $club['slug'],
            'description' => (string) $club['description'],
            'logo_url' => $club['logo_url'] !== null ? (string) $club['logo_url'] : null,
            'is_active' => (bool) $club['is_active'],
            'product_count' => 0,
            'published_count' => 0,
            'low_stock_count' => 0,
            'coordinator_name' => $coordinatorName,
            'coordinator_email' => $coordinatorEmail,
            'created_at' => (string) $club['created_at'],
            'updated_at' => (string) $club['updated_at'],
        ],
    ], 'Club and coordinator account created successfully.', 201);
}

function updateClub(PDO $pdo): never
{
    $input = readJsonBody();
    $clubId = trim((string) ($input['id'] ?? $_GET['id'] ?? ''));

    if (!isValidUuid($clubId)) {
        jsonError('A valid club id is required.', 422);
    }

    $existingStmt = $pdo->prepare('SELECT id, name, slug, description, logo_url, is_active FROM clubs WHERE id = :id LIMIT 1');
    $existingStmt->execute([':id' => $clubId]);
    $existing = $existingStmt->fetch();

    if (!$existing) {
        jsonError('Club not found.', 404);
    }

    $name = isset($input['name']) ? trim((string) $input['name']) : (string) $existing['name'];
    $description = isset($input['description']) ? trim((string) $input['description']) : (string) $existing['description'];
    $logoUrl = $existing['logo_url'] !== null ? (string) $existing['logo_url'] : null;
    if (array_key_exists('logo_url', $input)) {
        $rawLogo = trim((string) ($input['logo_url'] ?? ''));
        $logoUrl = $rawLogo !== '' ? normalizeExternalImageUrl($rawLogo) : null;
    }
    $isActive = array_key_exists('is_active', $input)
        ? filter_var($input['is_active'], FILTER_VALIDATE_BOOLEAN)
        : (bool) $existing['is_active'];

    if ($name === '' || strlen($name) > 120) {
        jsonError('Club name must be between 1 and 120 characters.', 422);
    }

    $slug = $name !== $existing['name'] ? slugify($name) : (string) $existing['slug'];

    $dupCheck = $pdo->prepare('SELECT id FROM clubs WHERE (LOWER(name) = LOWER(:name) OR slug = :slug) AND id <> :id LIMIT 1');
    $dupCheck->execute([':name' => $name, ':slug' => $slug, ':id' => $clubId]);
    if ($dupCheck->fetch()) {
        jsonError('Another club already uses this name or slug.', 409);
    }

    $updateStmt = $pdo->prepare(
        'UPDATE clubs
         SET name = :name, slug = :slug, description = :description, logo_url = :logo_url, is_active = :is_active
         WHERE id = :id
         RETURNING id, name, slug, description, logo_url, is_active, created_at, updated_at'
    );
    $updateStmt->execute([
        ':name' => $name,
        ':slug' => $slug,
        ':description' => $description,
        ':logo_url' => $logoUrl,
        ':is_active' => $isActive ? 'true' : 'false',
        ':id' => $clubId,
    ]);
    $updated = $updateStmt->fetch();

    jsonResponse(true, [
        'club' => [
            'id' => (string) $updated['id'],
            'name' => (string) $updated['name'],
            'slug' => (string) $updated['slug'],
            'description' => (string) $updated['description'],
            'logo_url' => $updated['logo_url'] !== null ? (string) $updated['logo_url'] : null,
            'is_active' => (bool) $updated['is_active'],
            'created_at' => (string) $updated['created_at'],
            'updated_at' => (string) $updated['updated_at'],
        ],
    ], $isActive ? 'Club enabled successfully.' : 'Club disabled successfully.');
}
