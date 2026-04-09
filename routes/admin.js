const express = require('express');
const multer = require('multer');
const path = require('path');
const sharp = require('sharp');
const fs = require('fs');
const db = require('../database');
const bcrypt = require('bcryptjs');
const router = express.Router();

// 文件上传配置
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'public/images/uploads/');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('只允许上传图片文件'));
        }
    }
});

// 多文件上传配置（最多6张图）
const uploadMultiple = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        console.log('Multer 接收文件:', file.originalname, '类型:', file.mimetype);
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/octet-stream'];
        // 也检查文件扩展名
        const ext = path.extname(file.originalname).toLowerCase();
        const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
        
        if (allowedTypes.includes(file.mimetype) || allowedExts.includes(ext)) {
            cb(null, true);
        } else {
            console.error('不支持的文件类型:', file.mimetype, ext);
            cb(new Error('只允许上传图片文件 (jpg/png/gif/webp)'));
        }
    }
}).array('images', 6);

// multer 错误处理中间件
function handleMulterError(err, req, res, next) {
    if (err instanceof multer.MulterError) {
        console.error('Multer 错误:', err.code, err.message);
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.json({ success: false, message: '文件大小超过5MB限制' });
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
            return res.json({ success: false, message: '最多只能上传6张图片' });
        }
        return res.json({ success: false, message: '文件上传错误: ' + err.message });
    }
    if (err) {
        console.error('上传错误:', err.message);
        return res.json({ success: false, message: err.message });
    }
    next();
}

// 检查管理员权限
function checkAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.json({ success: false, message: '无权限访问', code: 403 });
    }
    next();
}

// 图片压缩处理函数
async function compressImage(inputPath) {
    try {
        const ext = path.extname(inputPath).toLowerCase();
        const outputPath = inputPath.replace(ext, '_compressed' + ext);
        
        // 使用 sharp 压缩图片
        await sharp(inputPath)
            .resize(800, 800, {  // 最大尺寸 800x800
                fit: 'inside',
                withoutEnlargement: true
            })
            .jpeg({ quality: 85, progressive: true })  // JPEG 质量 85%
            .png({ quality: 85, compressionLevel: 8 })  // PNG 压缩
            .toFile(outputPath);
        
        // 获取原始文件和压缩后文件的大小
        const originalSize = fs.statSync(inputPath).size;
        const compressedSize = fs.statSync(outputPath).size;
        
        // 如果压缩后更小，替换原文件
        if (compressedSize < originalSize) {
            fs.unlinkSync(inputPath);  // 删除原文件
            fs.renameSync(outputPath, inputPath);  // 重命名压缩文件
            console.log(`图片压缩: ${(originalSize/1024).toFixed(1)}KB → ${(compressedSize/1024).toFixed(1)}KB`);
            return { success: true, compressed: true, ratio: ((1 - compressedSize/originalSize) * 100).toFixed(1) };
        } else {
            // 压缩后没变小，保留原文件
            fs.unlinkSync(outputPath);
            return { success: true, compressed: false };
        }
    } catch (error) {
        console.error('图片压缩失败:', error);
        return { success: false, error: error.message };
    }
}

// ========== 商品管理 ==========

