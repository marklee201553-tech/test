const express = require('express');
const db = require('../database');
const router = express.Router();

// 获取商品列表
router.get('/', (req, res) => {
    const { category, keyword, page = 1, limit = 12, sort = 'newest' } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE status = 1';
    let params = [];

    if (category) {
        whereClause += ' AND category_id = ?';
        params.push(category);
    }

    if (keyword) {
        whereClause += ' AND (name LIKE ? OR description LIKE ?)';
        params.push(`%${keyword}%`, `%${keyword}%`);
    }

    // 排序
    let orderClause = 'ORDER BY created_at DESC';
    if (sort === 'price_asc') orderClause = 'ORDER BY price ASC';
    if (sort === 'price_desc') orderClause = 'ORDER BY price DESC';
    if (sort === 'sales') orderClause = 'ORDER BY sales DESC';

    // 获取总数
    db.get(`SELECT COUNT(*) as total FROM products ${whereClause}`, params, (err, countRow) => {
        if (err) {
            return res.json({ success: false, message: '查询失败' });
        }

        // 获取商品列表
        const queryParams = [...params, parseInt(limit), parseInt(offset)];
        db.all(
            `SELECT p.*, c.name as category_name 
             FROM products p 
             LEFT JOIN categories c ON p.category_id = c.id 
             ${whereClause} 
             ${orderClause} 
             LIMIT ? OFFSET ?`,
            queryParams,
            (err, products) => {
                if (err) {
                    return res.json({ success: false, message: '查询失败' });
                }
                res.json({
                    success: true,
                    products,
                    total: countRow.total,
                    page: parseInt(page),
                    totalPages: Math.ceil(countRow.total / limit)
                });
            }
        );
    });
});

// 获取商品详情
router.get('/:id', (req, res) => {
    const productId = req.params.id;
    
    db.get(
        `SELECT p.*, c.name as category_name 
         FROM products p 
         LEFT JOIN categories c ON p.category_id = c.id 
         WHERE p.id = ?`,
        [productId],
        (err, product) => {
            if (err || !product) {
                return res.json({ success: false, message: '商品不存在' });
            }
            
            // 解析图片数组
            if (product.images) {
                try {
                    product.images = JSON.parse(product.images);
                } catch (e) {
                    product.images = [];
                }
            }
            
            res.json({ success: true, product });
        }
    );
});

// 获取分类列表
router.get('/categories/list', (req, res) => {
    db.all('SELECT * FROM categories ORDER BY sort_order', [], (err, categories) => {
        if (err) {
            return res.json({ success: false, message: '查询失败' });
        }
        res.json({ success: true, categories });
    });
});

// 获取推荐商品
router.get('/recommend/list', (req, res) => {
    const limit = req.query.limit || 8;
    db.all(
        `SELECT p.*, c.name as category_name 
         FROM products p 
         LEFT JOIN categories c ON p.category_id = c.id 
         WHERE p.status = 1 
         ORDER BY p.sales DESC 
         LIMIT ?`,
        [limit],
        (err, products) => {
            if (err) {
                return res.json({ success: false, message: '查询失败' });
            }
            res.json({ success: true, products });
        }
    );
});

// 获取最新商品
router.get('/new/list', (req, res) => {
    const limit = req.query.limit || 8;
    db.all(
        `SELECT p.*, c.name as category_name 
         FROM products p 
         LEFT JOIN categories c ON p.category_id = c.id 
         WHERE p.status = 1 
         ORDER BY p.created_at DESC 
         LIMIT ?`,
        [limit],
        (err, products) => {
            if (err) {
                return res.json({ success: false, message: '查询失败' });
            }
            res.json({ success: true, products });
        }
    );
});

module.exports = router;
