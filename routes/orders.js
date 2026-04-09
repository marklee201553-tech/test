const express = require('express');
const db = require('../database');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();

// 检查登录状态
function checkAuth(req, res, next) {
    if (!req.session.user) {
        return res.json({ success: false, message: '请先登录', code: 401 });
    }
    next();
}

// 创建订单
router.post('/create', checkAuth, (req, res) => {
    const userId = req.session.user.id;
    const { address, phone, receiver, remark, cartIds } = req.body;

    if (!address || !phone || !receiver) {
        return res.json({ success: false, message: '请填写收货信息' });
    }

    // 获取购物车选中的商品
    let cartQuery;
    let queryParams;

    if (cartIds && cartIds.length > 0) {
        cartQuery = `SELECT c.*, p.name, p.price, p.image, p.stock, p.status 
                     FROM cart c 
                     JOIN products p ON c.product_id = p.id 
                     WHERE c.user_id = ? AND c.id IN (${cartIds.join(',')})`;
        queryParams = [userId];
    } else {
        cartQuery = `SELECT c.*, p.name, p.price, p.image, p.stock, p.status 
                     FROM cart c 
                     JOIN products p ON c.product_id = p.id 
                     WHERE c.user_id = ?`;
        queryParams = [userId];
    }

    db.all(cartQuery, queryParams, (err, cartItems) => {
        if (err || cartItems.length === 0) {
            return res.json({ success: false, message: '购物车为空' });
        }

        // 验证库存
        for (let item of cartItems) {
            if (item.status !== 1) {
                return res.json({ success: false, message: `商品"${item.name}"已下架` });
            }
            if (item.stock < item.quantity) {
                return res.json({ success: false, message: `商品"${item.name}"库存不足` });
            }
        }

        // 计算总价
        const totalAmount = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const orderNo = 'ORD' + Date.now() + Math.random().toString(36).substr(2, 6).toUpperCase();

        // 开始事务
        db.serialize(() => {
            db.run('BEGIN TRANSACTION');

            // 创建订单
            db.run(
                `INSERT INTO orders (order_no, user_id, total_amount, address, phone, receiver, remark) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [orderNo, userId, totalAmount, address, phone, receiver, remark || ''],
                function(err) {
                    if (err) {
                        db.run('ROLLBACK');
                        return res.json({ success: false, message: '创建订单失败' });
                    }

                    const orderId = this.lastID;
                    const stmt = db.prepare(
                        'INSERT INTO order_items (order_id, product_id, product_name, product_image, price, quantity) VALUES (?, ?, ?, ?, ?, ?)'
                    );

                    let hasError = false;
                    cartItems.forEach(item => {
                        stmt.run(orderId, item.product_id, item.name, item.image, item.price, item.quantity, (err) => {
                            if (err) hasError = true;
                        });
                    });
                    stmt.finalize();

                    if (hasError) {
                        db.run('ROLLBACK');
                        return res.json({ success: false, message: '创建订单失败' });
                    }

                    // 更新库存和销量
                    cartItems.forEach(item => {
                        db.run(
                            'UPDATE products SET stock = stock - ?, sales = sales + ? WHERE id = ?',
                            [item.quantity, item.quantity, item.product_id]
                        );
                    });

                    // 清空购物车
                    if (cartIds && cartIds.length > 0) {
                        db.run(`DELETE FROM cart WHERE user_id = ? AND id IN (${cartIds.join(',')})`, [userId]);
                    } else {
                        db.run('DELETE FROM cart WHERE user_id = ?', [userId]);
                    }

                    db.run('COMMIT');
                    res.json({ success: true, message: '订单创建成功', orderNo, orderId });
                }
            );
        });
    });
});

// 获取订单列表
router.get('/', checkAuth, (req, res) => {
    const userId = req.session.user.id;
    const { status, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE o.user_id = ?';
    let params = [userId];

    if (status) {
        whereClause += ' AND o.status = ?';
        params.push(status);
    }

    db.get(`SELECT COUNT(*) as total FROM orders o ${whereClause}`, params, (err, countRow) => {
        if (err) {
            return res.json({ success: false, message: '查询失败' });
        }

        const queryParams = [...params, parseInt(limit), parseInt(offset)];
        db.all(
            `SELECT o.*, 
                    (SELECT GROUP_CONCAT(product_name, ', ') FROM order_items WHERE order_id = o.id LIMIT 3) as product_names,
                    (SELECT product_image FROM order_items WHERE order_id = o.id LIMIT 1) as first_image
             FROM orders o 
             ${whereClause}
             ORDER BY o.created_at DESC
             LIMIT ? OFFSET ?`,
            queryParams,
            (err, orders) => {
                if (err) {
                    return res.json({ success: false, message: '查询失败' });
                }
                res.json({
                    success: true,
                    orders,
                    total: countRow.total,
                    page: parseInt(page),
                    totalPages: Math.ceil(countRow.total / limit)
                });
            }
        );
    });
});

// 获取订单详情
router.get('/:id', checkAuth, (req, res) => {
    const userId = req.session.user.id;
    const orderId = req.params.id;

    db.get(
        'SELECT * FROM orders WHERE id = ? AND user_id = ?',
        [orderId, userId],
        (err, order) => {
            if (err || !order) {
                return res.json({ success: false, message: '订单不存在' });
            }

            db.all(
                'SELECT * FROM order_items WHERE order_id = ?',
                [orderId],
                (err, items) => {
                    if (err) {
                        return res.json({ success: false, message: '查询失败' });
                    }
                    res.json({ success: true, order: { ...order, items } });
                }
            );
        }
    );
});

// 取消订单
router.post('/cancel/:id', checkAuth, (req, res) => {
    const userId = req.session.user.id;
    const orderId = req.params.id;

    db.get(
        'SELECT * FROM orders WHERE id = ? AND user_id = ?',
        [orderId, userId],
        (err, order) => {
            if (err || !order) {
                return res.json({ success: false, message: '订单不存在' });
            }

            if (order.status !== 'pending') {
                return res.json({ success: false, message: '只能取消待付款订单' });
            }

            db.run(
                'UPDATE orders SET status = ? WHERE id = ?',
                ['cancelled', orderId],
                function(err) {
                    if (err) {
                        return res.json({ success: false, message: '取消失败' });
                    }

                    // 恢复库存
                    db.all('SELECT * FROM order_items WHERE order_id = ?', [orderId], (err, items) => {
                        items.forEach(item => {
                            db.run(
                                'UPDATE products SET stock = stock + ?, sales = sales - ? WHERE id = ?',
                                [item.quantity, item.quantity, item.product_id]
                            );
                        });
                    });

                    res.json({ success: true, message: '订单已取消' });
                }
            );
        }
    );
});

module.exports = router;
