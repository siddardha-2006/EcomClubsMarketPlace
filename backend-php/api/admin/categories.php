<?php

declare(strict_types=1);

require_once __DIR__ . '/../../middleware/auth_guard.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($method === 'GET') {
    $auth = requireAuth(['super_admin', 'club_admin']);
    $pdo = getDbConnection();
    listCategories($pdo, $auth['role'] === 'super_admin');
}

$auth = requireAuth(['super_admin']);
$pdo = getDbConnection();

match ($method) {
    'POST' => createCategory($pdo),
    'PATCH' => updateCategory($pdo),
    default => jsonError("Method {$method} is not allowed.", 405),
};

function listCategories(PDO $pdo, bool $includeInactive): never
{
    $whereClause = $includeInactive ? '' : 'WHERE cat.is_active = TRUE';
    $sql = "SELECT cat.id, cat.name, cat.slug, cat.subcategories, cat.is_active,
                   cat.sort_order, cat.created_at, cat.updated_at,
                   COUNT(p.id) AS product_count
            FROM categories cat
            LEFT JOIN products p ON p.category_id = cat.id
            {$whereClause}
            GROUP BY cat.id
            ORDER BY cat.sort_order ASC, cat.name ASC";

    $rows = $pdo->query($sql)->fetchAll();
    $categories = array_map('formatCategoryRow', $rows);

    jsonResponse(true, ['categories' => $categories]);
}

function createCategory(PDO $pdo): never
{
    $input = readJsonBody();
    $name = trim((string) ($input['name'] ?? ''));

    if ($name === '' || strlen($name) > 100) {
        jsonError('Category name is required (max 100 characters).', 422);
    }

    $slug = slugify($name);
    $dupCheck = $pdo->prepare('SELECT id FROM categories WHERE LOWER(name) = LOWER(:name) OR slug = :slug LIMIT 1');
    $dupCheck->execute([':name' => $name, ':slug' => $slug]);
    if ($dupCheck->fetch()) {
        jsonError('A category with this name already exists.', 409);
    }

    $subcategories = normalizeSubcategories($input['subcategories'] ?? []);
    if (count($subcategories) === 0) {
        $subcategories = ['General'];
    }

    $sortOrder = isset($input['sort_order']) && is_numeric($input['sort_order'])
        ? (int) $input['sort_order']
        : 50;

    $stmt = $pdo->prepare(
        'INSERT INTO categories (name, slug, subcategories, is_active, sort_order)
         VALUES (:name, :slug, :subcategories::jsonb, TRUE, :sort_order)
         RETURNING id, name, slug, subcategories, is_active, sort_order, created_at, updated_at'
    );
    $stmt->execute([
        ':name' => $name,
        ':slug' => $slug,
        ':subcategories' => json_encode($subcategories, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
        ':sort_order' => $sortOrder,
    ]);
    $created = $stmt->fetch();
    $created['product_count'] = 0;

    jsonResponse(true, [
        'category' => formatCategoryRow($created),
    ], 'Category created successfully.', 201);
}

function updateCategory(PDO $pdo): never
{
    $input = readJsonBody();
    $categoryId = trim((string) ($input['id'] ?? $_GET['id'] ?? ''));

    if (!isValidUuid($categoryId)) {
        jsonError('A valid category id is required.', 422);
    }

    $existingStmt = $pdo->prepare('SELECT id, name, slug, subcategories, is_active, sort_order FROM categories WHERE id = :id LIMIT 1');
    $existingStmt->execute([':id' => $categoryId]);
    $existing = $existingStmt->fetch();

    if (!$existing) {
        jsonError('Category not found.', 404);
    }

    $name = isset($input['name']) ? trim((string) $input['name']) : (string) $existing['name'];
    if ($name === '' || strlen($name) > 100) {
        jsonError('Category name must be between 1 and 100 characters.', 422);
    }

    $slug = $name !== $existing['name'] ? slugify($name) : (string) $existing['slug'];
    $dupCheck = $pdo->prepare('SELECT id FROM categories WHERE (LOWER(name) = LOWER(:name) OR slug = :slug) AND id <> :id LIMIT 1');
    $dupCheck->execute([':name' => $name, ':slug' => $slug, ':id' => $categoryId]);
    if ($dupCheck->fetch()) {
        jsonError('Another category already uses this name.', 409);
    }

    $existingSubs = json_decode((string) $existing['subcategories'], true);
    $subcategories = array_key_exists('subcategories', $input)
        ? normalizeSubcategories($input['subcategories'])
        : (is_array($existingSubs) ? $existingSubs : []);

    $isActive = array_key_exists('is_active', $input)
        ? filter_var($input['is_active'], FILTER_VALIDATE_BOOLEAN)
        : (bool) $existing['is_active'];

    $stmt = $pdo->prepare(
        'UPDATE categories
         SET name = :name, slug = :slug, subcategories = :subcategories::jsonb, is_active = :is_active
         WHERE id = :id
         RETURNING id, name, slug, subcategories, is_active, sort_order, created_at, updated_at'
    );
    $stmt->execute([
        ':name' => $name,
        ':slug' => $slug,
        ':subcategories' => json_encode($subcategories, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
        ':is_active' => $isActive ? 'true' : 'false',
        ':id' => $categoryId,
    ]);
    $updated = $stmt->fetch();

    $countStmt = $pdo->prepare('SELECT COUNT(*) FROM products WHERE category_id = :id');
    $countStmt->execute([':id' => $categoryId]);
    $updated['product_count'] = (int) $countStmt->fetchColumn();

    jsonResponse(true, [
        'category' => formatCategoryRow($updated),
    ], 'Category updated successfully.');
}

/**
 * @return string[]
 */
function normalizeSubcategories(mixed $raw): array
{
    $list = [];
    if (is_string($raw)) {
        $decoded = json_decode($raw, true);
        $list = is_array($decoded) ? $decoded : (preg_split('/[\r\n,]+/', $raw) ?: []);
    } elseif (is_array($raw)) {
        $list = $raw;
    }

    $clean = [];
    foreach ($list as $item) {
        $val = trim((string) $item);
        if ($val === '' || strlen($val) > 120) {
            continue;
        }
        $lower = strtolower($val);
        $exists = false;
        foreach ($clean as $existing) {
            if (strtolower($existing) === $lower) {
                $exists = true;
                break;
            }
        }
        if (!$exists) {
            $clean[] = $val;
        }
    }

    return $clean;
}

function formatCategoryRow(array $row): array
{
    $subs = [];
    if (isset($row['subcategories'])) {
        $parsed = is_string($row['subcategories'])
            ? json_decode($row['subcategories'], true)
            : $row['subcategories'];
        if (is_array($parsed)) {
            $subs = array_values(array_filter(array_map('strval', $parsed)));
        }
    }

    return [
        'id' => (string) $row['id'],
        'name' => (string) $row['name'],
        'slug' => (string) $row['slug'],
        'subcategories' => $subs,
        'is_active' => (bool) $row['is_active'],
        'sort_order' => (int) ($row['sort_order'] ?? 100),
        'product_count' => (int) ($row['product_count'] ?? 0),
        'created_at' => (string) $row['created_at'],
        'updated_at' => (string) $row['updated_at'],
    ];
}
