# 商城网站系统

一个基于 Node.js + Express + SQLite 的完整电商系统，支持商品管理、用户管理、购物车、订单管理等功能。

## 功能特性

### 前端功能
- ✅ 用户注册/登录
- ✅ 商品浏览、搜索、分类筛选
- ✅ 购物车管理
- ✅ 订单创建与管理
- ✅ 响应式设计，支持移动端

### 后台管理
- ✅ 商品管理（增删改查、图片上传）
- ✅ 用户管理（增删改查、密码重置）
- ✅ 订单管理（查看、状态更新）
- ✅ 分类管理
- ✅ 数据统计看板

## 技术栈

- **后端**: Node.js + Express
- **数据库**: SQLite3
- **前端**: HTML + CSS + JavaScript (原生)
- **会话管理**: express-session
- **文件上传**: multer
- **密码加密**: bcryptjs

## 快速开始

### 环境要求
- Node.js >= 14.0.0
- Windows Server 2016 (或更高版本)

### 安装步骤

1. **进入项目目录**
```bash
cd ecommerce-platform
```

2. **安装依赖**
```bash
npm install
```

3. **启动服务**
```bash
npm start
```

4. **访问网站**
- 前台: http://localhost:3000
- 后台: http://localhost:3000/admin

### 默认账号
- **管理员**: admin / admin123

## 目录结构

```
ecommerce-platform/
├── database.js          # 数据库配置和初始化
├── server.js            # 主服务器文件
├── package.json         # 项目配置
├── README.md           # 说明文档
├── database.db         # SQLite 数据库文件（自动生成）
├── routes/             # 路由文件
│   ├── auth.js         # 认证路由
│   ├── products.js     # 商品路由
│   ├── cart.js         # 购物车路由
│   ├── orders.js       # 订单路由
│   └── admin.js        # 后台管理路由
├── views/              # HTML 页面
│   ├── index.html      # 首页
│   ├── products.html   # 商品列表
│   ├── product-detail.html # 商品详情
│   ├── cart.html       # 购物车
│   ├── orders.html     # 订单列表
│   ├── login.html      # 登录页
│   ├── register.html   # 注册页
│   └── admin/          # 后台页面
│       ├── login.html
│       ├── dashboard.html
│       ├── products.html
│       ├── users.html
│       ├── orders.html
│       └── categories.html
├── public/             # 静态资源
│   ├── css/           # 样式文件
│   │   ├── style.css
│   │   └── admin.css
│   ├── js/            # JavaScript 文件
│   │   ├── main.js
│   │   └── admin.js
│   └── images/        # 图片资源
│       └── uploads/   # 上传的商品图片
└── middleware/        # 中间件
```

## 详细功能说明

### 前台功能

#### 1. 首页
- 轮播展示热门商品
- 商品分类导航
- 最新上架商品
- 推荐商品

#### 2. 商品列表
- 分类筛选
- 关键词搜索
- 多种排序方式（最新、销量、价格）
- 分页展示

#### 3. 商品详情
- 商品图片展示
- 价格、库存、销量信息
- 商品描述
- 加入购物车 / 立即购买

#### 4. 购物车
- 商品数量调整
- 删除商品
- 清空购物车
- 结算下单

#### 5. 用户中心
- 个人信息修改
- 订单列表
- 订单详情查看
- 取消订单

### 后台功能

#### 1. 数据看板
- 用户总数统计
- 商品总数统计
- 订单总数统计
- 销售额统计
- 今日数据概览

#### 2. 商品管理
- 添加/编辑商品
- 上传商品图片
- 设置库存和价格
- 上下架控制

#### 3. 用户管理
- 查看用户列表
- 添加/编辑用户
- 禁用/启用用户
- 重置密码

#### 4. 订单管理
- 查看所有订单
- 订单状态更新
- 订单详情查看

#### 5. 分类管理
- 添加/编辑分类
- 分类排序

## API 接口

### 认证接口
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `POST /api/auth/admin/login` - 管理员登录
- `POST /api/auth/logout` - 退出登录
- `GET /api/auth/me` - 获取当前用户信息

### 商品接口
- `GET /api/products` - 商品列表
- `GET /api/products/:id` - 商品详情
- `GET /api/products/categories/list` - 分类列表
- `GET /api/products/recommend/list` - 推荐商品
- `GET /api/products/new/list` - 最新商品

### 购物车接口
- `GET /api/cart` - 购物车列表
- `POST /api/cart/add` - 添加商品
- `PUT /api/cart/update/:id` - 更新数量
- `DELETE /api/cart/remove/:id` - 删除商品
- `DELETE /api/cart/clear` - 清空购物车
- `GET /api/cart/count` - 获取购物车数量

### 订单接口
- `GET /api/orders` - 订单列表
- `POST /api/orders/create` - 创建订单
- `GET /api/orders/:id` - 订单详情
- `POST /api/orders/cancel/:id` - 取消订单

### 后台管理接口
- `GET /api/admin/statistics` - 统计数据
- `GET/POST/PUT/DELETE /api/admin/products` - 商品管理
- `GET/POST/PUT/DELETE /api/admin/users` - 用户管理
- `GET/PUT /api/admin/orders` - 订单管理
- `GET/POST/PUT/DELETE /api/admin/categories` - 分类管理

## 部署说明

### 使用 PM2 部署（推荐）

1. **安装 PM2**
```bash
npm install -g pm2
```

2. **使用 PM2 启动**
```bash
pm2 start server.js --name ecommerce
```

3. **设置开机自启**
```bash
pm2 startup
pm2 save
```

4. **常用 PM2 命令**
```bash
pm2 list              # 查看进程列表
pm2 logs ecommerce    # 查看日志
pm2 restart ecommerce # 重启服务
pm2 stop ecommerce    # 停止服务
```

### 修改端口

编辑 `server.js` 文件，修改以下代码：

```javascript
const PORT = process.env.PORT || 3000;  // 修改为你需要的端口
```

### 使用 Nginx 反向代理（可选）

```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## 注意事项

1. **安全提示**
   - 生产环境请修改默认管理员密码
   - 建议使用 HTTPS
   - 定期备份数据库文件

2. **数据库备份**
   - 数据库文件位于项目根目录的 `database.db`
   - 建议定期备份此文件

3. **图片上传**
   - 上传的图片保存在 `public/images/uploads/` 目录
   - 支持 jpg、png、gif、webp 格式
   - 单文件大小限制为 5MB

## 常见问题

**Q: 如何修改默认端口？**
A: 修改 `server.js` 文件中的 PORT 变量，或者设置环境变量 `PORT=8080 npm start`

**Q: 如何重置管理员密码？**
A: 删除 `database.db` 文件，重启服务后会自动创建默认管理员账号

**Q: 如何备份数据？**
A: 直接复制 `database.db` 文件即可，SQLite 数据库是单文件存储

## License

MIT
"# test" 