// 获取商品列表
router.get('/products', checkAdmin, (req, res) => {
    const { keyword, category, status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    let params = [];

    if (keyword) {
        whereClause += ' AND (p.name LIKE ? OR p.description LIKE ?)';
        params.push(`%${keyword}%`, `%${keyword}%`);
    }

    if (category) {
        whereClause += ' AND p.category_id = ?';
        params.push(category);
    }

    if (status !== undefined && status !== '') {
        whereClause += ' AND p.status = ?';
        params.push(status);
    }

    db.get(`SELECT COUNT(*) as total FROM products p ${whereClause}`, params, (err, countRow) => {
        if (err) {
            return res.json({ success: false, message: '查询失败' });
        }

        const queryParams = [...params, parseInt(limit), parseInt(offset)];
        db.all(
            `SELECT p.*, c.name as category_name 
             FROM products p 
             LEFT JOIN categories c ON p.category_id = c.id 
             ${whereClause}
             ORDER BY p.created_at DESC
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

// 获取单个商品
router.get('/products/:id', checkAdmin, (req, res) => {
    db.get(
        `SELECT p.*, c.name as category_name 
         FROM products p 
         LEFT JOIN categories c ON p.category_id = c.id 
         WHERE p.id = ?`,
        [req.params.id],
        (err, product) => {
            if (err || !product) {
                return res.json({ success: false, message: '商品不存在' });
            }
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

// 创建商品
router.post('/products', checkAdmin, uploadMultiple, handleMulterError, async (req, res) => {
    const { name, description, price, original_price, stock, category_id, status } = req.body;
    
    console.log('创建商品 - 接收到的文件数量:', req.files ? req.files.length : 0);
    if (req.files && req.files.length > 0) {
        req.files.forEach((file, i) => console.log(`文件 ${i + 1}:`, file.originalname, file.size));
    }
    
    // 处理多张图片
    let image = '';
    let images = [];
    
    if (req.files && req.files.length > 0) {
        // 第一张作为主图
        image = '/images/uploads/' + req.files[0].filename;
        
        // 所有图片路径存数组
        images = req.files.map(file => '/images/uploads/' + file.filename);
        
        // 压缩所有上传的图片
        for (const file of req.files) {
            const result = await compressImage(file.path);
            if (!result.success) {
                console.error('图片压缩失败:', result.error);
            } else if (result.compressed) {
                console.log(`图片压缩成功，节省 ${result.ratio}% 空间`);
            }
        }
    }

    db.run(
        `INSERT INTO products (name, description, price, original_price, stock, category_id, image, images, status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, description, price, original_price || price, stock, category_id, image, JSON.stringify(images), status || 1],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '创建失败: ' + err.message });
            }
            res.json({ success: true, message: '商品创建成功', id: this.lastID });
        }
    );
});

