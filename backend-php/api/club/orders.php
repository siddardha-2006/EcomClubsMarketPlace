<?php

declare(strict_types=1);

require_once __DIR__ . '/../../services/OrderService.php';

$auth = requireAuth(['club_admin']);
$pdo = getDbConnection();
$clubId = (string) $auth['club_id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

match ($method) {
    'GET' => listClubOrders($pdo, $clubId),
    'PATCH' => updateClubOrder($pdo, $clubId),
    default => jsonError("Method {$method} is not allowed.", 405),
};

function listClubOrders(PDO $pdo, string $clubId): never
{
    $conditions = ['o.club_id = :club_id'];
    $params = [':club_id' => $clubId];

    if (!empty($_GET['status'])) {
        $status = trim((string) $_GET['status']);
        if (!in_array($status, OrderService::ALLOWED_STATUSES, true)) {
            jsonError('Invalid status filter.', 400);
        }
        $conditions[] = 'o.status = :status';
        $params[':status'] = $status;
    }

    if (!empty($_GET['delivery_type'])) {
        $deliveryType = trim((string) $_GET['delivery_type']);
        if (!in_array($deliveryType, OrderService::ALLOWED_DELIVERY_TYPES, true)) {
            jsonError('Invalid delivery_type filter.', 400);
        }
        $conditions[] = 'o.delivery_type = :delivery_type';
        $params[':delivery_type'] = $deliveryType;
    }

    if (!empty($_GET['search'])) {
        $search = '%' . trim((string) $_GET['search']) . '%';
        $conditions[] = '(o.order_number ILIKE :search OR u.full_name ILIKE :search OR u.email ILIKE :search)';
        $params[':search'] = $search;
    }

    $whereClause = 'WHERE ' . implode(' AND ', $conditions);
    $orders = OrderService::fetchOrders($pdo, $whereClause, $params);

    jsonResponse(true, ['orders' => $orders]);
}

function updateClubOrder(PDO $pdo, string $clubId): never
{
    $input = readJsonBody();
    $orderId = trim((string) ($input['id'] ?? ''));

    if (!isValidUuid($orderId)) {
        jsonError('A valid order id is required.', 422);
    }

    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare(
            'SELECT id, delivery_type, status, campus_pickup_note, delivery_tracking_url, courier_name, club_notes, delivery_code
             FROM orders
             WHERE id = :id AND club_id = :club_id
             FOR UPDATE'
        );
        $stmt->execute([':id' => $orderId, ':club_id' => $clubId]);
        $existing = $stmt->fetch();

        if (!$existing) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            jsonError('Order not found or does not belong to your club.', 404);
        }

        $nextStatus = array_key_exists('status', $input)
            ? trim((string) $input['status'])
            : (string) $existing['status'];

        if (!in_array($nextStatus, OrderService::ALLOWED_STATUSES, true)) {
            throw new InvalidArgumentException('Invalid order status.');
        }

        $deliveryTrackingUrl = array_key_exists('delivery_tracking_url', $input)
            ? OrderService::validateDeliveryTrackingUrl($input['delivery_tracking_url'])
            : ($existing['delivery_tracking_url'] !== null ? (string) $existing['delivery_tracking_url'] : null);

        $courierName = array_key_exists('courier_name', $input)
            ? trim((string) $input['courier_name'])
            : (string) $existing['courier_name'];

        $campusPickupNote = array_key_exists('campus_pickup_note', $input)
            ? trim((string) $input['campus_pickup_note'])
            : (string) $existing['campus_pickup_note'];

        $clubNotes = array_key_exists('club_notes', $input)
            ? trim((string) $input['club_notes'])
            : (string) $existing['club_notes'];

        if ($existing['delivery_type'] === 'outside_campus' && $nextStatus === 'shipped' && $deliveryTrackingUrl === null) {
            throw new InvalidArgumentException(
                'Please attach a delivery tracking link before marking an outside-campus order as Shipped.'
            );
        }

        if ($existing['status'] !== 'completed' && $nextStatus === 'completed') {
            $providedCode = trim((string) ($input['delivery_code'] ?? ''));
            if ($providedCode === '') {
                throw new InvalidArgumentException(
                    'Please enter the 6-digit delivery code from the customer to complete delivery.'
                );
            }
            if (!preg_match('/^\d{6}$/', $providedCode) || empty($existing['delivery_code']) || !hash_equals((string) $existing['delivery_code'], $providedCode)) {
                throw new InvalidArgumentException(
                    'Invalid 6-digit delivery code. Ask the customer for the code shown in My Orders.'
                );
            }
        }

        $updateStmt = $pdo->prepare(
            'UPDATE orders
             SET status = :status,
                 delivery_tracking_url = :delivery_tracking_url,
                 courier_name = :courier_name,
                 campus_pickup_note = :campus_pickup_note,
                 club_notes = :club_notes
             WHERE id = :id AND club_id = :club_id'
        );
        $updateStmt->execute([
            ':status' => $nextStatus,
            ':delivery_tracking_url' => $deliveryTrackingUrl,
            ':courier_name' => $courierName,
            ':campus_pickup_note' => $campusPickupNote,
            ':club_notes' => $clubNotes,
            ':id' => $orderId,
            ':club_id' => $clubId,
        ]);

        // Restore product stock if newly cancelled
        if ($existing['status'] !== 'cancelled' && $nextStatus === 'cancelled') {
            $itemsStmt = $pdo->prepare(
                'SELECT product_id, quantity FROM order_items WHERE order_id = :order_id AND product_id IS NOT NULL'
            );
            $itemsStmt->execute([':order_id' => $orderId]);
            $restoreStmt = $pdo->prepare(
                'UPDATE products SET stock_quantity = stock_quantity + :qty WHERE id = :id'
            );
            foreach ($itemsStmt->fetchAll() as $item) {
                $restoreStmt->execute([
                    ':qty' => (int) $item['quantity'],
                    ':id' => $item['product_id'],
                ]);
            }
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
        error_log('Club order update failed: ' . $e->getMessage());
        jsonError('Failed to update order.', 500);
    }

    $updated = OrderService::fetchOrders(
        $pdo,
        'WHERE o.id = :id AND o.club_id = :club_id',
        [':id' => $orderId, ':club_id' => $clubId]
    );

    jsonResponse(true, ['order' => $updated[0] ?? null], 'Order updated successfully.');
}
