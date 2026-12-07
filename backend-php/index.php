<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

echo json_encode([
    'success' => true,
    'service' => 'Campus Clubs Marketplace API',
    'status' => 'ok',
    'endpoints' => [
        'storefront' => '/api/public/storefront.php',
    ],
], JSON_UNESCAPED_SLASHES);