// 更新商品
router.put('/products/:id', checkAdmin, function(req, res, next) {
    console.log('=== PUT /products/:id 收到请求 ===');
    console.log('Content-Type:', req.headers['content-type']);
    console.log('请求体类型:', typeof req.body);
    next();
}, uploadMultiple, handleMulterError, async (req, res) => {
    const { name, description, price, original_price, stock, category_id, status, keep_images } = req.body;
    
    console.log('=== Multer 处理后 ===');
    console.log('接收到的文件数量:', req.files ? req.files.length : 0);
    if (req.files && req.files.length > 0) {
        req.files.forEach((file, i) => console.log(`文件 ${i + 1}:`, file.originalname, file.path));
    } else {
        console.log('没有收到文件');
    }
    console.log('其他字段:', { name, price, keep_images });
    
    // 获取现有商品信息
    db.get('SELECT image, images FROM products WHERE id = ?', [req.params.id], async (err, row) => {
        if (err || !row) {
            return res.json({ success: false, message: '商品不存在' });
        }
        
        console.log('数据库中原有图片:', row.images);
        
        let image = row.image;
        let images = [];
        
        // 解析现有图片数组
        try {
            images = JSON.parse(row.images || '[]');
        } catch (e) {
            images = row.image ? [row.image] : [];
        }
        
        console.log('解析后的已有图片:', images);
        
        // 保留选中的旧图片
        if (keep_images) {
            try {
                const keptImages = JSON.parse(keep_images);
                console.log('保留的图片:', keptImages);
                if (Array.isArray(keptImages)) {
                    images = keptImages;
                    if (images.length > 0) {
                        image = images[0];
                    }
                }
            } catch (e) {
                console.error('解析保留图片失败:', e);
            }
        }
        
        // 处理新上传的图片
        if (req.files && req.files.length > 0) {
            const newImages = req.files.map(file => '/images/uploads/' + file.filename);
            
            // 压缩新上传的图片
            for (const file of req.files) {
                const result = await compressImage(file.path);
                if (!result.success) {
                    console.error('图片压缩失败:', result.error);
                } else if (result.compressed) {
                    console.log(`图片压缩成功，节省 ${result.ratio}% 空间`);
                }
            }
            
            // 合并新旧图片（新图在前）
            images = [...newImages, ...images];
            
            // 限制最多6张图
            if (images.length > 6) {
                // 删除多余的图片文件
                const removedImages = images.slice(6);
                removedImages.forEach(imgPath => {
                    const fullPath = path.join(__dirname, '..', 'public', imgPath);
                    if (fs.existsSync(fullPath)) {
                        fs.unlinkSync(fullPath);
                    }
                });
                images = images.slice(0, 6);
            }
            
            // 更新主图
            image = images[0];
        }
        
        // 如果没有图片了，清空主图
        if (images.length === 0) {
            image = '';
        }

        console.log('最终保存的图片数组:', images);
        
        db.run(
            `UPDATE products SET 
                name = ?, description = ?, price = ?, original_price = ?, 
                stock = ?, category_id = ?, image = ?, images = ?, status = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [name, description, price, original_price || price, stock, category_id, image, JSON.stringify(images), status, req.params.id],
            function(err) {
                if (err) {
                    console.error('更新失败:', err);
                    return res.json({ success: false, message: '更新失败: ' + err.message });
                }
                console.log('商品更新成功，ID:', req.params.id, '图片数量:', images.length);
                res.json({ success: true, message: '商品更新成功' });
            }
        );
    });
});

// 删除商品
router.delete('/products/:id', checkAdmin, (req, res) => {
    db.run('DELETE FROM products WHERE id = ?', [req.params.id], function(err) {
        if (err) {
            return res.json({ success: false, message: '删除失败' });
        }
        res.json({ success: true, message: '商品已删除' });
    });
});

// ========== 用户管理 ==========

// 获取用户列表
router.get('/users', checkAdmin, (req, res) => {
    const { keyword, role, status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    let params = [];

    if (keyword) {
        whereClause += ' AND (username LIKE ? OR email LIKE ? OR phone LIKE ?)';
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }

    if (role) {
        whereClause += ' AND role = ?';
        params.push(role);
    }

    if (status !== undefined && status !== '') {
        whereClause += ' AND status = ?';
        params.push(status);
    }

    db.get(`SELECT COUNT(*) as total FROM users ${whereClause}`, params, (err, countRow) => {
        if (err) {
            return res.json({ success: false, message: '查询失败' });
        }

        const queryParams = [...params, parseInt(limit), parseInt(offset)];
        db.all(
            `SELECT id, username, email, phone, address, role, status, created_at 
             FROM users 
             ${whereClause}
             ORDER BY created_at DESC
             LIMIT ? OFFSET ?`,
            queryParams,
            (err, users) => {
                if (err) {
                    return res.json({ success: false, message: '查询失败' });
                }
                res.json({
                    success: true,
                    users,
                    total: countRow.total,
                    page: parseInt(page),
                    totalPages: Math.ceil(countRow.total / limit)
                });
            }
        );
    });
});

// 获取单个用户
router.get('/users/:id', checkAdmin, (req, res) => {
    db.get(
        'SELECT id, username, email, phone, address, role, status, created_at FROM users WHERE id = ?',
        [req.params.id],
        (err, user) => {
            if (err || !user) {
                return res.json({ success: false, message: '用户不存在' });
            }
            res.json({ success: true, user });
        }
    );
});

// 创建用户
router.post('/users', checkAdmin, async (req, res) => {
    const { username, email, password, phone, address, role } = req.body;

    db.get('SELECT id FROM users WHERE username = ? OR email = ?', [username, email], async (err, row) => {
        if (row) {
            return res.json({ success: false, message: '用户名或邮箱已存在' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(
            'INSERT INTO users (username, email, password, phone, address, role) VALUES (?, ?, ?, ?, ?, ?)',
            [username, email, hashedPassword, phone || '', address || '', role || 'user'],
            function(err) {
                if (err) {
                    return res.json({ success: false, message: '创建失败' });
                }
                res.json({ success: true, message: '用户创建成功', id: this.lastID });
            }
        );
    });
});

// 更新用户
router.put('/users/:id', checkAdmin, (req, res) => {
    const { email, phone, address, role, status } = req.body;

    db.run(
        'UPDATE users SET email = ?, phone = ?, address = ?, role = ?, status = ? WHERE id = ?',
        [email, phone, address, role, status, req.params.id],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '更新失败' });
            }
            res.json({ success: true, message: '用户更新成功' });
        }
    );
});

// 删除用户
router.delete('/users/:id', checkAdmin, (req, res) => {
    // 不能删除自己
    if (req.params.id == req.session.user.id) {
        return res.json({ success: false, message: '不能删除当前登录账号' });
    }

    db.run('DELETE FROM users WHERE id = ?', [req.params.id], function(err) {
        if (err) {
            return res.json({ success: false, message: '删除失败' });
        }
        res.json({ success: true, message: '用户已删除' });
    });
});

// 重置密码
router.post('/users/:id/reset-password', checkAdmin, async (req, res) => {
    const { password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);

    db.run(
        'UPDATE users SET password = ? WHERE id = ?',
        [hashedPassword, req.params.id],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '重置失败' });
            }
            res.json({ success: true, message: '密码重置成功' });
        }
    );
});

// ========== 订单管理 ==========

// 获取订单列表
router.get('/orders', checkAdmin, (req, res) => {
    const { keyword, status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    let params = [];

    if (keyword) {
        whereClause += ' AND (o.order_no LIKE ? OR u.username LIKE ?)';
        params.push(`%${keyword}%`, `%${keyword}%`);
    }

    if (status) {
        whereClause += ' AND o.status = ?';
        params.push(status);
    }

    db.get(`SELECT COUNT(*) as total FROM orders o JOIN users u ON o.user_id = u.id ${whereClause}`, params, (err, countRow) => {
        if (err) {
            return res.json({ success: false, message: '查询失败' });
        }

        const queryParams = [...params, parseInt(limit), parseInt(offset)];
        db.all(
            `SELECT o.*, u.username 
             FROM orders o 
             JOIN users u ON o.user_id = u.id 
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
router.get('/orders/:id', checkAdmin, (req, res) => {
    db.get(
        `SELECT o.*, u.username, u.email, u.phone as user_phone 
         FROM orders o 
         JOIN users u ON o.user_id = u.id 
         WHERE o.id = ?`,
        [req.params.id],
        (err, order) => {
            if (err || !order) {
                return res.json({ success: false, message: '订单不存在' });
            }

            db.all(
                'SELECT * FROM order_items WHERE order_id = ?',
                [req.params.id],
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

// 更新订单状态
router.put('/orders/:id/status', checkAdmin, (req, res) => {
    const { status } = req.body;
    const validStatuses = ['pending', 'paid', 'shipped', 'completed', 'cancelled'];

    if (!validStatuses.includes(status)) {
        return res.json({ success: false, message: '无效的状态' });
    }

    db.run(
        'UPDATE orders SET status = ? WHERE id = ?',
        [status, req.params.id],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '更新失败' });
            }
            res.json({ success: true, message: '订单状态已更新' });
        }
    );
});

// ========== 分类管理 ==========

// 获取分类列表
router.get('/categories', checkAdmin, (req, res) => {
    db.all('SELECT * FROM categories ORDER BY sort_order', [], (err, categories) => {
        if (err) {
            return res.json({ success: false, message: '查询失败' });
        }
        res.json({ success: true, categories });
    });
});

// 创建分类
router.post('/categories', checkAdmin, (req, res) => {
    const { name, description, icon, sort_order } = req.body;

    db.run(
        'INSERT INTO categories (name, description, icon, sort_order) VALUES (?, ?, ?, ?)',
        [name, description, icon || '📦', sort_order || 0],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '创建失败' });
            }
            res.json({ success: true, message: '分类创建成功', id: this.lastID });
        }
    );
});

// 更新分类
router.put('/categories/:id', checkAdmin, (req, res) => {
    const { name, description, icon, sort_order } = req.body;

    db.run(
        'UPDATE categories SET name = ?, description = ?, icon = ?, sort_order = ? WHERE id = ?',
        [name, description, icon || '📦', sort_order, req.params.id],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '更新失败' });
            }
            res.json({ success: true, message: '分类更新成功' });
        }
    );
});

