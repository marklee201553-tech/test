const express = require('express');
const db = require('../database');
const router = express.Router();

// 获取所有设置（公开接口，用于前端展示）
router.get('/', (req, res) => {
    db.all('SELECT key, value FROM settings', [], (err, rows) => {
        if (err) {
            return res.json({ success: false, message: '获取设置失败' });
        }
        
        // 转换为对象格式
        const settings = {};
        rows.forEach(row => {
            settings[row.key] = row.value;
        });
        
        res.json({ success: true, settings });
    });
});

// 获取所有设置（管理员接口，包含描述信息）
router.get('/admin', (req, res) => {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.json({ success: false, message: '无权限', code: 403 });
    }
    
    db.all('SELECT id, key, value, description, updated_at FROM settings ORDER BY id', [], (err, rows) => {
        if (err) {
            return res.json({ success: false, message: '获取设置失败' });
        }
        res.json({ success: true, settings: rows });
    });
});

// 更新设置（管理员）
router.put('/:key', (req, res) => {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.json({ success: false, message: '无权限', code: 403 });
    }
    
    const { value } = req.body;
    const key = req.params.key;
    
    db.run(
        'UPDATE settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?',
        [value, key],
        function(err) {
            if (err) {
                return res.json({ success: false, message: '更新失败' });
            }
            if (this.changes === 0) {
                return res.json({ success: false, message: '设置项不存在' });
            }
            res.json({ success: true, message: '更新成功' });
        }
    );
});

// 批量更新设置（管理员）
router.put('/', (req, res) => {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.json({ success: false, message: '无权限', code: 403 });
    }
    
    const settings = req.body;
    const keys = Object.keys(settings);
    
    if (keys.length === 0) {
        return res.json({ success: false, message: '没有要更新的设置' });
    }
    
    let completed = 0;
    let hasError = false;
    
    keys.forEach(key => {
        db.run(
            'UPDATE settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?',
            [settings[key], key],
            function(err) {
                if (err) hasError = true;
                completed++;
                
                if (completed === keys.length) {
                    if (hasError) {
                        res.json({ success: false, message: '部分设置更新失败' });
                    } else {
                        res.json({ success: true, message: '设置已保存' });
                    }
                }
            }
        );
    });
});

module.exports = router;
