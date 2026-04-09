const express = require('express');
const db = require('../database');
const router = express.Router();

// 检查登录状态
function checkAuth(req, res, next) {
    if (!req.session.user) {
        return res.json({ success: false, message: '请先登录', code: 401 });
    }
    next();
}

// 获取购物车列表
router.get('/', checkAuth, (req, res) => {
    const userId = req.session.user.id;

    db.all(
        `SELECT c.*, p.name, p.price, p.image, p.stock, p.status as product_status
         FROM cart c
         JOIN products p ON c.product_id = p.id
         WHERE c.user_id = ?
         ORDER BY c.created_at DESC`,
        [userId],
        (err, items) => {
            if (err) {
                return res.json({ success: false, message: '查询失败' });
            }

            // 计算总价
            let totalAmount = 0;
            let totalCount = 0;
            items.forEach(item => {
                if (item.product_status === 1 && item.stock > 0) {
                    totalAmount += item.price * item.quantity;
                    totalCount += item.quantity;
                }
            });

            res.json({
                success: true,
                items,
                totalAmount: parseFloat(totalAmount.toFixed(2)),
                totalCount
            });
        }
    );
});

// 添加商品到购物车
router.post('/add', checkAuth, (req, res) => {
    const userId = req.session.user.id;
    const { productId, quantity = 1 } = req.body;

    if (!productId) {
        return res.json({ success: false, message: '请选择商品' });
    }

    // 检查商品是否存在且有库存
    db.get('SELECT * FROM products WHERE id = ? AND status = 1', [productId], (err, product) => {
        if (err || !product) {
            return res.json({ success: false, message: '商品不存在或已下架' });
        }

        if (product.stock < quantity) {
            return res.json({ success: false, message: '库存不足' });
        }

        // 检查购物车是否已有该商品
        db.get(
            'SELECT * FROM cart WHERE user_id = ? AND product_id = ?',
            [userId, productId],
            (err, cartItem) => {
                if (cartItem) {
                    // 更新数量
                    const newQuantity = cartItem.quantity + parseInt(quantity);
                    if (newQuantity > product.stock) {
                        return res.json({ success: false, message: '超出库存限制' });
                    }

                    db.run(
                        'UPDATE cart SET quantity = ? WHERE id = ?',
                        [newQuantity, cartItem.id],
                        function(err) {
                            if (err) {
                                return res.json({ success: false, message: '添加失败' });
                            }
                            res.json({ success: true, message: '购物车已更新' });
                        }
                    );
                } else {
                    // 新增购物车项
                    db.run(
                        'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)',
                        [userId, productId, quantity],
                        function(err) {
                            if (err) {
                                return res.json({ success: false, message: '添加失败' });
                            }
                            res.json({ success: true, message: '已添加到购物车' });
                        }
                    );
                }
            }
        );
    });
});

// 更新购物车商品数量
router.put('/update/:id', checkAuth, (req, res) => {
    const userId = req.session.user.id;
    const cartId = req.params.id;
    const { quantity } = req.body;

    if (quantity < 1) {
        return res.json({ success: false, message: '数量不能小于1' });
    }

    // 验证购物车项归属
    db.get(
        'SELECT c.*, p.stock FROM cart c JOIN products p ON c.product_id = p.id WHERE c.id = ? AND c.user_id = ?',
        [cartId, userId],
        (err, item) => {
            if (err || !item) {
                return res.json({ success: false, message: '购物车项不存在' });
            }

            if (quantity > item.stock) {
                return res.json({ success: false, message: '超出库存限制' });
            }

            db.run(
                'UPDATE cart SET quantity = ? WHERE id = ?',
                [quantity, cartId],
                function(err) {
                    if (err) {
                        return res.json({ success: false, message: '更新失败' });
                    }
                    res.json({ success: true, message: '更新成功' });
                }
            );
        }
    );
});

// 删除购物车商品
router.delete('/remove/:id', checkAuth, (req, res) => {
    const userId = req.session.user.id;
    const cartId = req.params.id;

    db.run(
        'DELETE FROM cart WHERE id = ? AND user_id = ?',
        [cartId, userId],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '删除失败' });
            }
            res.json({ success: true, message: '删除成功' });
        }
    );
});

// 清空购物车
router.delete('/clear', checkAuth, (req, res) => {
    const userId = req.session.user.id;

    db.run(
        'DELETE FROM cart WHERE user_id = ?',
        [userId],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '清空失败' });
            }
            res.json({ success: true, message: '购物车已清空' });
        }
    );
});

// 获取购物车数量
router.get('/count', checkAuth, (req, res) => {
    const userId = req.session.user.id;

    db.get(
        'SELECT SUM(quantity) as count FROM cart WHERE user_id = ?',
        [userId],
        (err, row) => {
            if (err) {
                return res.json({ success: false, message: '查询失败' });
            }
            res.json({ success: true, count: row.count || 0 });
        }
    );
});

module.exports = router;
