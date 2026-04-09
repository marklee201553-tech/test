const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'database.db');

// 创建数据库连接
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('数据库连接失败:', err);
    } else {
        console.log('数据库连接成功');
        initDatabase();
    }
});

// 初始化数据库表
function initDatabase() {
    db.serialize(() => {
        // 用户表
        db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                phone TEXT,
                address TEXT,
                role TEXT DEFAULT 'user' CHECK(role IN ('user', 'admin')),
                status INTEGER DEFAULT 1,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // 商品分类表
        db.run(`
            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT,
                icon TEXT DEFAULT '📦',
                sort_order INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `, () => {
            // 检查是否需要添加 icon 列（兼容旧数据库）
            db.all("PRAGMA table_info(categories)", (err, columns) => {
                if (!err && columns) {
                    const hasIcon = columns.some(col => col.name === 'icon');
                    if (!hasIcon) {
                        db.run('ALTER TABLE categories ADD COLUMN icon TEXT DEFAULT "📦"', (err) => {
                            if (err) {
                                console.error('添加 icon 列失败:', err);
                            } else {
                                console.log('已添加 icon 列到 categories 表');
                            }
                        });
                    }
                }
            });
        });

        // 商品表
        db.run(`
            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT,
                price REAL NOT NULL,
                original_price REAL,
                stock INTEGER DEFAULT 0,
                category_id INTEGER,
                image TEXT,
                images TEXT,
                status INTEGER DEFAULT 1,
                sales INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (category_id) REFERENCES categories(id)
            )
        `);

        // 购物车表
        db.run(`
            CREATE TABLE IF NOT EXISTS cart (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                quantity INTEGER DEFAULT 1,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id),
                FOREIGN KEY (product_id) REFERENCES products(id),
                UNIQUE(user_id, product_id)
            )
        `);

        // 订单表
        db.run(`
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_no TEXT UNIQUE NOT NULL,
                user_id INTEGER NOT NULL,
                total_amount REAL NOT NULL,
                status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'paid', 'shipped', 'completed', 'cancelled')),
                address TEXT NOT NULL,
                phone TEXT NOT NULL,
                receiver TEXT NOT NULL,
                remark TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        `);

        // 订单商品表
        db.run(`
            CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                product_name TEXT NOT NULL,
                product_image TEXT,
                price REAL NOT NULL,
                quantity INTEGER NOT NULL,
                FOREIGN KEY (order_id) REFERENCES orders(id),
                FOREIGN KEY (product_id) REFERENCES products(id)
            )
        `);

        // 网站设置表
        db.run(`
            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                key TEXT UNIQUE NOT NULL,
                value TEXT,
                description TEXT,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `, () => {
            // 表创建完成后，创建默认数据
            createDefaultAdmin();
            createDefaultCategories();
            createDefaultSettings();
        });
    });
}

// 创建默认管理员
async function createDefaultAdmin() {
    try {
        const adminPassword = await bcrypt.hash('admin123', 10);
        db.get('SELECT id FROM users WHERE role = ?', ['admin'], (err, row) => {
            if (err) {
                console.error('检查管理员失败:', err);
                return;
            }
            if (!row) {
                db.run(
                    'INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)',
                    ['admin', 'admin@shop.com', adminPassword, 'admin'],
                    (err) => {
                        if (err) {
                            console.log('管理员账号已存在或创建失败:', err.message);
                        } else {
                            console.log('默认管理员账号创建成功');
                            console.log('用户名: admin, 密码: admin123');
                        }
                    }
                );
            }
        });
    } catch (error) {
        console.error('创建管理员失败:', error);
    }
}

// 创建默认分类
function createDefaultCategories() {
    const categories = [
        { name: '电子产品', description: '手机、电脑、数码配件等', icon: '📱' },
        { name: '服装鞋帽', description: '男装、女装、鞋靴、配饰等', icon: '👔' },
        { name: '家居生活', description: '家具、家纺、厨具等', icon: '🏠' },
        { name: '食品饮料', description: '零食、饮料、生鲜等', icon: '🍔' },
        { name: '美妆护肤', description: '化妆品、护肤品、个人护理等', icon: '💄' }
    ];

    db.get('SELECT id FROM categories LIMIT 1', (err, row) => {
        if (err) {
            console.error('检查分类失败:', err);
            return;
        }
        if (!row) {
            const stmt = db.prepare('INSERT INTO categories (name, description, icon, sort_order) VALUES (?, ?, ?, ?)');
            categories.forEach((cat, index) => {
                stmt.run(cat.name, cat.description, cat.icon, index, (err) => {
                    if (err) console.error('插入分类失败:', err.message);
                });
            });
            stmt.finalize();
            console.log('默认分类创建成功');
        }
    });
}

// 创建默认设置
function createDefaultSettings() {
    const defaultSettings = [
        { key: 'site_name', value: '在线商城', description: '网站名称' },
        { key: 'hero_title', value: '发现好物，享受购物', description: '首页大标题' },
        { key: 'hero_subtitle', value: '精选优质商品，为您提供最佳购物体验', description: '首页副标题' },
        { key: 'hero_button', value: '立即选购', description: '首页按钮文字' },
        { key: 'banner_text', value: '新用户注册即送优惠券，全场满99元包邮！', description: '首页公告横幅文字' },
        { key: 'banner_button', value: '立即注册', description: '首页公告横幅按钮' }
    ];

    db.get('SELECT id FROM settings LIMIT 1', (err, row) => {
        if (err) {
            console.error('检查设置失败:', err);
            return;
        }
        if (!row) {
            const stmt = db.prepare('INSERT INTO settings (key, value, description) VALUES (?, ?, ?)');
            defaultSettings.forEach(setting => {
                stmt.run(setting.key, setting.value, setting.description, (err) => {
                    if (err) console.error('插入设置失败:', err.message);
                });
            });
            stmt.finalize();
            console.log('默认设置创建成功');
        }
    });
}

module.exports = db;
