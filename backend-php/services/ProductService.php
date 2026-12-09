<?php

declare(strict_types=1);

require_once __DIR__ . '/../middleware/auth_guard.php';
require_once __DIR__ . '/ImageUrlHelper.php';

/**
 * Shared product CRUD + multi-image Google Drive URL normalization used by both
 * /api/admin/products.php (global) and /api/club/products.php (club-scoped).
 */
class ProductService
{
    private const ALLOWED_STATUSES = ['draft', 'published', 'archived'];
    private const MAX_IMAGES_PER_PRODUCT = 10;

    /**
     * Dispatches HTTP method for product endpoints.
     */
    public static function handleRequest(array $auth, ?string $scopedClubId): never
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        if ($method === 'POST' && isset($_POST['_method'])) {
            $override = strtoupper(trim((string) $_POST['_method']));
            if ($override === 'PUT') {
                $method = 'PUT';
            }
        }

        $pdo = getDbConnection();

        match ($method) {
            'GET' => self::listProducts($pdo, $scopedClubId),
            'POST' => self::createProduct($pdo, $auth, $scopedClubId),
            'PUT' => self::updateProduct($pdo, $scopedClubId),
            'DELETE' => self::deleteProduct($pdo, $scopedClubId),
            default => jsonError("Method {$method} is not allowed.", 405),
        };
    }

    private static function listProducts(PDO $pdo, ?string $scopedClubId): never
    {
        $conditions = [];
        $params = [];

        if ($scopedClubId !== null) {
            $conditions[] = 'p.club_id = :scoped_club_id';
            $params[':scoped_club_id'] = $scopedClubId;
        } elseif (!empty($_GET['club_id'])) {
            $filterClubId = trim((string) $_GET['club_id']);
            if (!isValidUuid($filterClubId)) {
                jsonError('Invalid club_id filter.', 400);
            }
            $conditions[] = 'p.club_id = :filter_club_id';
            $params[':filter_club_id'] = $filterClubId;
        }

        if (!empty($_GET['status'])) {
            $status = trim((string) $_GET['status']);
            if (!in_array($status, self::ALLOWED_STATUSES, true)) {
                jsonError('Invalid product status filter.', 400);
            }
            $conditions[] = 'p.status = :status';
            $params[':status'] = $status;
        }

        if (!empty($_GET['category_id'])) {
            $filterCatId = trim((string) $_GET['category_id']);
            if (!isValidUuid($filterCatId)) {
                jsonError('Invalid category_id filter.', 400);
            }
            $conditions[] = 'p.category_id = :filter_category_id';
            $params[':filter_category_id'] = $filterCatId;
        }

        if (isset($_GET['is_customizable']) && $_GET['is_customizable'] !== '') {
            $rawCustomizable = strtolower(trim((string) $_GET['is_customizable']));
            if (in_array($rawCustomizable, ['1', 'true', 'customizable'], true)) {
                $conditions[] = 'p.is_customizable = TRUE';
            } elseif (in_array($rawCustomizable, ['0', 'false', 'non_customizable'], true)) {
                $conditions[] = 'p.is_customizable = FALSE';
            }
        }

        if (!empty($_GET['search'])) {
            $search = '%' . trim((string) $_GET['search']) . '%';
            $conditions[] = '(p.title ILIKE :search OR p.description ILIKE :search)';
            $params[':search'] = $search;
        }

        if ($scopedClubId === null && !empty($_GET['placement'])) {
            $placement = trim((string) $_GET['placement']);
            if ($placement === 'spotlight') {
                $conditions[] = 'p.is_spotlight = TRUE';
            } elseif ($placement === 'highlighted') {
                $conditions[] = 'p.is_highlighted = TRUE';
            }
        }

        $whereClause = $conditions ? ('WHERE ' . implode(' AND ', $conditions)) : '';

        $sql = "SELECT p.id, p.club_id, c.name AS club_name, c.slug AS club_slug,
                       p.category_id, COALESCE(cat.name, 'Others') AS category_name,
                       COALESCE(cat.slug, 'others') AS category_slug, p.subcategory,
                       p.title, p.slug, p.description, p.original_price, p.price, p.stock_quantity,
                       p.status, p.thumbnail_url, p.image_urls,
                       p.is_spotlight, p.is_highlighted,
                       p.is_customizable, p.allow_reference_image,
                       COALESCE((SELECT ROUND(AVG(ir.product_rating)::numeric, 1)::float8 FROM item_ratings ir WHERE ir.product_id = p.id), 0) AS rating_avg,
                       (SELECT COUNT(*)::int FROM item_ratings ir WHERE ir.product_id = p.id) AS rating_count,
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
                                      a.is_active,
                                      COALESCE((SELECT ROUND(AVG(ir2.artist_rating)::numeric, 1)::float8 FROM item_ratings ir2 WHERE ir2.artist_id = a.id AND ir2.artist_rating IS NOT NULL), 0) AS rating_avg,
                                      (SELECT COUNT(*)::int FROM item_ratings ir2 WHERE ir2.artist_id = a.id AND ir2.artist_rating IS NOT NULL) AS rating_count
                               FROM product_artists pa
                               INNER JOIN artists a ON a.id = pa.artist_id
                               WHERE pa.product_id = p.id
                               ORDER BY a.name ASC
                           ) AS artist_rows
                       ), '[]'::json)::text AS artists,
                       p.created_by,
                       p.created_at, p.updated_at
                FROM products p
                INNER JOIN clubs c ON c.id = p.club_id
                LEFT JOIN categories cat ON cat.id = p.category_id
                {$whereClause}
                ORDER BY p.created_at DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $products = array_map([self::class, 'formatProductRow'], $rows);
        jsonResponse(true, ['products' => $products]);
    }

    private static function createProduct(PDO $pdo, array $auth, ?string $scopedClubId): never
    {
        $input = self::readRequestInput();

        $clubId = $scopedClubId ?? trim((string) ($input['club_id'] ?? ''));
        if (!isValidUuid($clubId)) {
            jsonError('A valid club_id is required.', 422);
        }

        self::fetchClubOrFail($pdo, $clubId);

        $validated = self::validateProductFields($input, true);
        $imageUrls = self::extractAndNormalizeImageUrls($input, true);
        $thumbnailUrl = $imageUrls[0];
        $slug = self::ensureUniqueProductSlug($pdo, $clubId, slugify($validated['title']));
        $categoryId = self::resolveCategoryId($pdo, $input['category_id'] ?? null);
        $subcategory = self::sanitizeSubcategory($input['subcategory'] ?? '');

        $isSpotlight = $scopedClubId === null
            ? filter_var($input['is_spotlight'] ?? false, FILTER_VALIDATE_BOOLEAN)
            : false;
        $isHighlighted = $scopedClubId === null
            ? filter_var($input['is_highlighted'] ?? false, FILTER_VALIDATE_BOOLEAN)
            : false;
        $isCustomizable = filter_var($input['is_customizable'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $allowReferenceImage = $isCustomizable
            ? filter_var($input['allow_reference_image'] ?? false, FILTER_VALIDATE_BOOLEAN)
            : false;
        $artistIds = $isCustomizable
            ? self::validateClubArtistIds($pdo, $clubId, $input['artist_ids'] ?? [])
            : [];

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO products (club_id, category_id, subcategory, title, slug, description, original_price, price, stock_quantity, status, thumbnail_url, image_urls, is_spotlight, is_highlighted, is_customizable, allow_reference_image, created_by)
                 VALUES (:club_id, :category_id, :subcategory, :title, :slug, :description, :original_price, :price, :stock_quantity, :status, :thumbnail_url, :image_urls::jsonb, :is_spotlight, :is_highlighted, :is_customizable, :allow_reference_image, :created_by)
                 RETURNING id'
            );

            $stmt->execute([
                ':club_id' => $clubId,
                ':category_id' => $categoryId,
                ':subcategory' => $subcategory,
                ':title' => $validated['title'],
                ':slug' => $slug,
                ':description' => $validated['description'],
                ':original_price' => $validated['original_price'],
                ':price' => $validated['price'],
                ':stock_quantity' => $validated['stock_quantity'],
                ':status' => $validated['status'],
                ':thumbnail_url' => $thumbnailUrl,
                ':image_urls' => json_encode($imageUrls, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
                ':is_spotlight' => $isSpotlight ? 'true' : 'false',
                ':is_highlighted' => $isHighlighted ? 'true' : 'false',
                ':is_customizable' => $isCustomizable ? 'true' : 'false',
                ':allow_reference_image' => $allowReferenceImage ? 'true' : 'false',
                ':created_by' => $auth['user_id'],
            ]);

            $newId = (string) $stmt->fetchColumn();
            self::syncProductArtists($pdo, $newId, $artistIds);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $created = self::fetchSingleProduct($pdo, $newId, $scopedClubId);

        jsonResponse(true, ['product' => $created], 'Product created successfully.', 201);
    }

    private static function updateProduct(PDO $pdo, ?string $scopedClubId): never
    {
        $input = self::readRequestInput();

        $productId = trim((string) ($input['id'] ?? $_GET['id'] ?? ''));
        if (!isValidUuid($productId)) {
            jsonError('A valid product id is required.', 422);
        }

        $existing = self::fetchSingleProduct($pdo, $productId, $scopedClubId);
        if (!$existing) {
            jsonError('Product not found or access denied.', 404);
        }

        $targetClubId = $scopedClubId ?? (
            isset($input['club_id']) && trim((string) $input['club_id']) !== ''
                ? trim((string) $input['club_id'])
                : (string) $existing['club_id']
        );

        if (!isValidUuid($targetClubId)) {
            jsonError('Invalid club_id provided.', 422);
        }

        self::fetchClubOrFail($pdo, $targetClubId);

        $merged = [
            'title' => $input['title'] ?? $existing['title'],
            'description' => $input['description'] ?? $existing['description'],
            'original_price' => array_key_exists('original_price', $input)
                ? $input['original_price']
                : $existing['original_price'],
            'price' => $input['price'] ?? $existing['price'],
            'stock_quantity' => $input['stock_quantity'] ?? $existing['stock_quantity'],
            'status' => $input['status'] ?? $existing['status'],
        ];

        $validated = self::validateProductFields($merged, true);
        $slug = $validated['title'] !== $existing['title'] || $targetClubId !== $existing['club_id']
            ? self::ensureUniqueProductSlug($pdo, $targetClubId, slugify($validated['title']), $productId)
            : (string) $existing['slug'];

        $hasImageInput = array_key_exists('image_urls', $input) || array_key_exists('thumbnail_url', $input);
        $imageUrls = $hasImageInput
            ? self::extractAndNormalizeImageUrls($input, true)
            : $existing['image_urls'];
        $thumbnailUrl = $imageUrls[0] ?? (string) $existing['thumbnail_url'];

        $categoryId = array_key_exists('category_id', $input)
            ? self::resolveCategoryId($pdo, $input['category_id'])
            : $existing['category_id'];
        $subcategory = array_key_exists('subcategory', $input)
            ? self::sanitizeSubcategory($input['subcategory'])
            : (string) $existing['subcategory'];

        $isSpotlight = $scopedClubId === null && array_key_exists('is_spotlight', $input)
            ? filter_var($input['is_spotlight'], FILTER_VALIDATE_BOOLEAN)
            : (bool) ($existing['is_spotlight'] ?? false);
        $isHighlighted = $scopedClubId === null && array_key_exists('is_highlighted', $input)
            ? filter_var($input['is_highlighted'], FILTER_VALIDATE_BOOLEAN)
            : (bool) ($existing['is_highlighted'] ?? false);

        $isCustomizable = array_key_exists('is_customizable', $input)
            ? filter_var($input['is_customizable'], FILTER_VALIDATE_BOOLEAN)
            : (bool) ($existing['is_customizable'] ?? false);

        $allowReferenceImage = !$isCustomizable
            ? false
            : (array_key_exists('allow_reference_image', $input)
                ? filter_var($input['allow_reference_image'], FILTER_VALIDATE_BOOLEAN)
                : (bool) ($existing['allow_reference_image'] ?? false));

        $shouldSyncArtists = false;
        $artistIds = $existing['artist_ids'] ?? [];
        if (!$isCustomizable || $targetClubId !== (string) $existing['club_id']) {
            $shouldSyncArtists = true;
            $artistIds = $isCustomizable && array_key_exists('artist_ids', $input)
                ? self::validateClubArtistIds($pdo, $targetClubId, $input['artist_ids'])
                : [];
        } elseif (array_key_exists('artist_ids', $input)) {
            $shouldSyncArtists = true;
            $artistIds = self::validateClubArtistIds($pdo, $targetClubId, $input['artist_ids']);
        }

        $whereScope = $scopedClubId !== null ? 'AND club_id = :scoped_club_id' : '';
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                "UPDATE products
                 SET club_id = :club_id,
                     category_id = :category_id,
                     subcategory = :subcategory,
                     title = :title,
                     slug = :slug,
                     description = :description,
                     original_price = :original_price,
                     price = :price,
                     stock_quantity = :stock_quantity,
                     status = :status,
                     thumbnail_url = :thumbnail_url,
                     image_urls = :image_urls::jsonb,
                     is_spotlight = :is_spotlight,
                     is_highlighted = :is_highlighted,
                     is_customizable = :is_customizable,
                     allow_reference_image = :allow_reference_image
                 WHERE id = :id {$whereScope}"
            );

            $params = [
                ':club_id' => $targetClubId,
                ':category_id' => $categoryId,
                ':subcategory' => $subcategory,
                ':title' => $validated['title'],
                ':slug' => $slug,
                ':description' => $validated['description'],
                ':original_price' => $validated['original_price'],
                ':price' => $validated['price'],
                ':stock_quantity' => $validated['stock_quantity'],
                ':status' => $validated['status'],
                ':thumbnail_url' => $thumbnailUrl,
                ':image_urls' => json_encode($imageUrls, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
                ':is_spotlight' => $isSpotlight ? 'true' : 'false',
                ':is_highlighted' => $isHighlighted ? 'true' : 'false',
                ':is_customizable' => $isCustomizable ? 'true' : 'false',
                ':allow_reference_image' => $allowReferenceImage ? 'true' : 'false',
                ':id' => $productId,
            ];
            if ($scopedClubId !== null) {
                $params[':scoped_club_id'] = $scopedClubId;
            }
            $stmt->execute($params);

            if ($shouldSyncArtists) {
                self::syncProductArtists($pdo, $productId, $artistIds);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $updated = self::fetchSingleProduct($pdo, $productId, $scopedClubId);
        jsonResponse(true, ['product' => $updated], 'Product updated successfully.');
    }

    private static function deleteProduct(PDO $pdo, ?string $scopedClubId): never
    {
        $input = readJsonBody();
        $productId = trim((string) ($_GET['id'] ?? $input['id'] ?? ''));

        if (!isValidUuid($productId)) {
            jsonError('A valid product id is required.', 422);
        }

        $existing = self::fetchSingleProduct($pdo, $productId, $scopedClubId);
        if (!$existing) {
            jsonError('Product not found or access denied.', 404);
        }

        $whereScope = $scopedClubId !== null ? 'AND club_id = :scoped_club_id' : '';
        $stmt = $pdo->prepare("DELETE FROM products WHERE id = :id {$whereScope}");
        $params = [':id' => $productId];
        if ($scopedClubId !== null) {
            $params[':scoped_club_id'] = $scopedClubId;
        }
        $stmt->execute($params);

        jsonResponse(true, ['deleted_id' => $productId], 'Product deleted successfully.');
    }

    private static function readRequestInput(): array
    {
        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
        if (stripos($contentType, 'multipart/form-data') !== false || stripos($contentType, 'application/x-www-form-urlencoded') !== false) {
            return $_POST;
        }
        return readJsonBody();
    }

    /**
     * Validates and normalizes an array of Google Drive / HTTPS image links.
     *
     * @return string[]
     */
    private static function extractAndNormalizeImageUrls(array $input, bool $required): array
    {
        if (isset($input['image_urls'])) {
            return normalizeImageUrlList(
                $input['image_urls'],
                $required,
                self::MAX_IMAGES_PER_PRODUCT,
                'At least one Google Drive or HTTPS image link is required.'
            );
        }
        if (!empty($input['thumbnail_url'])) {
            return normalizeImageUrlList(
                [(string) $input['thumbnail_url']],
                $required,
                self::MAX_IMAGES_PER_PRODUCT,
                'At least one Google Drive or HTTPS image link is required.'
            );
        }
        return normalizeImageUrlList(
            [],
            $required,
            self::MAX_IMAGES_PER_PRODUCT,
            'At least one Google Drive or HTTPS image link is required.'
        );
    }

    /**
     * @return string[]
     */
    private static function validateClubArtistIds(PDO $pdo, string $clubId, mixed $rawIds): array
    {
        if (!is_array($rawIds) || count($rawIds) === 0) {
            return [];
        }

        $unique = [];
        foreach ($rawIds as $raw) {
            $id = trim((string) $raw);
            if ($id === '') {
                continue;
            }
            if (!isValidUuid($id)) {
                jsonError('Invalid artist_id provided.', 422);
            }
            if (!in_array($id, $unique, true)) {
                $unique[] = $id;
            }
        }

        if (count($unique) === 0) {
            return [];
        }

        $placeholders = implode(',', array_fill(0, count($unique), '?'));
        $stmt = $pdo->prepare(
            "SELECT id::text FROM artists WHERE club_id = ? AND id IN ({$placeholders})"
        );
        $stmt->execute(array_merge([$clubId], $unique));
        $validIds = array_map('strval', $stmt->fetchAll(PDO::FETCH_COLUMN));

        if (count($validIds) !== count($unique)) {
            jsonError('One or more selected artists do not belong to this club.', 422);
        }

        return $unique;
    }

    /**
     * @param string[] $artistIds
     */
    private static function syncProductArtists(PDO $pdo, string $productId, array $artistIds): void
    {
        $del = $pdo->prepare('DELETE FROM product_artists WHERE product_id = :product_id');
        $del->execute([':product_id' => $productId]);

        if (count($artistIds) === 0) {
            return;
        }

        $ins = $pdo->prepare(
            'INSERT INTO product_artists (product_id, artist_id) VALUES (:product_id, :artist_id) ON CONFLICT DO NOTHING'
        );
        foreach ($artistIds as $artistId) {
            $ins->execute([
                ':product_id' => $productId,
                ':artist_id' => $artistId,
            ]);
        }
    }

    private static function resolveCategoryId(PDO $pdo, mixed $rawCategoryId): ?string
    {
        $catId = trim((string) ($rawCategoryId ?? ''));
        if ($catId !== '') {
            if (!isValidUuid($catId)) {
                jsonError('Invalid category_id provided.', 422);
            }
            $check = $pdo->prepare('SELECT id FROM categories WHERE id = :id LIMIT 1');
            $check->execute([':id' => $catId]);
            if (!$check->fetch()) {
                jsonError('Selected category does not exist.', 404);
            }
            return $catId;
        }

        $others = $pdo->query("SELECT id FROM categories WHERE slug = 'others' LIMIT 1")->fetchColumn();
        return $others !== false ? (string) $others : null;
    }

    private static function sanitizeSubcategory(mixed $raw): string
    {
        $sub = trim((string) ($raw ?? ''));
        if (strlen($sub) > 120) {
            jsonError('Subcategory cannot exceed 120 characters.', 422);
        }
        return $sub;
    }

    private static function fetchClubOrFail(PDO $pdo, string $clubId): array
    {
        $stmt = $pdo->prepare('SELECT id, name, slug, is_active FROM clubs WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $clubId]);
        $club = $stmt->fetch();
        if (!$club) {
            jsonError('Target club does not exist.', 404);
        }
        return $club;
    }

    private static function fetchSingleProduct(PDO $pdo, string $productId, ?string $scopedClubId): ?array
    {
        $whereScope = $scopedClubId !== null ? 'AND p.club_id = :scoped_club_id' : '';
        $stmt = $pdo->prepare(
            "SELECT p.id, p.club_id, c.name AS club_name, c.slug AS club_slug,
                    p.category_id, COALESCE(cat.name, 'Others') AS category_name,
                    COALESCE(cat.slug, 'others') AS category_slug, p.subcategory,
                    p.title, p.slug, p.description, p.original_price, p.price, p.stock_quantity,
                    p.status, p.thumbnail_url, p.image_urls,
                    p.is_spotlight, p.is_highlighted,
                    p.is_customizable, p.allow_reference_image,
                    COALESCE((SELECT ROUND(AVG(ir.product_rating)::numeric, 1)::float8 FROM item_ratings ir WHERE ir.product_id = p.id), 0) AS rating_avg,
                    (SELECT COUNT(*)::int FROM item_ratings ir WHERE ir.product_id = p.id) AS rating_count,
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
                                   a.is_active,
                                   COALESCE((SELECT ROUND(AVG(ir2.artist_rating)::numeric, 1)::float8 FROM item_ratings ir2 WHERE ir2.artist_id = a.id AND ir2.artist_rating IS NOT NULL), 0) AS rating_avg,
                                   (SELECT COUNT(*)::int FROM item_ratings ir2 WHERE ir2.artist_id = a.id AND ir2.artist_rating IS NOT NULL) AS rating_count
                            FROM product_artists pa
                            INNER JOIN artists a ON a.id = pa.artist_id
                            WHERE pa.product_id = p.id
                            ORDER BY a.name ASC
                        ) AS artist_rows
                    ), '[]'::json)::text AS artists,
                    p.created_by,
                    p.created_at, p.updated_at
             FROM products p
             INNER JOIN clubs c ON c.id = p.club_id
             LEFT JOIN categories cat ON cat.id = p.category_id
             WHERE p.id = :id {$whereScope}
             LIMIT 1"
        );
        $params = [':id' => $productId];
        if ($scopedClubId !== null) {
            $params[':scoped_club_id'] = $scopedClubId;
        }
        $stmt->execute($params);
        $row = $stmt->fetch();

        return $row ? self::formatProductRow($row) : null;
    }

    private static function validateProductFields(array $input, bool $requireAll): array
    {
        $title = trim((string) ($input['title'] ?? ''));
        $description = trim((string) ($input['description'] ?? ''));
        $originalPriceRaw = $input['original_price'] ?? null;
        $priceRaw = $input['price'] ?? null;
        $stockRaw = $input['stock_quantity'] ?? 0;
        $status = trim((string) ($input['status'] ?? 'draft'));

        if ($requireAll && $title === '') {
            jsonError('Product title is required.', 422);
        }
        if (strlen($title) > 180) {
            jsonError('Product title cannot exceed 180 characters.', 422);
        }

        if (!is_numeric($priceRaw) || (float) $priceRaw < 0) {
            jsonError('Discounted / selling price must be a valid non-negative number.', 422);
        }

        $originalPrice = null;
        if ($originalPriceRaw !== null && trim((string) $originalPriceRaw) !== '') {
            if (!is_numeric($originalPriceRaw) || (float) $originalPriceRaw < 0) {
                jsonError('Actual (slashed) price must be a valid non-negative number.', 422);
            }
            if ((float) $originalPriceRaw < (float) $priceRaw) {
                jsonError('Actual (slashed) price must be greater than or equal to the selling price.', 422);
            }
            $originalPrice = number_format((float) $originalPriceRaw, 2, '.', '');
        }

        if (!is_numeric($stockRaw) || (int) $stockRaw < 0) {
            jsonError('Stock quantity must be a non-negative integer.', 422);
        }

        if (!in_array($status, self::ALLOWED_STATUSES, true)) {
            jsonError('Status must be one of: draft, published, archived.', 422);
        }

        return [
            'title' => $title,
            'description' => $description,
            'original_price' => $originalPrice,
            'price' => number_format((float) $priceRaw, 2, '.', ''),
            'stock_quantity' => (int) $stockRaw,
            'status' => $status,
        ];
    }

    private static function ensureUniqueProductSlug(PDO $pdo, string $clubId, string $baseSlug, ?string $ignoreProductId = null): string
    {
        $candidate = $baseSlug;
        $suffix = 2;

        while (true) {
            $sql = 'SELECT id FROM products WHERE club_id = :club_id AND slug = :slug';
            $params = [':club_id' => $clubId, ':slug' => $candidate];

            if ($ignoreProductId !== null) {
                $sql .= ' AND id <> :ignore_id';
                $params[':ignore_id'] = $ignoreProductId;
            }

            $stmt = $pdo->prepare($sql . ' LIMIT 1');
            $stmt->execute($params);

            if (!$stmt->fetch()) {
                return $candidate;
            }

            $candidate = "{$baseSlug}-{$suffix}";
            $suffix++;
        }
    }

    private static function formatProductRow(array $row): array
    {
        $decodedImages = [];
        if (isset($row['image_urls'])) {
            $parsed = is_string($row['image_urls'])
                ? json_decode($row['image_urls'], true)
                : $row['image_urls'];
            if (is_array($parsed)) {
                $decodedImages = array_values(array_filter(array_map('strval', $parsed)));
            }
        }

        $thumbnailUrl = (string) $row['thumbnail_url'];
        if (count($decodedImages) === 0 && $thumbnailUrl !== '') {
            $decodedImages = [$thumbnailUrl];
        }

        $decodedArtists = [];
        if (isset($row['artists'])) {
            $parsedArtists = is_string($row['artists'])
                ? json_decode($row['artists'], true)
                : $row['artists'];
            if (is_array($parsedArtists)) {
                foreach ($parsedArtists as $artist) {
                    if (!is_array($artist)) {
                        continue;
                    }
                    $artworks = is_array($artist['artwork_urls'] ?? null)
                        ? array_values(array_filter(array_map('strval', $artist['artwork_urls'])))
                        : [];
                    $decodedArtists[] = [
                        'id' => (string) ($artist['id'] ?? ''),
                        'club_id' => (string) ($artist['club_id'] ?? ''),
                        'name' => (string) ($artist['name'] ?? ''),
                        'specialty' => (string) ($artist['specialty'] ?? ''),
                        'bio' => (string) ($artist['bio'] ?? ''),
                        'avatar_url' => isset($artist['avatar_url']) && $artist['avatar_url'] !== null ? (string) $artist['avatar_url'] : null,
                        'artwork_urls' => $artworks,
                        'is_active' => (bool) ($artist['is_active'] ?? true),
                        'rating_avg' => (float) ($artist['rating_avg'] ?? 0),
                        'rating_count' => (int) ($artist['rating_count'] ?? 0),
                    ];
                }
            }
        }

        return [
            'id' => (string) $row['id'],
            'club_id' => (string) $row['club_id'],
            'club_name' => (string) $row['club_name'],
            'club_slug' => (string) $row['club_slug'],
            'category_id' => $row['category_id'] !== null ? (string) $row['category_id'] : null,
            'category_name' => (string) ($row['category_name'] ?? 'Others'),
            'category_slug' => (string) ($row['category_slug'] ?? 'others'),
            'subcategory' => (string) ($row['subcategory'] ?? ''),
            'title' => (string) $row['title'],
            'slug' => (string) $row['slug'],
            'description' => (string) $row['description'],
            'original_price' => isset($row['original_price']) && $row['original_price'] !== null ? (float) $row['original_price'] : null,
            'price' => (float) $row['price'],
            'stock_quantity' => (int) $row['stock_quantity'],
            'status' => (string) $row['status'],
            'thumbnail_url' => $thumbnailUrl,
            'image_urls' => $decodedImages,
            'is_spotlight' => (bool) ($row['is_spotlight'] ?? false),
            'is_highlighted' => (bool) ($row['is_highlighted'] ?? false),
            'is_customizable' => (bool) ($row['is_customizable'] ?? false),
            'allow_reference_image' => (bool) ($row['allow_reference_image'] ?? false),
            'rating_avg' => (float) ($row['rating_avg'] ?? 0),
            'rating_count' => (int) ($row['rating_count'] ?? 0),
            'artist_ids' => array_values(array_map(static fn (array $a): string => $a['id'], $decodedArtists)),
            'artists' => $decodedArtists,
            'created_by' => $row['created_by'] !== null ? (string) $row['created_by'] : null,
            'created_at' => (string) $row['created_at'],
            'updated_at' => (string) $row['updated_at'],
        ];
    }
}
