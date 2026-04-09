const express = require('express');
const session = require('express-session');
const path = require('path');
const bodyParser = require('body-parser');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件配置
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Session配置
app.use(session({
    secret: 'ecommerce-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24小时
}));

// 设置视图引擎
app.set('views', path.join(__dirname, 'views'));
app.engine('html', require('ejs').renderFile);
app.set('view engine', 'html');

// 全局中间件 - 设置用户信息
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});

// 导入路由
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');
const settingsRoutes = require('./routes/settings');

// 使用路由
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/settings', settingsRoutes);

// 页面路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.get('/register', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.sendFile(path.join(__dirname, 'views', 'register.html'));
});

app.get('/products', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'products.html'));
});

app.get('/product/:id', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'product-detail.html'));
});

app.get('/cart', (req, res) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    res.sendFile(path.join(__dirname, 'views', 'cart.html'));
});

app.get('/orders', (req, res) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    res.sendFile(path.join(__dirname, 'views', 'orders.html'));
});

// 后台路由 - 需要管理员权限
app.get('/admin', checkAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin', 'dashboard.html'));
});

app.get('/admin/login', (req, res) => {
    if (req.session.user && req.session.user.role === 'admin') {
        return res.redirect('/admin');
    }
    res.sendFile(path.join(__dirname, 'views', 'admin', 'login.html'));
});

app.get('/admin/products', checkAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin', 'products.html'));
});

app.get('/admin/users', checkAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin', 'users.html'));
});

app.get('/admin/orders', checkAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin', 'orders.html'));
});

app.get('/admin/categories', checkAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin', 'categories.html'));
});

app.get('/admin/settings', checkAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin', 'settings.html'));
});

// 管理员权限检查中间件
function checkAdmin(req, res, next) {
    if (!req.session.user) {
        return res.redirect('/admin/login');
    }
    if (req.session.user.role !== 'admin') {
        return res.status(403).send('无权访问');
    }
    next();
}

// 错误处理
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ success: false, message: '服务器错误' });
});

// 启动服务器
app.listen(PORT, () => {
    console.log('========================================');
    console.log(`商城服务器已启动`);
    console.log(`访问地址: http://localhost:${PORT}`);
    console.log(`后台管理: http://localhost:${PORT}/admin`);
    console.log('默认管理员: admin / admin123');
    console.log('========================================');
});

module.exports = app;
