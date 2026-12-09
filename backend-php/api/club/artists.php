<?php

declare(strict_types=1);

require_once __DIR__ . '/../../middleware/auth_guard.php';
require_once __DIR__ . '/../../services/ImageUrlHelper.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($method === 'GET') {
    $auth = requireAuth(['club_admin', 'super_admin']);
    $pdo = getDbConnection();
    $scopedClubId = $auth['role'] === 'club_admin'
        ? (string) $auth['club_id']
        : (!empty($_GET['club_id']) ? trim((string) $_GET['club_id']) : null);

    if ($scopedClubId !== null && !isValidUuid($scopedClubId)) {
        jsonError('Invalid club_id filter.', 400);
    }

    listClubArtists($pdo, $scopedClubId);
}

$auth = requireAuth(['club_admin']);
$pdo = getDbConnection();
$clubId = (string) $auth['club_id'];

match ($method) {
    'POST' => createClubArtist($pdo, $clubId),
    'PUT', 'PATCH' => updateClubArtist($pdo, $clubId),
    'DELETE' => deleteClubArtist($pdo, $clubId),
    default => jsonError("Method {$method} is not allowed.", 405),
};

function listClubArtists(PDO $pdo, ?string $clubId): never
{
    $where = $clubId !== null ? 'WHERE a.club_id = :club_id' : '';
    $params = $clubId !== null ? [':club_id' => $clubId] : [];

    $sql = "
        SELECT a.id, a.club_id, c.name AS club_name, a.name, a.specialty, a.bio,
               a.avatar_url, a.artwork_urls, a.is_active, a.created_at, a.updated_at,
               (SELECT COUNT(*)::int FROM product_artists pa WHERE pa.artist_id = a.id) AS product_count,
               COALESCE((SELECT ROUND(AVG(ir.artist_rating)::numeric, 1)::float8 FROM item_ratings ir WHERE ir.artist_id = a.id AND ir.artist_rating IS NOT NULL), 0) AS rating_avg,
               (SELECT COUNT(*)::int FROM item_ratings ir WHERE ir.artist_id = a.id AND ir.artist_rating IS NOT NULL) AS rating_count
        FROM artists a
        INNER JOIN clubs c ON c.id = a.club_id
        {$where}
        ORDER BY a.is_active DESC, a.name ASC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $artists = array_map('formatArtistRow', $stmt->fetchAll());

    jsonResponse(true, ['artists' => $artists]);
}

