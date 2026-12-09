<?php

declare(strict_types=1);

require_once __DIR__ . '/../../services/OrderService.php';
require_once __DIR__ . '/../../services/ImageUrlHelper.php';

$auth = requireAuth(['customer']);
$pdo = getDbConnection();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

match ($method) {
    'GET' => listCustomerOrders($pdo, (string) $auth['user_id']),
    'POST' => placeCustomerOrders($pdo, $auth),
    'PATCH' => updateCustomerDeliveryDetails($pdo, $auth),
    default => jsonError("Method {$method} is not allowed.", 405),
};

function listCustomerOrders(PDO $pdo, string $userId): never
{
    $orders = OrderService::fetchOrders($pdo, 'WHERE o.user_id = :user_id', [':user_id' => $userId], true);
    jsonResponse(true, ['orders' => $orders]);
}

function placeCustomerOrders(PDO $pdo, array $auth): never
{
    $userId = (string) $auth['user_id'];
    $input = readJsonBody();
    $itemsInput = $input['items'] ?? null;

    if (!is_array($itemsInput) || count($itemsInput) === 0) {
        jsonError('Your bag is empty. Add at least one product to place an order.', 422);
    }

    $deliveryType = trim((string) ($input['delivery_type'] ?? 'in_campus'));
    if (!in_array($deliveryType, OrderService::ALLOWED_DELIVERY_TYPES, true)) {
        jsonError('Delivery type must be either in_campus or outside_campus.', 422);
    }

    if ($deliveryType === 'outside_campus') {
        jsonError('Out of campus deliveries are currently not available.', 422);
    }

    $shippingAddress = trim((string) ($input['shipping_address'] ?? ''));
    $rawPhone = trim((string) ($input['contact_phone'] ?? ($auth['phone'] ?? '')));
    $contactPhone = normalizeMobileNumber($rawPhone);
    $campusPickupNote = trim((string) ($input['campus_pickup_note'] ?? ''));

    if ($contactPhone === null) {
        jsonError('A valid 10-digit mobile number is mandatory for calling during delivery.', 422);
    }

    // Preserve line items (allowing multiple customized variants of the same product)
    // while aggregating total requested quantity per product_id for stock locking.
    $requestedQuantities = [];
    $lineItems = [];
    foreach ($itemsInput as $entry) {
        if (!is_array($entry)) {
            continue;
        }
        $pid = trim((string) ($entry['product_id'] ?? ''));
        $qty = (int) ($entry['quantity'] ?? 0);
        if (!isValidUuid($pid) || $qty <= 0) {
            jsonError('Each order item must have a valid product_id and positive quantity.', 422);
        }

        $artistIdRaw = trim((string) ($entry['artist_id'] ?? ''));
        if ($artistIdRaw !== '' && !isValidUuid($artistIdRaw)) {
            jsonError('Invalid artist selection for order item.', 422);
        }

        $customizationNote = trim((string) ($entry['customization_note'] ?? ''));
        if (strlen($customizationNote) > 1000) {
            jsonError('Customization description cannot exceed 1000 characters.', 422);
        }

        $refImageRaw = trim((string) ($entry['reference_image_url'] ?? ''));
        $referenceImageUrl = $refImageRaw !== '' ? normalizeExternalImageUrl($refImageRaw) : null;

        $requestedQuantities[$pid] = ($requestedQuantities[$pid] ?? 0) + $qty;
        $lineItems[] = [
            'product_id' => $pid,
            'quantity' => $qty,
            'artist_id' => $artistIdRaw !== '' ? $artistIdRaw : null,
            'customization_note' => $customizationNote,
            'reference_image_url' => $referenceImageUrl,
        ];
    }

    if (count($lineItems) === 0) {
        jsonError('No valid items found in order request.', 422);
    }

    $createdOrderIds = [];

    try {
        $pdo->beginTransaction();

        // Lock requested product rows in deterministic order to verify stock & group by club
        $productIds = array_keys($requestedQuantities);
        sort($productIds);

        $placeholders = implode(',', array_fill(0, count($productIds), '?'));
        $prodStmt = $pdo->prepare(
            "SELECT p.id, p.club_id, p.title, p.price, p.stock_quantity, p.status, p.thumbnail_url,
                    p.is_customizable, p.allow_reference_image, c.is_active AS club_active
             FROM products p
             INNER JOIN clubs c ON c.id = p.club_id
             WHERE p.id IN ({$placeholders})
             FOR UPDATE OF p"
        );
        $prodStmt->execute($productIds);
        $fetchedRows = $prodStmt->fetchAll();

        $productsById = [];
        foreach ($fetchedRows as $row) {
            $productsById[(string) $row['id']] = $row;
        }

        // Fetch active assigned artists per customizable product
        $artistsByProduct = [];
        $artistStmt = $pdo->prepare(
            "SELECT pa.product_id::text AS product_id, a.id::text AS artist_id, a.name
             FROM product_artists pa
             INNER JOIN artists a ON a.id = pa.artist_id
             WHERE pa.product_id IN ({$placeholders})
               AND a.is_active = TRUE"
        );
        $artistStmt->execute($productIds);
        foreach ($artistStmt->fetchAll() as $arow) {
            $artistsByProduct[(string) $arow['product_id']][(string) $arow['artist_id']] = (string) $arow['name'];
        }

        foreach ($requestedQuantities as $pid => $totalQty) {
            if (!isset($productsById[$pid])) {
                throw new InvalidArgumentException('One or more products are no longer available.');
            }
            $prod = $productsById[$pid];
            if (!$prod['club_active'] || $prod['status'] !== 'published') {
                throw new InvalidArgumentException("\"{$prod['title']}\" is no longer available for purchase.");
            }
            if ((int) $prod['stock_quantity'] < $totalQty) {
                throw new InvalidArgumentException(
                    "Insufficient stock for \"{$prod['title']}\" ({$prod['stock_quantity']} available)."
                );
            }
        }

        $groupedByClub = [];
        foreach ($lineItems as $entry) {
            $pid = $entry['product_id'];
            $prod = $productsById[$pid];
            $isCustomizable = (bool) ($prod['is_customizable'] ?? false);
            $allowRefImage = (bool) ($prod['allow_reference_image'] ?? false);

            $chosenArtistId = null;
            $chosenArtistName = '';
            $customizationNote = '';
            $referenceImageUrl = null;

            if ($isCustomizable) {
                $availableArtists = $artistsByProduct[$pid] ?? [];
                if (count($availableArtists) > 0) {
                    if ($entry['artist_id'] === null || !isset($availableArtists[$entry['artist_id']])) {
                        throw new InvalidArgumentException(
                            "Please choose an artist for \"{$prod['title']}\"."
                        );
                    }
                    $chosenArtistId = $entry['artist_id'];
                    $chosenArtistName = $availableArtists[$chosenArtistId];
                }

                $customizationNote = $entry['customization_note'];
                if ($customizationNote === '') {
                    throw new InvalidArgumentException(
                        "Please describe the customization you want for \"{$prod['title']}\"."
                    );
                }

                if ($entry['reference_image_url'] !== null) {
                    if (!$allowRefImage) {
                        throw new InvalidArgumentException(
                            "Reference image links are not enabled for \"{$prod['title']}\"."
                        );
                    }
                    $referenceImageUrl = $entry['reference_image_url'];
                }
            }

            $cid = (string) $prod['club_id'];
            $groupedByClub[$cid][] = [
                'product' => $prod,
                'quantity' => $entry['quantity'],
                'artist_id' => $chosenArtistId,
                'artist_name' => $chosenArtistName,
                'customization_note' => $customizationNote,
                'reference_image_url' => $referenceImageUrl,
            ];
        }

        $insertOrder = $pdo->prepare(
            'INSERT INTO orders (
                order_number, user_id, club_id, delivery_type, status, total_amount,
                shipping_address, contact_phone, campus_pickup_note, delivery_code
             ) VALUES (
                :order_number, :user_id, :club_id, :delivery_type, \'placed\', :total_amount,
                :shipping_address, :contact_phone, :campus_pickup_note, :delivery_code
             ) RETURNING id'
        );

        $insertItem = $pdo->prepare(
            'INSERT INTO order_items (
                order_id, product_id, product_title, thumbnail_url, unit_price, quantity,
                artist_id, artist_name, customization_note, reference_image_url
             ) VALUES (
                :order_id, :product_id, :product_title, :thumbnail_url, :unit_price, :quantity,
                :artist_id, :artist_name, :customization_note, :reference_image_url
             )'
        );

        $decrementStock = $pdo->prepare(
            'UPDATE products SET stock_quantity = stock_quantity - :qty WHERE id = :id'
        );

        foreach ($groupedByClub as $clubId => $clubItems) {
            $totalAmount = 0.0;
            foreach ($clubItems as $ci) {
                $totalAmount += ((float) $ci['product']['price']) * $ci['quantity'];
            }

            $insertOrder->execute([
                ':order_number' => OrderService::generateOrderNumber(),
                ':user_id' => $userId,
                ':club_id' => $clubId,
                ':delivery_type' => $deliveryType,
                ':total_amount' => number_format($totalAmount, 2, '.', ''),
                ':shipping_address' => $deliveryType === 'outside_campus' ? $shippingAddress : '',
                ':contact_phone' => $contactPhone,
                ':campus_pickup_note' => $deliveryType === 'in_campus' ? $campusPickupNote : '',
                ':delivery_code' => OrderService::generateDeliveryCode(),
            ]);
            $orderId = (string) $insertOrder->fetchColumn();
            $createdOrderIds[] = $orderId;

            foreach ($clubItems as $ci) {
                $prod = $ci['product'];
                $insertItem->execute([
                    ':order_id' => $orderId,
                    ':product_id' => $prod['id'],
                    ':product_title' => $prod['title'],
                    ':thumbnail_url' => $prod['thumbnail_url'],
                    ':unit_price' => number_format((float) $prod['price'], 2, '.', ''),
                    ':quantity' => $ci['quantity'],
                    ':artist_id' => $ci['artist_id'],
                    ':artist_name' => $ci['artist_name'],
                    ':customization_note' => $ci['customization_note'],
                    ':reference_image_url' => $ci['reference_image_url'],
                ]);
            }
        }

        foreach ($requestedQuantities as $pid => $totalQty) {
            $decrementStock->execute([
                ':qty' => $totalQty,
                ':id' => $pid,
            ]);
        }

        $pdo->commit();
    } catch (InvalidArgumentException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        jsonError($e->getMessage(), 422);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('Order placement failed: ' . $e->getMessage());
        jsonError('Failed to place order. Please try again.', 500);
    }

    $placeholders = implode(',', array_fill(0, count($createdOrderIds), '?'));
    $createdOrders = OrderService::fetchOrders(
        $pdo,
        "WHERE o.user_id = ? AND o.id IN ({$placeholders})",
        array_merge([$userId], $createdOrderIds),
        true
    );

    jsonResponse(true, ['orders' => $createdOrders], 'Order placed successfully.', 201);
}

