<?php

declare(strict_types=1);

require_once __DIR__ . '/../../middleware/auth_guard.php';
require_once __DIR__ . '/../../services/ImageUrlHelper.php';

$auth = requireAuth(['club_admin']);
$pdo = getDbConnection();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

match ($method) {
    'GET' => getOwnClub($pdo, (string) $auth['club_id']),
    'PATCH' => updateOwnClub($pdo, (string) $auth['club_id']),
    default => jsonError("Method {$method} is not allowed.", 405),
};

function getOwnClub(PDO $pdo, string $clubId): never
{
    $stmt = $pdo->prepare(
        'SELECT id, name, slug, description, logo_url, is_active, created_at, updated_at
         FROM clubs
         WHERE id = :id
         LIMIT 1'
    );
    $stmt->execute([':id' => $clubId]);
    $club = $stmt->fetch();

    if (!$club) {
        jsonError('Club not found.', 404);
    }

    jsonResponse(true, [
        'club' => formatClubProfile($club),
    ]);
}

function updateOwnClub(PDO $pdo, string $clubId): never
{
    $input = readJsonBody();

    $existingStmt = $pdo->prepare(
        'SELECT id, name, slug, description, logo_url, is_active
         FROM clubs
         WHERE id = :id
         LIMIT 1'
    );
    $existingStmt->execute([':id' => $clubId]);
    $existing = $existingStmt->fetch();

    if (!$existing) {
        jsonError('Club not found.', 404);
    }

    $description = array_key_exists('description', $input)
        ? trim((string) $input['description'])
        : (string) $existing['description'];

    $logoUrl = $existing['logo_url'] !== null ? (string) $existing['logo_url'] : null;
    if (array_key_exists('logo_url', $input)) {
        $rawLogo = trim((string) ($input['logo_url'] ?? ''));
        $logoUrl = $rawLogo !== '' ? normalizeExternalImageUrl($rawLogo) : null;
    }

    $updateStmt = $pdo->prepare(
        'UPDATE clubs
         SET description = :description, logo_url = :logo_url
         WHERE id = :id
         RETURNING id, name, slug, description, logo_url, is_active, created_at, updated_at'
    );
    $updateStmt->execute([
        ':description' => $description,
        ':logo_url' => $logoUrl,
        ':id' => $clubId,
    ]);
    $updated = $updateStmt->fetch();

    jsonResponse(true, [
        'club' => formatClubProfile($updated),
    ], 'Club profile updated successfully.');
}

function formatClubProfile(array $row): array
{
    return [
        'id' => (string) $row['id'],
        'name' => (string) $row['name'],
        'slug' => (string) $row['slug'],
        'description' => (string) $row['description'],
        'logo_url' => $row['logo_url'] !== null ? (string) $row['logo_url'] : null,
        'is_active' => (bool) $row['is_active'],
        'created_at' => (string) $row['created_at'],
        'updated_at' => (string) $row['updated_at'],
    ];
}