function createClubArtist(PDO $pdo, string $clubId): never
{
    $input = readJsonBody();
    $name = trim((string) ($input['name'] ?? ''));
    $specialty = trim((string) ($input['specialty'] ?? ''));
    $bio = trim((string) ($input['bio'] ?? ''));
    $isActive = array_key_exists('is_active', $input)
        ? filter_var($input['is_active'], FILTER_VALIDATE_BOOLEAN)
        : true;

    if ($name === '' || strlen($name) > 120) {
        jsonError('Artist name is required (max 120 characters).', 422);
    }
    if (strlen($specialty) > 180) {
        jsonError('Artist specialty cannot exceed 180 characters.', 422);
    }

    $avatarRaw = trim((string) ($input['avatar_url'] ?? ''));
    $avatarUrl = $avatarRaw !== '' ? normalizeExternalImageUrl($avatarRaw) : null;

    $artworkUrls = normalizeImageUrlList(
        $input['artwork_urls'] ?? [],
        true,
        10,
        'Add at least one sample artwork Google Drive or HTTPS image link so buyers can view this artist\'s work.'
    );

    $stmt = $pdo->prepare(
        'INSERT INTO artists (club_id, name, specialty, bio, avatar_url, artwork_urls, is_active)
         VALUES (:club_id, :name, :specialty, :bio, :avatar_url, :artwork_urls::jsonb, :is_active)
         RETURNING id'
    );
    $stmt->execute([
        ':club_id' => $clubId,
        ':name' => $name,
        ':specialty' => $specialty,
        ':bio' => $bio,
        ':avatar_url' => $avatarUrl,
        ':artwork_urls' => json_encode($artworkUrls, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
        ':is_active' => $isActive ? 'true' : 'false',
    ]);

    $newId = (string) $stmt->fetchColumn();
    $created = fetchSingleArtist($pdo, $newId, $clubId);

    jsonResponse(true, ['artist' => $created], 'Artist profile created.', 201);
}

function updateClubArtist(PDO $pdo, string $clubId): never
{
    $input = readJsonBody();
    $artistId = trim((string) ($input['id'] ?? $_GET['id'] ?? ''));

    if (!isValidUuid($artistId)) {
        jsonError('A valid artist id is required.', 422);
    }

    $existing = fetchSingleArtist($pdo, $artistId, $clubId);
    if (!$existing) {
        jsonError('Artist not found or does not belong to your club.', 404);
    }

    $name = array_key_exists('name', $input) ? trim((string) $input['name']) : $existing['name'];
    $specialty = array_key_exists('specialty', $input) ? trim((string) $input['specialty']) : $existing['specialty'];
    $bio = array_key_exists('bio', $input) ? trim((string) $input['bio']) : $existing['bio'];
    $isActive = array_key_exists('is_active', $input)
        ? filter_var($input['is_active'], FILTER_VALIDATE_BOOLEAN)
        : $existing['is_active'];

    if ($name === '' || strlen($name) > 120) {
        jsonError('Artist name must be between 1 and 120 characters.', 422);
    }
    if (strlen($specialty) > 180) {
        jsonError('Artist specialty cannot exceed 180 characters.', 422);
    }

    $avatarUrl = $existing['avatar_url'];
    if (array_key_exists('avatar_url', $input)) {
        $avatarRaw = trim((string) ($input['avatar_url'] ?? ''));
        $avatarUrl = $avatarRaw !== '' ? normalizeExternalImageUrl($avatarRaw) : null;
    }

    $artworkUrls = array_key_exists('artwork_urls', $input)
        ? normalizeImageUrlList(
            $input['artwork_urls'],
            true,
            10,
            'At least one sample artwork Google Drive or HTTPS image link is required.'
        )
        : $existing['artwork_urls'];

    $stmt = $pdo->prepare(
        'UPDATE artists
         SET name = :name,
             specialty = :specialty,
             bio = :bio,
             avatar_url = :avatar_url,
             artwork_urls = :artwork_urls::jsonb,
             is_active = :is_active
         WHERE id = :id AND club_id = :club_id'
    );
    $stmt->execute([
        ':name' => $name,
        ':specialty' => $specialty,
        ':bio' => $bio,
        ':avatar_url' => $avatarUrl,
        ':artwork_urls' => json_encode($artworkUrls, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
        ':is_active' => $isActive ? 'true' : 'false',
        ':id' => $artistId,
        ':club_id' => $clubId,
    ]);

    $updated = fetchSingleArtist($pdo, $artistId, $clubId);
    jsonResponse(true, ['artist' => $updated], 'Artist profile updated.');
}

function deleteClubArtist(PDO $pdo, string $clubId): never
{
    $input = readJsonBody();
    $artistId = trim((string) ($_GET['id'] ?? $input['id'] ?? ''));

    if (!isValidUuid($artistId)) {
        jsonError('A valid artist id is required.', 422);
    }

    $existing = fetchSingleArtist($pdo, $artistId, $clubId);
    if (!$existing) {
        jsonError('Artist not found or does not belong to your club.', 404);
    }

    $stmt = $pdo->prepare('DELETE FROM artists WHERE id = :id AND club_id = :club_id');
    $stmt->execute([':id' => $artistId, ':club_id' => $clubId]);

    jsonResponse(true, ['deleted_id' => $artistId], 'Artist removed.');
}

function fetchSingleArtist(PDO $pdo, string $artistId, string $clubId): ?array
{
    $stmt = $pdo->prepare(
        'SELECT a.id, a.club_id, c.name AS club_name, a.name, a.specialty, a.bio,
                a.avatar_url, a.artwork_urls, a.is_active, a.created_at, a.updated_at,
                (SELECT COUNT(*)::int FROM product_artists pa WHERE pa.artist_id = a.id) AS product_count,
                COALESCE((SELECT ROUND(AVG(ir.artist_rating)::numeric, 1)::float8 FROM item_ratings ir WHERE ir.artist_id = a.id AND ir.artist_rating IS NOT NULL), 0) AS rating_avg,
                (SELECT COUNT(*)::int FROM item_ratings ir WHERE ir.artist_id = a.id AND ir.artist_rating IS NOT NULL) AS rating_count
         FROM artists a
         INNER JOIN clubs c ON c.id = a.club_id
         WHERE a.id = :id AND a.club_id = :club_id
         LIMIT 1'
    );
    $stmt->execute([':id' => $artistId, ':club_id' => $clubId]);
    $row = $stmt->fetch();

    return $row ? formatArtistRow($row) : null;
}

function formatArtistRow(array $row): array
{
    $artworks = [];
    if (isset($row['artwork_urls'])) {
        $parsed = is_string($row['artwork_urls'])
            ? json_decode($row['artwork_urls'], true)
            : $row['artwork_urls'];
        if (is_array($parsed)) {
            $artworks = array_values(array_filter(array_map('strval', $parsed)));
        }
    }

    return [
        'id' => (string) $row['id'],
        'club_id' => (string) $row['club_id'],
        'club_name' => (string) ($row['club_name'] ?? ''),
        'name' => (string) $row['name'],
        'specialty' => (string) ($row['specialty'] ?? ''),
        'bio' => (string) ($row['bio'] ?? ''),
        'avatar_url' => $row['avatar_url'] !== null ? (string) $row['avatar_url'] : null,
        'artwork_urls' => $artworks,
        'is_active' => (bool) ($row['is_active'] ?? true),
        'product_count' => (int) ($row['product_count'] ?? 0),
        'rating_avg' => (float) ($row['rating_avg'] ?? 0),
        'rating_count' => (int) ($row['rating_count'] ?? 0),
        'created_at' => (string) $row['created_at'],
        'updated_at' => (string) $row['updated_at'],
    ];
}
