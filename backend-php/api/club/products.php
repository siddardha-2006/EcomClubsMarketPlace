<?php

declare(strict_types=1);

require_once __DIR__ . '/../../services/ProductService.php';

$auth = requireAuth(['club_admin']);
ProductService::handleRequest($auth, $auth['club_id']);
