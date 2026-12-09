<?php

declare(strict_types=1);

require_once __DIR__ . '/../../config/db.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method !== 'GET') {
    jsonError("Method {$method} is not allowed.", 405);
}

$pdo = getDbConnection();

$conditions = ["p.status = 'published'", 'c.is_active = TRUE'];
$params = [];

if (!empty($_GET['club_slug'])) {
    $conditions[] = 'c.slug = :club_slug';
    $params[':club_slug'] = trim((string) $_GET['club_slug']);
}

if (!empty($_GET['category_slug'])) {
    $conditions[] = "COALESCE(cat.slug, 'others') = :category_slug";
    $params[':category_slug'] = trim((string) $_GET['category_slug']);
}

if (!empty($_GET['search'])) {
    $conditions[] = '(p.title ILIKE :search OR p.description ILIKE :search)';
    $params[':search'] = '%' . trim((string) $_GET['search']) . '%';
}

$whereClause = 'WHERE ' . implode(' AND ', $conditions);

// Single PostgreSQL roundtrip returning clubs, categories, and published products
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
                   COUNT(p.id) FILTER (WHERE p.status = 'published')::int AS published_count
            FROM clubs c
            LEFT JOIN products p ON p.club_id = c.id
            WHERE c.is_active = TRUE
            GROUP BY c.id
            ORDER BY c.name ASC
        ) AS club_rows
    ), '[]'::json),
    'categories', COALESCE((
        SELECT json_agg(row_to_json(cat_rows))
        FROM (
            SELECT cat.id::text AS id,
                   cat.name,
                   cat.slug,
                   cat.subcategories,
                   COUNT(p.id) FILTER (WHERE p.status = 'published' AND c.is_active = TRUE)::int AS published_count
            FROM categories cat
            LEFT JOIN products p ON p.category_id = cat.id
            LEFT JOIN clubs c ON c.id = p.club_id
            WHERE cat.is_active = TRUE
            GROUP BY cat.id
            ORDER BY cat.sort_order ASC, cat.name ASC
        ) AS cat_rows
    ), '[]'::json),
    'products', COALESCE((
        SELECT json_agg(row_to_json(prod_rows))
        FROM (
            SELECT p.id::text AS id,
                   p.club_id::text AS club_id,
                   c.name AS club_name,
                   c.slug AS club_slug,
                   p.category_id::text AS category_id,
                   COALESCE(cat.name, 'Others') AS category_name,
                   COALESCE(cat.slug, 'others') AS category_slug,
                   p.subcategory,
                   p.title,
                   p.slug,
                   p.description,
                   p.original_price::float8 AS original_price,
                   p.price::float8 AS price,
                   p.stock_quantity::int AS stock_quantity,
                   p.status,
                   p.thumbnail_url,
                   CASE
                       WHEN jsonb_array_length(p.image_urls) > 0 THEN p.image_urls
                       ELSE jsonb_build_array(p.thumbnail_url)
                   END AS image_urls,
                   p.is_spotlight,
                   p.is_highlighted,
                   p.is_customizable,
                   p.allow_reference_image,
                   COALESCE((SELECT ROUND(AVG(ir.product_rating)::numeric, 1)::float8 FROM item_ratings ir WHERE ir.product_id = p.id), 0) AS rating_avg,
                   (SELECT COUNT(*)::int FROM item_ratings ir WHERE ir.product_id = p.id) AS rating_count,
                   COALESCE((
                       SELECT json_agg(row_to_json(rev_rows))
                       FROM (
                           SELECT ir.id::text AS id,
                                  ir.product_rating::int AS product_rating,
                                  ir.artist_rating::int AS artist_rating,
                                  COALESCE(oi.artist_name, '') AS artist_name,
                                  ir.review_comment,
                                  u.full_name AS reviewer_name,
                                  ir.updated_at AS created_at
                           FROM item_ratings ir
                           INNER JOIN order_items oi ON oi.id = ir.order_item_id
                           INNER JOIN users u ON u.id = ir.user_id
                           WHERE ir.product_id = p.id
                           ORDER BY ir.updated_at DESC
                           LIMIT 5
                       ) AS rev_rows
                   ), '[]'::json) AS recent_reviews,
                   COALESCE((
                       SELECT json_agg(row_to_json(artist_rows))
                       FROM (
                           SELECT a.id::text AS id,
                                  a.club_id::text AS club_id,
                                  a.name,
                                  a.specialty,
                                  a.bio,
                                  a.avatar_url,
                                  a.artwork_urls,
                                  COALESCE((SELECT ROUND(AVG(ir2.artist_rating)::numeric, 1)::float8 FROM item_ratings ir2 WHERE ir2.artist_id = a.id AND ir2.artist_rating IS NOT NULL), 0) AS rating_avg,
                                  (SELECT COUNT(*)::int FROM item_ratings ir2 WHERE ir2.artist_id = a.id AND ir2.artist_rating IS NOT NULL) AS rating_count
                           FROM product_artists pa
                           INNER JOIN artists a ON a.id = pa.artist_id
                           WHERE pa.product_id = p.id
                             AND a.is_active = TRUE
                           ORDER BY a.name ASC
                       ) AS artist_rows
                   ), '[]'::json) AS artists,
                   NULL::text AS created_by,
                   p.created_at,
                   p.updated_at
            FROM products p
            INNER JOIN clubs c ON c.id = p.club_id
            LEFT JOIN categories cat ON cat.id = p.category_id
            {$whereClause}
            ORDER BY p.created_at DESC
        ) AS prod_rows
    ), '[]'::json),
    'artists', COALESCE((
        SELECT json_agg(row_to_json(dir_artist_rows))
        FROM (
            SELECT a.id::text AS id,
                   a.club_id::text AS club_id,
                   c.name AS club_name,
                   c.slug AS club_slug,
                   a.name,
                   a.specialty,
                   a.bio,
                   a.avatar_url,
                   a.artwork_urls,
                   COALESCE((SELECT ROUND(AVG(ir3.artist_rating)::numeric, 1)::float8 FROM item_ratings ir3 WHERE ir3.artist_id = a.id AND ir3.artist_rating IS NOT NULL), 0) AS rating_avg,
                   (SELECT COUNT(*)::int FROM item_ratings ir3 WHERE ir3.artist_id = a.id AND ir3.artist_rating IS NOT NULL) AS rating_count,
                   COALESCE((
                       SELECT json_agg(p2.id::text ORDER BY p2.created_at DESC)
                       FROM product_artists pa2
                       INNER JOIN products p2 ON p2.id = pa2.product_id
                       WHERE pa2.artist_id = a.id
                         AND p2.status = 'published'
                         AND p2.is_customizable = TRUE
                   ), '[]'::json) AS product_ids
            FROM artists a
            INNER JOIN clubs c ON c.id = a.club_id
            WHERE a.is_active = TRUE
              AND c.is_active = TRUE
            ORDER BY a.name ASC
        ) AS dir_artist_rows
    ), '[]'::json)
)::text AS payload";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$payloadJson = (string) ($stmt->fetchColumn() ?: '{"clubs":[],"categories":[],"products":[],"artists":[]}');
$etag = '"' . md5($payloadJson) . '"';

header('ETag: ' . $etag);
header('Cache-Control: public, max-age=0, must-revalidate');

$ifNoneMatch = trim((string) ($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));
if ($ifNoneMatch !== '') {
    $candidates = array_map('trim', explode(',', $ifNoneMatch));
    foreach ($candidates as $candidate) {
        $normalized = preg_replace('/^W\//', '', $candidate);
        if ($normalized === $etag || $normalized === '*') {
            http_response_code(304);
            exit;
        }
    }
}

echo '{"success":true,"data":' . $payloadJson . '}';
exit;
