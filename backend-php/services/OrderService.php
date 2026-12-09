<?php

declare(strict_types=1);

require_once __DIR__ . '/../middleware/auth_guard.php';

/**
 * Shared order formatting and validation helpers used by customer & club order endpoints.
 */
class OrderService
{
    public const ALLOWED_DELIVERY_TYPES = ['in_campus', 'outside_campus'];
    public const ALLOWED_STATUSES = [
        'placed',
        'confirmed',
        'preparing',
        'ready_for_pickup',
        'shipped',
        'completed',
        'cancelled',
    ];

    /**
     * Fetches orders with nested items in a single PostgreSQL query.
     */
    public static function fetchOrders(
        PDO $pdo,
        string $whereClause,
        array $params,
        bool $includeDeliveryCode = false
    ): array {
        $deliveryCodeSelect = $includeDeliveryCode ? 'o.delivery_code,' : '';
        $sql = "
        SELECT COALESCE(json_agg(row_to_json(order_rows)), '[]'::json)::text AS payload
        FROM (
            SELECT o.id::text AS id,
                   o.order_number,
                   o.user_id::text AS user_id,
                   u.full_name AS customer_name,
                   u.email AS customer_email,
                   u.avatar_url AS customer_avatar_url,
                   o.club_id::text AS club_id,
                   c.name AS club_name,
                   c.slug AS club_slug,
                   c.logo_url AS club_logo_url,
                   o.delivery_type,
                   o.status,
                   o.total_amount::float8 AS total_amount,
                   o.shipping_address,
                   o.contact_phone,
                   o.campus_pickup_note,
                   o.delivery_tracking_url,
                   o.courier_name,
                   o.club_notes,
                   {$deliveryCodeSelect}
                   o.created_at,
                   o.updated_at,
                   COALESCE((
                       SELECT json_agg(row_to_json(item_rows))
                       FROM (
                           SELECT oi.id::text AS id,
                                  oi.product_id::text AS product_id,
                                  oi.product_title,
                                  oi.thumbnail_url,
                                  oi.unit_price::float8 AS unit_price,
                                  oi.quantity::int AS quantity,
                                  oi.artist_id::text AS artist_id,
                                  oi.artist_name,
                                  oi.customization_note,
                                  oi.reference_image_url,
                                  ir.product_rating::int AS product_rating,
                                  ir.artist_rating::int AS artist_rating,
                                  COALESCE(ir.review_comment, '') AS review_comment,
                                  ir.updated_at AS rated_at
                           FROM order_items oi
                           LEFT JOIN item_ratings ir ON ir.order_item_id = oi.id
                           WHERE oi.order_id = o.id
                           ORDER BY oi.id ASC
                       ) AS item_rows
                   ), '[]'::json) AS items
            FROM orders o
            INNER JOIN users u ON u.id = o.user_id
            INNER JOIN clubs c ON c.id = o.club_id
            {$whereClause}
            ORDER BY o.created_at DESC
        ) AS order_rows";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $json = (string) ($stmt->fetchColumn() ?: '[]');
        $decoded = json_decode($json, true);

        return is_array($decoded) ? $decoded : [];
    }

    public static function validateDeliveryTrackingUrl(?string $rawUrl): ?string
    {
        $trimmed = trim((string) ($rawUrl ?? ''));
        if ($trimmed === '') {
            return null;
        }
        if (!filter_var($trimmed, FILTER_VALIDATE_URL)) {
            jsonError('Delivery tracking link must be a valid URL (starting with https:// or http://).', 422);
        }
        $scheme = strtolower((string) parse_url($trimmed, PHP_URL_SCHEME));
        if (!in_array($scheme, ['https', 'http'], true)) {
            jsonError('Delivery tracking link must use https:// or http://.', 422);
        }
        return $trimmed;
    }

    public static function generateOrderNumber(): string
    {
        return 'CC-' . strtoupper(bin2hex(random_bytes(3)));
    }

    public static function generateDeliveryCode(): string
    {
        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }
}