// 删除分类
router.delete('/categories/:id', checkAdmin, (req, res) => {
    // 检查分类下是否有商品
    db.get('SELECT COUNT(*) as count FROM products WHERE category_id = ?', [req.params.id], (err, row) => {
        if (row.count > 0) {
            return res.json({ success: false, message: '该分类下还有商品，不能删除' });
        }

        db.run('DELETE FROM categories WHERE id = ?', [req.params.id], function(err) {
            if (err) {
                return res.json({ success: false, message: '删除失败' });
            }
            res.json({ success: true, message: '分类已删除' });
        });
    });
});

// ========== 统计数据 ==========

// 获取统计数据
router.get('/statistics', checkAdmin, (req, res) => {
    const stats = {};

    // 用户统计
    db.get('SELECT COUNT(*) as total FROM users WHERE role = ?', ['user'], (err, row) => {
        stats.users = row.total;

        // 商品统计
        db.get('SELECT COUNT(*) as total FROM products', (err, row) => {
            stats.products = row.total;

            // 订单统计
            db.get('SELECT COUNT(*) as total, SUM(total_amount) as amount FROM orders', (err, row) => {
                stats.orders = row.total;
                stats.totalAmount = row.amount || 0;

                // 今日订单
                db.get(
                    "SELECT COUNT(*) as total, SUM(total_amount) as amount FROM orders WHERE date(created_at) = date('now')",
                    (err, row) => {
                        stats.todayOrders = row.total;
                        stats.todayAmount = row.amount || 0;

                        res.json({ success: true, stats });
                    }
                );
            });
        });
    });
});

