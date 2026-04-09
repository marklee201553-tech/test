// 全局消息提示
function showMessage(message, type = 'info') {
    const existingMessage = document.querySelector('.message');
    if (existingMessage) {
        existingMessage.remove();
    }

    const messageEl = document.createElement('div');
    messageEl.className = `message message-${type}`;
    messageEl.textContent = message;
    document.body.appendChild(messageEl);

    setTimeout(() => {
        messageEl.style.opacity = '0';
        messageEl.style.transform = 'translateX(-50%) translateY(-20px)';
        setTimeout(() => messageEl.remove(), 300);
    }, 3000);
}

// 检查登录状态
async function checkLoginStatus() {
    try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        
        if (data.success && data.user) {
            updateUserUI(data.user);
        }
    } catch (error) {
        console.error('检查登录状态失败:', error);
    }
}

// 更新用户UI
function updateUserUI(user) {
    const userSection = document.getElementById('userSection');
    if (!userSection) return;

    userSection.innerHTML = `
        <div class="user-menu">
            <span style="cursor: pointer;">👤 ${user.username}</span>
            <div class="user-dropdown">
                <a href="/orders">我的订单</a>
                <a href="#" onclick="logout(); return false;">退出登录</a>
            </div>
        </div>
    `;

    // 更新购物车数量
    updateCartCount();
}

// 更新购物车数量
async function updateCartCount() {
    try {
        const res = await fetch('/api/cart/count');
        const data = await res.json();
        
        if (data.success) {
            const cartCountEl = document.getElementById('cartCount');
            if (cartCountEl) {
                if (data.count > 0) {
                    cartCountEl.textContent = data.count > 99 ? '99+' : data.count;
                    cartCountEl.style.display = 'block';
                } else {
                    cartCountEl.style.display = 'none';
                }
            }
        }
    } catch (error) {
        console.error('获取购物车数量失败:', error);
    }
}

// 退出登录
async function logout() {
    try {
        const res = await fetch('/api/auth/logout', {
            method: 'POST'
        });
        
        const data = await res.json();
        
        if (data.success) {
            showMessage('退出成功', 'success');
            setTimeout(() => {
                location.href = '/';
            }, 500);
        }
    } catch (error) {
        showMessage('退出失败', 'error');
    }
}

// 渲染分页
function renderPagination(current, total, callback) {
    const paginationEl = document.getElementById('pagination');
    if (!paginationEl) return;

    if (total <= 1) {
        paginationEl.innerHTML = '';
        return;
    }

    let html = `
        <button class="page-btn" onclick="(${callback})(${current - 1})" ${current === 1 ? 'disabled' : ''}>上一页</button>
    `;

    for (let i = 1; i <= total; i++) {
        if (i === 1 || i === total || (i >= current - 2 && i <= current + 2)) {
            html += `<button class="page-btn ${i === current ? 'active' : ''}" onclick="(${callback})(${i})">${i}</button>`;
        } else if (i === current - 3 || i === current + 3) {
            html += `<span>...</span>`;
        }
    }

    html += `<button class="page-btn" onclick="(${callback})(${current + 1})" ${current === total ? 'disabled' : ''}>下一页</button>`;
    paginationEl.innerHTML = html;
}

// 格式化价格
function formatPrice(price) {
    return '¥' + parseFloat(price).toFixed(2);
}

// 格式化日期
function formatDate(dateString) {
    return new Date(dateString).toLocaleString('zh-CN');
}

// 防抖函数
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// 节流函数
function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// 验证邮箱格式
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// 验证手机号格式
function isValidPhone(phone) {
    return /^1[3-9]\d{9}$/.test(phone);
}

// 本地存储封装
const storage = {
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            console.error('LocalStorage set error:', e);
        }
    },
    get(key, defaultValue = null) {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : defaultValue;
        } catch (e) {
            console.error('LocalStorage get error:', e);
            return defaultValue;
        }
    },
    remove(key) {
        try {
            localStorage.removeItem(key);
        } catch (e) {
            console.error('LocalStorage remove error:', e);
        }
    }
};

// 初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        checkLoginStatus();
    });
} else {
    checkLoginStatus();
}