function updateCustomerDeliveryDetails(PDO $pdo, array $auth): never
{
    $userId = (string) $auth['user_id'];
    $input = readJsonBody();
    $orderId = trim((string) ($input['id'] ?? ''));

    if (!isValidUuid($orderId)) {
        jsonError('A valid order id is required.', 422);
    }

    $existingStmt = $pdo->prepare(
        'SELECT id, status, delivery_type, shipping_address, contact_phone, campus_pickup_note
         FROM orders
         WHERE id = :id AND user_id = :user_id
         LIMIT 1'
    );
    $existingStmt->execute([':id' => $orderId, ':user_id' => $userId]);
    $existing = $existingStmt->fetch();

    if (!$existing) {
        jsonError('Order not found.', 404);
    }

    if ($existing['status'] !== 'placed') {
        jsonError('Delivery preferences can only be changed while the order is in Placed status.', 422);
    }

    $deliveryType = trim((string) ($input['delivery_type'] ?? $existing['delivery_type']));
    if (!in_array($deliveryType, OrderService::ALLOWED_DELIVERY_TYPES, true)) {
        jsonError('Invalid delivery_type.', 422);
    }

    if ($deliveryType === 'outside_campus') {
        jsonError('Out of campus deliveries are currently not available.', 422);
    }

    $shippingAddress = array_key_exists('shipping_address', $input)
        ? trim((string) $input['shipping_address'])
        : (string) $existing['shipping_address'];
    $rawPhone = array_key_exists('contact_phone', $input)
        ? trim((string) $input['contact_phone'])
        : (string) ($existing['contact_phone'] ?: ($auth['phone'] ?? ''));
    $contactPhone = normalizeMobileNumber($rawPhone);
    $campusPickupNote = array_key_exists('campus_pickup_note', $input)
        ? trim((string) $input['campus_pickup_note'])
        : (string) $existing['campus_pickup_note'];

    if ($contactPhone === null) {
        jsonError('A valid 10-digit mobile number is mandatory for calling during delivery.', 422);
    }

    $updateStmt = $pdo->prepare(
        'UPDATE orders
         SET delivery_type = :delivery_type,
             shipping_address = :shipping_address,
             contact_phone = :contact_phone,
             campus_pickup_note = :campus_pickup_note
         WHERE id = :id AND user_id = :user_id'
    );
    $updateStmt->execute([
        ':delivery_type' => $deliveryType,
        ':shipping_address' => $deliveryType === 'outside_campus' ? $shippingAddress : '',
        ':contact_phone' => $contactPhone,
        ':campus_pickup_note' => $deliveryType === 'in_campus' ? $campusPickupNote : '',
        ':id' => $orderId,
        ':user_id' => $userId,
    ]);

    $updated = OrderService::fetchOrders(
        $pdo,
        'WHERE o.id = :id AND o.user_id = :user_id',
        [':id' => $orderId, ':user_id' => $userId],
        true
    );

    jsonResponse(true, ['order' => $updated[0] ?? null], 'Delivery details updated.');
}
