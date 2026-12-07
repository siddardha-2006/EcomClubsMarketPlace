<?php

declare(strict_types=1);

require_once __DIR__ . '/../../services/ProductService.php';

$auth = requireAuth(['super_admin']);
ProductService::handleRequest($auth, null);
