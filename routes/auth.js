const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database');
const router = express.Router();

// 用户注册
router.post('/register', async (req, res) => {
    try {
        const { username, email, password, phone, address } = req.body;

        // 验证必填字段
        if (!username || !email || !password) {
            return res.json({ success: false, message: '请填写完整信息' });
        }

        // 检查用户名是否已存在
        db.get('SELECT id FROM users WHERE username = ?', [username], async (err, row) => {
            if (row) {
                return res.json({ success: false, message: '用户名已存在' });
            }

            // 检查邮箱是否已存在
            db.get('SELECT id FROM users WHERE email = ?', [email], async (err, row) => {
                if (row) {
                    return res.json({ success: false, message: '邮箱已被注册' });
                }

                // 加密密码
                const hashedPassword = await bcrypt.hash(password, 10);

                // 创建用户
                db.run(
                    'INSERT INTO users (username, email, password, phone, address) VALUES (?, ?, ?, ?, ?)',
                    [username, email, hashedPassword, phone || '', address || ''],
                    function(err) {
                        if (err) {
                            return res.json({ success: false, message: '注册失败' });
                        }
                        res.json({ success: true, message: '注册成功', userId: this.lastID });
                    }
                );
            });
        });
    } catch (error) {
        res.json({ success: false, message: '服务器错误' });
    }
});

// 用户登录
router.post('/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.json({ success: false, message: '请填写用户名和密码' });
    }

    db.get('SELECT * FROM users WHERE username = ? OR email = ?', [username, username], async (err, user) => {
        if (!user) {
            return res.json({ success: false, message: '用户不存在' });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.json({ success: false, message: '密码错误' });
        }

        if (user.status === 0) {
            return res.json({ success: false, message: '账号已被禁用' });
        }

        // 设置session
        req.session.user = {
            id: user.id,
            username: user.username,
            email: user.email,
            role: user.role,
            phone: user.phone,
            address: user.address
        };

        res.json({
            success: true,
            message: '登录成功',
            user: req.session.user
        });
    });
});

// 管理员登录
router.post('/admin/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.json({ success: false, message: '请填写用户名和密码' });
    }

    db.get('SELECT * FROM users WHERE username = ? AND role = ?', [username, 'admin'], async (err, user) => {
        if (!user) {
            return res.json({ success: false, message: '管理员账号不存在' });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.json({ success: false, message: '密码错误' });
        }

        if (user.status === 0) {
            return res.json({ success: false, message: '账号已被禁用' });
        }

        req.session.user = {
            id: user.id,
            username: user.username,
            email: user.email,
            role: user.role
        };

        res.json({
            success: true,
            message: '登录成功',
            user: req.session.user
        });
    });
});

// 退出登录
router.post('/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true, message: '退出成功' });
});

// 获取当前用户信息
router.get('/me', (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '未登录' });
    }
    res.json({ success: true, user: req.session.user });
});

// 更新用户信息
router.put('/profile', (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '请先登录' });
    }

    const { phone, address } = req.body;
    const userId = req.session.user.id;

    db.run(
        'UPDATE users SET phone = ?, address = ? WHERE id = ?',
        [phone, address, userId],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '更新失败' });
            }
            
            // 更新session
            req.session.user.phone = phone;
            req.session.user.address = address;
            
            res.json({ success: true, message: '更新成功' });
        }
    );
});

// 修改密码
router.put('/password', async (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '请先登录' });
    }

    const { oldPassword, newPassword } = req.body;
    const userId = req.session.user.id;

    db.get('SELECT password FROM users WHERE id = ?', [userId], async (err, user) => {
        const isValidPassword = await bcrypt.compare(oldPassword, user.password);
        if (!isValidPassword) {
            return res.json({ success: false, message: '原密码错误' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        db.run('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId], function(err) {
            if (err) {
                return res.json({ success: false, message: '修改失败' });
            }
            res.json({ success: true, message: '密码修改成功' });
        });
    });
});

module.exports = router;