// 上传描述中的图片（单张）
router.post('/upload-desc-image', checkAdmin, upload.single('desc_image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.json({ success: false, message: '请选择图片' });
        }
        
        console.log('描述图片上传:', req.file.originalname, req.file.size);
        
        // 压缩图片（描述图片可以稍大一些，最大1200px）
        const inputPath = req.file.path;
        const ext = path.extname(inputPath).toLowerCase();
        const outputPath = inputPath.replace(ext, '_desc' + ext);
        
        try {
            await sharp(inputPath)
                .resize(1200, 1200, {  // 描述图片最大1200px
                    fit: 'inside',
                    withoutEnlargement: true
                })
                .jpeg({ quality: 90, progressive: true })
                .png({ quality: 90, compressionLevel: 8 })
                .toFile(outputPath);
            
            // 使用压缩后的图片
            fs.unlinkSync(inputPath);
            const finalName = path.basename(outputPath);
            const imageUrl = '/images/uploads/' + finalName;
            
            console.log('描述图片压缩完成:', imageUrl);
            
            res.json({ 
                success: true, 
                url: imageUrl,
                message: '上传成功'
            });
        } catch (compressErr) {
            // 压缩失败则使用原图
            console.error('压缩失败，使用原图:', compressErr);
            const imageUrl = '/images/uploads/' + req.file.filename;
            res.json({ 
                success: true, 
                url: imageUrl,
                message: '上传成功（未压缩）'
            });
        }
    } catch (error) {
        console.error('描述图片上传失败:', error);
        res.json({ success: false, message: '上传失败: ' + error.message });
    }
});

// 上传轮播图
router.post('/upload-banner', checkAdmin, upload.single('banner_image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.json({ success: false, message: '请选择图片' });
        }
        
        console.log('轮播图上传:', req.file.originalname, req.file.size);
        
        // 压缩图片（轮播图宽度1920）
        const inputPath = req.file.path;
        const ext = path.extname(inputPath).toLowerCase();
        const outputPath = inputPath.replace(ext, '_banner' + ext);
        
        try {
            await sharp(inputPath)
                .resize(1920, 600, {  // 轮播图标准尺寸 1920x600
                    fit: 'cover',
                    position: 'center'
                })
                .jpeg({ quality: 85, progressive: true })
                .png({ quality: 85, compressionLevel: 8 })
                .toFile(outputPath);
            
            // 使用压缩后的图片
            fs.unlinkSync(inputPath);
            const finalName = path.basename(outputPath);
            const imageUrl = '/images/uploads/' + finalName;
            
            console.log('轮播图压缩完成:', imageUrl);
            
            res.json({ 
                success: true, 
                url: imageUrl,
                message: '上传成功'
            });
        } catch (compressErr) {
            // 压缩失败则使用原图
            console.error('压缩失败，使用原图:', compressErr);
            const imageUrl = '/images/uploads/' + req.file.filename;
            res.json({ 
                success: true, 
                url: imageUrl,
                message: '上传成功（未压缩）'
            });
        }
    } catch (error) {
        console.error('轮播图上传失败:', error);
        res.json({ success: false, message: '上传失败: ' + error.message });
    }
});

module.exports = router;
