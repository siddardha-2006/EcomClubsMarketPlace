<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';

/**
 * Validates and normalizes an external HTTPS/HTTP or Google Drive image URL
 * into a browser-embeddable thumbnail URL.
 */
function normalizeExternalImageUrl(string $rawUrl): string
{
    $trimmed = trim($rawUrl);
    if (!filter_var($trimmed, FILTER_VALIDATE_URL)) {
        jsonError("Invalid image URL: {$trimmed}", 422);
    }

    $parts = parse_url($trimmed);
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    $host = strtolower((string) ($parts['host'] ?? ''));
    $path = (string) ($parts['path'] ?? '');
    $query = (string) ($parts['query'] ?? '');

    if (!in_array($scheme, ['https', 'http'], true)) {
        jsonError('Image links must use http:// or https://.', 422);
    }

    if (str_contains($host, 'drive.google.com')) {
        if (str_contains($path, '/folders/')) {
            jsonError('Google Drive folder links are not supported. Paste an individual file share link instead.', 422);
        }

        $fileId = extractGoogleDriveFileIdFromParts($path, $query);
        if ($fileId === null) {
            jsonError("Could not extract Google Drive file ID from: {$trimmed}", 422);
        }

        return "https://drive.google.com/thumbnail?id={$fileId}&sz=w1200";
    }

    if ($host === 'lh3.googleusercontent.com' && preg_match('#^/d/([a-zA-Z0-9_-]{10,})#', $path, $matches)) {
        return "https://drive.google.com/thumbnail?id={$matches[1]}&sz=w1200";
    }

    return $trimmed;
}

/**
 * Normalizes a JSON/comma/newline/array list of external or Google Drive image URLs.
 *
 * @return string[]
 */
function normalizeImageUrlList(
    mixed $rawInput,
    bool $required = false,
    int $max = 10,
    string $emptyMessage = 'At least one Google Drive or HTTPS image link is required.'
): array {
    $rawList = [];

    if (is_string($rawInput)) {
        $decoded = json_decode($rawInput, true);
        $rawList = is_array($decoded) ? $decoded : (preg_split('/[\r\n,]+/', $rawInput) ?: []);
    } elseif (is_array($rawInput)) {
        $rawList = $rawInput;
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
        jsonError($emptyMessage, 422);
    }

    if (count($normalized) > $max) {
        jsonError("You can attach at most {$max} images.", 422);
    }

    return $normalized;
}

function extractGoogleDriveFileIdFromParts(string $path, string $query): ?string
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
