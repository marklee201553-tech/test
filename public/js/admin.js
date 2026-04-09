// 检查管理员登录状态
async function checkAdminAuth() {
    try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        
        if (!data.success || !data.user || data.user.role !== 'admin') {
            showMessage('请先登录管理员账号', 'error');
            setTimeout(() => {
                location.href = '/admin/login';
            }, 1000);
            return false;
        }
        return true;
    } catch (error) {
        showMessage('验证失败', 'error');
        setTimeout(() => {
            location.href = '/admin/login';
        }, 1000);
        return false;
    }
}

// 管理员退出登录
async function logout() {
    try {
        const res = await fetch('/api/auth/logout', {
            method: 'POST'
        });
        
        const data = await res.json();
        
        if (data.success) {
            showMessage('退出成功', 'success');
            setTimeout(() => {
                location.href = '/admin/login';
            }, 500);
        }
    } catch (error) {
        showMessage('退出失败', 'error');
    }
}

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
        messageEl.style.transform = 'translateX(100%)';
        setTimeout(() => messageEl.remove(), 300);
    }, 3000);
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
        <button class="page-btn" onclick="${callback.name}(${current - 1})" ${current === 1 ? 'disabled' : ''}>上一页</button>
    `;

    for (let i = 1; i <= total; i++) {
        if (i === 1 || i === total || (i >= current - 2 && i <= current + 2)) {
            html += `<button class="page-btn ${i === current ? 'active' : ''}" onclick="${callback.name}(${i})">${i}</button>`;
        } else if (i === current - 3 || i === current + 3) {
            html += `<span>...</span>`;
        }
    }

    html += `<button class="page-btn" onclick="${callback.name}(${current + 1})" ${current === total ? 'disabled' : ''}>下一页</button>`;
    paginationEl.innerHTML = html;
}

// 通用弹窗控制
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

// 格式化日期
function formatDate(dateString) {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('zh-CN');
}

// 格式化金额
function formatMoney(amount) {
    return '¥' + parseFloat(amount || 0).toFixed(2);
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

// 确认对话框
function confirmDialog(message) {
    return new Promise((resolve) => {
        if (confirm(message)) {
            resolve(true);
        } else {
            resolve(false);
        }
    });
}

// 表格数据导出为CSV
function exportToCSV(data, filename) {
    const csvContent = convertToCSV(data);
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

// 转换为CSV格式
function convertToCSV(data) {
    if (!data || data.length === 0) return '';
    
    const headers = Object.keys(data[0]);
    const rows = data.map(row => 
        headers.map(header => {
            const value = row[header];
            // 处理包含逗号或引号的值
            if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
                return `"${value.replace(/"/g, '""')}"`;
            }
            return value;
        }).join(',')
    );
    
    return [headers.join(','), ...rows].join('\n');
}

// 图片上传预览
function previewImage(input, previewId) {
    const preview = document.getElementById(previewId);
    if (!preview) return;

    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            preview.src = e.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(input.files[0]);
    }
}

// 表单验证
function validateForm(formId, rules) {
    const form = document.getElementById(formId);
    if (!form) return false;

    const errors = [];
    
    for (const [field, rule] of Object.entries(rules)) {
        const input = form.querySelector(`[name="${field}"], #${field}`);
        if (!input) continue;

        const value = input.value.trim();
        
        if (rule.required && !value) {
            errors.push(rule.message || `${field}不能为空`);
            continue;
        }

        if (value && rule.minLength && value.length < rule.minLength) {
            errors.push(rule.message || `${field}长度不能少于${rule.minLength}位`);
        }

        if (value && rule.pattern && !rule.pattern.test(value)) {
            errors.push(rule.message || `${field}格式不正确`);
        }
    }

    if (errors.length > 0) {
        showMessage(errors[0], 'error');
        return false;
    }

    return true;
}

// 初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        // 自动检查管理员权限（除了登录页面）
        if (!window.location.pathname.includes('/admin/login')) {
            checkAdminAuth();
        }
    });
}
