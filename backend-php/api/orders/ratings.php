<?php

declare(strict_types=1);

require_once __DIR__ . '/../../services/OrderService.php';

$auth = requireAuth(['customer']);
$pdo = getDbConnection();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'POST');

if ($method !== 'POST') {
    jsonError("Method {$method} is not allowed.", 405);
}

$userId = (string) $auth['user_id'];
$input = readJsonBody();

$orderItemId = trim((string) ($input['order_item_id'] ?? ''));
if (!isValidUuid($orderItemId)) {
    jsonError('A valid order_item_id is required.', 422);
}

$productRatingRaw = $input['product_rating'] ?? null;
if (!is_numeric($productRatingRaw) || (int) $productRatingRaw < 1 || (int) $productRatingRaw > 5 || (float) $productRatingRaw != (int) $productRatingRaw) {
    jsonError('Product rating must be a whole number from 1 to 5.', 422);
}
$productRating = (int) $productRatingRaw;

$reviewComment = trim((string) ($input['review_comment'] ?? ''));
if (strlen($reviewComment) > 500) {
    jsonError('Review comment cannot exceed 500 characters.', 422);
}

$stmt = $pdo->prepare(
    'SELECT oi.id AS order_item_id,
            oi.order_id,
            oi.product_id,
            oi.artist_id,
            o.status AS order_status
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     WHERE oi.id = :order_item_id AND o.user_id = :user_id
     LIMIT 1'
);
$stmt->execute([
    ':order_item_id' => $orderItemId,
    ':user_id' => $userId,
]);
$itemRow = $stmt->fetch();

if (!$itemRow) {
    jsonError('Order item not found.', 404);
}

if ((string) $itemRow['order_status'] !== 'completed') {
    jsonError('You can submit ratings only after the order is delivered.', 422);
}

$artistId = $itemRow['artist_id'] !== null ? (string) $itemRow['artist_id'] : null;
$artistRating = null;

if ($artistId !== null) {
    $artistRatingRaw = $input['artist_rating'] ?? null;
    if (!is_numeric($artistRatingRaw) || (int) $artistRatingRaw < 1 || (int) $artistRatingRaw > 5 || (float) $artistRatingRaw != (int) $artistRatingRaw) {
        jsonError('Please rate the artist for this customizable product (1 to 5 stars).', 422);
    }
    $artistRating = (int) $artistRatingRaw;
}

$upsert = $pdo->prepare(
    'INSERT INTO item_ratings (
        order_id, order_item_id, user_id, product_id, artist_id,
        product_rating, artist_rating, review_comment
     ) VALUES (
        :order_id, :order_item_id, :user_id, :product_id, :artist_id,
        :product_rating, :artist_rating, :review_comment
     )
     ON CONFLICT (order_item_id) DO UPDATE
     SET product_rating = EXCLUDED.product_rating,
         artist_rating = EXCLUDED.artist_rating,
         review_comment = EXCLUDED.review_comment,
         updated_at = NOW()'
);
$upsert->execute([
    ':order_id' => $itemRow['order_id'],
    ':order_item_id' => $orderItemId,
    ':user_id' => $userId,
    ':product_id' => $itemRow['product_id'],
    ':artist_id' => $artistId,
    ':product_rating' => $productRating,
    ':artist_rating' => $artistRating,
    ':review_comment' => $reviewComment,
]);

$orders = OrderService::fetchOrders(
    $pdo,
    'WHERE o.id = :id AND o.user_id = :user_id',
    [':id' => $itemRow['order_id'], ':user_id' => $userId],
    true
);

jsonResponse(true, ['order' => $orders[0] ?? null], 'Thank you! Your rating has been saved.');
