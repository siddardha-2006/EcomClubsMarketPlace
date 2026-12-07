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
                       p.title, p.slug, p.description, p.price, p.stock_quantity,
                       p.status, p.thumbnail_url, p.image_urls,
                       p.is_spotlight, p.is_highlighted, p.created_by,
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

        $stmt = $pdo->prepare(
            'INSERT INTO products (club_id, category_id, subcategory, title, slug, description, price, stock_quantity, status, thumbnail_url, image_urls, is_spotlight, is_highlighted, created_by)
             VALUES (:club_id, :category_id, :subcategory, :title, :slug, :description, :price, :stock_quantity, :status, :thumbnail_url, :image_urls::jsonb, :is_spotlight, :is_highlighted, :created_by)
             RETURNING id'
        );

        $stmt->execute([
            ':club_id' => $clubId,
            ':category_id' => $categoryId,
            ':subcategory' => $subcategory,
            ':title' => $validated['title'],
            ':slug' => $slug,
            ':description' => $validated['description'],
            ':price' => $validated['price'],
            ':stock_quantity' => $validated['stock_quantity'],
            ':status' => $validated['status'],
            ':thumbnail_url' => $thumbnailUrl,
            ':image_urls' => json_encode($imageUrls, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
            ':is_spotlight' => $isSpotlight ? 'true' : 'false',
            ':is_highlighted' => $isHighlighted ? 'true' : 'false',
            ':created_by' => $auth['user_id'],
        ]);

        $newId = (string) $stmt->fetchColumn();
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

        $whereScope = $scopedClubId !== null ? 'AND club_id = :scoped_club_id' : '';
        $stmt = $pdo->prepare(
            "UPDATE products
             SET club_id = :club_id,
                 category_id = :category_id,
                 subcategory = :subcategory,
                 title = :title,
                 slug = :slug,
                 description = :description,
                 price = :price,
                 stock_quantity = :stock_quantity,
                 status = :status,
                 thumbnail_url = :thumbnail_url,
                 image_urls = :image_urls::jsonb,
                 is_spotlight = :is_spotlight,
                 is_highlighted = :is_highlighted
             WHERE id = :id {$whereScope}"
        );

        $params = [
            ':club_id' => $targetClubId,
            ':category_id' => $categoryId,
            ':subcategory' => $subcategory,
            ':title' => $validated['title'],
            ':slug' => $slug,
            ':description' => $validated['description'],
            ':price' => $validated['price'],
            ':stock_quantity' => $validated['stock_quantity'],
            ':status' => $validated['status'],
            ':thumbnail_url' => $thumbnailUrl,
            ':image_urls' => json_encode($imageUrls, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
            ':is_spotlight' => $isSpotlight ? 'true' : 'false',
            ':is_highlighted' => $isHighlighted ? 'true' : 'false',
            ':id' => $productId,
        ];
        if ($scopedClubId !== null) {
            $params[':scoped_club_id'] = $scopedClubId;
        }
        $stmt->execute($params);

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
        $rawList = [];

        if (isset($input['image_urls'])) {
            if (is_string($input['image_urls'])) {
                $decoded = json_decode($input['image_urls'], true);
                $rawList = is_array($decoded) ? $decoded : preg_split('/[\r\n,]+/', $input['image_urls']);
            } elseif (is_array($input['image_urls'])) {
                $rawList = $input['image_urls'];
            }
        } elseif (!empty($input['thumbnail_url'])) {
            $rawList = [(string) $input['thumbnail_url']];
        }

        $normalized = [];
        foreach ($rawList as $raw) {
            $url = trim((string) $raw);
            if ($url === '') {
                continue;
            }
            $cleanUrl = normalizeExternalImageUrl($url);
            if (!in_array($cleanUrl, $normalized, true)) {
                $normalized[] = $cleanUrl;
            }
        }

        if ($required && count($normalized) === 0) {
            jsonError('At least one Google Drive or HTTPS image link is required.', 422);
        }

        if (count($normalized) > self::MAX_IMAGES_PER_PRODUCT) {
            jsonError('A product can have at most ' . self::MAX_IMAGES_PER_PRODUCT . ' images.', 422);
        }

        return $normalized;
    }

    private static function normalizeImageUrl(string $rawUrl): string
    {
        if (!filter_var($rawUrl, FILTER_VALIDATE_URL)) {
            jsonError("Invalid image URL: {$rawUrl}", 422);
        }

        $parts = parse_url($rawUrl);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));
        $path = (string) ($parts['path'] ?? '');
        $query = (string) ($parts['query'] ?? '');

        if (!in_array($scheme, ['https', 'http'], true)) {
            jsonError('Image links must use http:// or https://.', 422);
        }

        if (str_contains($host, 'drive.google.com')) {
            if (str_contains($path, '/folders/')) {
                jsonError('Google Drive folder links are not supported. Paste individual file share links instead.', 422);
            }

            $fileId = self::extractDriveFileId($path, $query);
            if ($fileId === null) {
                jsonError("Could not extract Google Drive file ID from: {$rawUrl}", 422);
            }

            return "https://drive.google.com/thumbnail?id={$fileId}&sz=w1200";
        }

        if ($host === 'lh3.googleusercontent.com' && preg_match('#^/d/([a-zA-Z0-9_-]{10,})#', $path, $matches)) {
            return "https://drive.google.com/thumbnail?id={$matches[1]}&sz=w1200";
        }

        return $rawUrl;
    }

    private static function extractDriveFileId(string $path, string $query): ?string
    {
        if (preg_match('#/file/d/([a-zA-Z0-9_-]{10,})#', $path, $matches)) {
            return $matches[1];
        }
        if (preg_match('#/d/([a-zA-Z0-9_-]{10,})#', $path, $matches)) {
            return $matches[1];
        }
        parse_str($query, $queryParams);
        if (!empty($queryParams['id']) && is_string($queryParams['id']) && preg_match('/^[a-zA-Z0-9_-]{10,}$/', $queryParams['id'])) {
            return $queryParams['id'];
        }
        return null;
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
                    p.title, p.slug, p.description, p.price, p.stock_quantity,
                    p.status, p.thumbnail_url, p.image_urls,
                    p.is_spotlight, p.is_highlighted, p.created_by,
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
            jsonError('Product price must be a valid non-negative number.', 422);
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
            'price' => (float) $row['price'],
            'stock_quantity' => (int) $row['stock_quantity'],
            'status' => (string) $row['status'],
            'thumbnail_url' => $thumbnailUrl,
            'image_urls' => $decodedImages,
            'is_spotlight' => (bool) ($row['is_spotlight'] ?? false),
            'is_highlighted' => (bool) ($row['is_highlighted'] ?? false),
            'created_by' => $row['created_by'] !== null ? (string) $row['created_by'] : null,
            'created_at' => (string) $row['created_at'],
            'updated_at' => (string) $row['updated_at'],
        ];
    }
}
