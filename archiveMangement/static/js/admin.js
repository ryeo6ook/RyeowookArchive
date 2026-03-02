// 自定义 UI 组件
function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = 'position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 10000; display: flex; flex-direction: column; gap: 10px; pointer-events: none;';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const colors = {
        success: { bg: '#f0fdf4', text: '#15803d', border: '#bbf7d0' },
        error: { bg: '#fef2f2', text: '#b91c1c', border: '#fecaca' },
        warning: { bg: '#fffbeb', text: '#c2410c', border: '#fde68a' },
        info: { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' }
    };
    const color = colors[type] || colors.info;

    toast.style.cssText = `
        background-color: ${color.bg};
        color: ${color.text};
        border: 1px solid ${color.border};
        padding: 12px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
        font-size: 14px;
        font-weight: 500;
        opacity: 0;
        transform: translateY(-20px);
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        display: flex;
        align-items: center;
        gap: 8px;
    `;

    let icon = '';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '❌';
    if (type === 'warning') icon = '⚠️';
    if (type === 'info') icon = 'ℹ️';

    toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
    }, 10);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-20px)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function customConfirm(message) {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); z-index: 10001; display: flex; justify-content: center; align-items: center; backdrop-filter: blur(2px);';

        const dialog = document.createElement('div');
        dialog.style.cssText = 'background: white; padding: 24px; border-radius: 12px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); max-width: 400px; width: 90%; text-align: center; transform: scale(0.95); opacity: 0; transition: all 0.2s ease;';

        dialog.innerHTML = `
            <div style="font-size: 18px; margin-bottom: 16px; color: #333; font-weight: bold;">确认操作</div>
            <div style="font-size: 15px; margin-bottom: 24px; color: #666; line-height: 1.5;">${message}</div>
            <div style="display: flex; justify-content: center; gap: 12px;">
                <button id="confirm-cancel" class="btn" style="background: #f8f9fa; color: #333; border: 1px solid #ddd; margin: 0;">取消</button>
                <button id="confirm-ok" class="btn btn-danger" style="margin: 0;">确定</button>
            </div>
        `;

        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        requestAnimationFrame(() => {
            dialog.style.transform = 'scale(1)';
            dialog.style.opacity = '1';
        });

        const close = (result) => {
            dialog.style.transform = 'scale(0.95)';
            dialog.style.opacity = '0';
            setTimeout(() => overlay.remove(), 200);
            resolve(result);
        };

        overlay.querySelector('#confirm-cancel').onclick = () => close(false);
        overlay.querySelector('#confirm-ok').onclick = () => close(true);
    });
}

// 权限检查辅助函数
function checkPermission() {
    // 允许 admin 和 fan
    if (typeof CURRENT_ROLE !== 'undefined' && (CURRENT_ROLE === 'admin' || CURRENT_ROLE === 'fan')) {
        return true;
    }
    if (typeof CURRENT_ROLE !== 'undefined' && CURRENT_ROLE === 'user') {
        showToast('权限不足：访客模式无法执行修改操作', 'error');
        return false;
    }
    // For undefined or other roles, deny permission implicitly.
    return false;
}

// 数据结构
let db = {
    days: [],
    topics: [],
    themes: [],
    avatars: [],
    members: [],
    avatarThemes: [],
    bgm: [],
    lyrics: [],
    lyricStyles: []
};

let tags = [];
let imageHostConfig = { prefix: '', enabled: true };

// 全局状态变量
const paginationState = {
    records: { currentPage: 1, pageSize: 10, totalItems: 0 },
    topics: { currentPage: 1, pageSize: 10, totalItems: 0 },
    topicRecords: { currentPage: 1, pageSize: 10, totalItems: 0 },
    days: { currentPage: 1, pageSize: 10, totalItems: 0 },
    bgm: { currentPage: 1, pageSize: 10, totalItems: 0 },
    lyrics: { currentPage: 1, pageSize: 10, totalItems: 0 },
    lyricStyles: { currentPage: 1, pageSize: 10, totalItems: 0 },
    fanRecords: { currentPage: 1, pageSize: 10, totalItems: 0 }
};

const currentRecordFilter = { date: '', month: '' };
const currentDayFilter = { month: '' };
const currentTopicRecordFilter = { topicId: '' };

// ========== UI 控制与初始化 ==========

let currentFullscreenTargetId = null;

function insertSyntax(textareaId, template) {
    const textarea = document.getElementById(textareaId);
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;

    textarea.value = text.substring(0, start) + template + text.substring(end);

    textarea.focus();
    
    // 智能选中占位符（如果存在）
    const placeholderRegex = /\[(显示文本|内容|ID|BV号|标签)\]/;
    const match = template.match(placeholderRegex);
    if (match) {
        const matchIndex = template.indexOf(match[0]);
        textarea.selectionStart = start + matchIndex;
        textarea.selectionEnd = start + matchIndex + match[0].length;
    } else {
        textarea.selectionStart = textarea.selectionEnd = start + template.length;
    }

    textarea.dispatchEvent(new Event('input', { bubbles: true }));
}

function openFullscreenEditor(targetId) {
    const targetTextarea = document.getElementById(targetId);
    if (!targetTextarea) return;

    currentFullscreenTargetId = targetId;
    const fullscreenTextarea = document.getElementById('fullscreen-textarea');
    fullscreenTextarea.value = targetTextarea.value;

    // 复制工具栏
    const targetToolbar = targetTextarea.parentElement.querySelector('.editor-toolbar');
    const fullscreenToolbar = document.getElementById('fullscreen-toolbar');

    if (targetToolbar && fullscreenToolbar) {
        fullscreenToolbar.innerHTML = targetToolbar.innerHTML;

        // 移除全屏触发按钮
        const fullscreenBtn = fullscreenToolbar.querySelector('.btn-fullscreen-trigger');
        if (fullscreenBtn) fullscreenBtn.remove();

        // 修改按钮点击事件的目标 ID
        const buttons = fullscreenToolbar.querySelectorAll('button');
        buttons.forEach(btn => {
            const onclick = btn.getAttribute('onclick');
            if (onclick && onclick.includes('insertSyntax')) {
                // 替换第一个参数为 'fullscreen-textarea'
                // 假设调用格式为 insertSyntax('targetId', ...)
                const newOnclick = onclick.replace(/insertSyntax\s*\(\s*'[^']+'/, "insertSyntax('fullscreen-textarea'");
                btn.setAttribute('onclick', newOnclick);
            }
        });
    }

    document.getElementById('fullscreen-editor-modal').style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeFullscreenEditor(save) {
    if (save && currentFullscreenTargetId) {
        const targetTextarea = document.getElementById(currentFullscreenTargetId);
        const fullscreenTextarea = document.getElementById('fullscreen-textarea');
        if (targetTextarea) {
            targetTextarea.value = fullscreenTextarea.value;
            targetTextarea.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }

    document.getElementById('fullscreen-editor-modal').style.display = 'none';
    document.body.style.overflow = 'auto';
    currentFullscreenTargetId = null;
}

function toggleCollapse(headerElement) {
    const section = headerElement.parentElement;
    section.classList.toggle('active');
}

function showForm(type) {
    const container = document.getElementById(`form-container-${type}`);
    const btn = document.getElementById(`btn-add-${type}`);
    if (container) container.style.display = 'block';
    if (btn) btn.style.display = 'none';
}

function hideForm(type) {
    const container = document.getElementById(`form-container-${type}`);
    const btn = document.getElementById(`btn-add-${type}`);
    if (container) container.style.display = 'none';
    if (btn) btn.style.display = 'inline-flex';
}

function showTab(tabId) {
    document.querySelectorAll('.card').forEach(c => {
        c.style.display = 'none';
        c.classList.remove('active');
    });
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    const tab = document.getElementById(tabId);
    if (tab) {
        tab.style.display = 'block';
        tab.classList.add('active');
    }

    const navItems = document.querySelectorAll(`.nav-item[onclick*="'${tabId}'"]`);
    navItems.forEach(item => item.classList.add('active'));

    if (tabId === 'tab-data-local' && typeof updateDataStats === 'function') {
        updateDataStats();
    }
    if (tabId === 'tab-topic-record') {
        if (typeof updateTopicSelect === 'function') updateTopicSelect();
        if (typeof displayTopicRecords === 'function') displayTopicRecords();
    }
    if (tabId === 'tab-users') {
        if (typeof renderUserList === 'function') renderUserList();
    }
}

window.mobileShowTab = function (tabId) {
    showTab(tabId);
    const overlay = document.getElementById('mobile-menu-overlay');
    if (overlay) overlay.style.display = 'none';
    document.body.style.overflow = 'auto';
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

// ========== 头像管理功能 ==========
async function saveAvatar() {
    const name = document.getElementById('avatar-name').value.trim();
    const url = document.getElementById('avatar-url').value.trim();

    if (!name) return showToast("请输入头像名称", "warning");
    if (!url) return showToast("请输入头像URL", "warning");

    const editingIndex = document.getElementById('avatar-editing-index').value;
    const avatarData = { name: name, url: url };

    if (editingIndex !== '') {
        const existingAvatar = db.avatars[parseInt(editingIndex)];
        if (existingAvatar && existingAvatar.id) {
            avatarData.id = existingAvatar.id;
        }
    }

    try {
        updateSupabaseStatus('正在保存头像...', '#e6a23c');
        const savedData = await dataAdapter.saveAvatar(avatarData);
        if (editingIndex !== '') {
            db.avatars[parseInt(editingIndex)] = savedData;
        } else {
            db.avatars.push(savedData);
        }
        syncLocalCache();
        cancelEditAvatar();
        showToast(editingIndex !== '' ? "头像已更新" : "头像已添加", "success");
    } catch (e) {
        showToast("保存头像失败: " + e.message, "error");
        console.error(e);
    }
}

function editAvatar(index) {
    const avatar = db.avatars[index];
    if (!avatar) return;

    showForm('avatar');
    document.getElementById('avatar-editing-indicator').style.display = 'inline-block';
    document.getElementById('avatar-editing-index').value = index;

    document.getElementById('avatar-name').value = avatar.name || '';
    document.getElementById('avatar-url').value = avatar.url || '';
    document.getElementById('avatar-preview').style.backgroundImage = `url('${avatar.url}')`;

    showTab('tab-avatar');
}

function cancelEditAvatar() {
    hideForm('avatar');
    document.getElementById('avatar-editing-indicator').style.display = 'none';
    document.getElementById('avatar-editing-index').value = '';

    document.getElementById('avatar-name').value = '';
    document.getElementById('avatar-url').value = '';
    document.getElementById('avatar-preview').style.backgroundImage = 'none';
}

async function deleteAvatar(index) {
    if (!(await customConfirm("确定删除该头像吗？(将尝试同步删除R2云端图片)"))) return;

    const avatar = db.avatars[index];
    if (!avatar) return;

    try {
        updateSupabaseStatus('正在删除头像...', '#e6a23c');
        if (avatar.id) {
            await dataAdapter.deleteAvatar(avatar.id);
        }
        if (avatar.url) {
            await deleteFromR2(avatar.url);
        }
        db.avatars.splice(index, 1);
        syncLocalCache();
        showToast("头像已删除", "success");
    } catch (e) {
        showToast("删除头像失败: " + e.message, "error");
        console.error(e);
    }
}

function refreshUI() {
    console.log('刷新UI，当前数据：', db);
    const sortedTopics = [...db.topics].sort((a, b) => (a.order || 0) - (b.order || 0));
    const sortedThemes = [...(db.themes || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
    const sortedAvatarThemes = [...(db.avatarThemes || [])].sort((a, b) => (a.order || 0) - (b.order || 0));

    if (typeof filterDays === 'function') filterDays();
    if (typeof filterTopics === 'function') filterTopics();

    const tableThemes = document.getElementById('table-themes');
    if (tableThemes) {
        if (!db.themes) db.themes = [];
        tableThemes.innerHTML = `<tr><th>主题名称</th><th>排序</th><th>操作</th></tr>` +
            sortedThemes.map((theme, index) => {
                const originalIndex = index;
                return `<tr>
                    <td>${theme.name || '未命名主题'}</td>
                    <td>${theme.order || 0}</td>
                    <td>
                        <button class="btn btn-edit" onclick="editTheme(${originalIndex})">编辑</button>
                        <button class="btn btn-danger" onclick="deleteTheme(${originalIndex})">删除</button>
                    </td>
                </tr>`;
            }).join('');
    }

    if (typeof filterRecords === 'function') filterRecords();
    if (typeof updateTopicSelect === 'function') updateTopicSelect();
    if (typeof updateTopicFilterSelect === 'function') updateTopicFilterSelect();
    if (typeof filterTopicRecords === 'function') filterTopicRecords();
    if (typeof renderFanRecordsList === 'function') renderFanRecordsList();
    if (typeof renderAvatarList === 'function') renderAvatarList();
    if (document.getElementById('tab-data-local') &&
        document.getElementById('tab-data-local').classList.contains('active') &&
        typeof updateDataStats === 'function') {
        updateDataStats();
    }
    if (typeof renderTagCheckboxes === 'function') renderTagCheckboxes();
    if (typeof renderMembersList === 'function') renderMembersList();
    if (typeof renderBgmList === 'function') renderBgmList();
    if (typeof renderLyricsList === 'function') renderLyricsList();
    if (typeof renderLyricStylesList === 'function') renderLyricStylesList();
    console.log('UI刷新完成');
}

function renderAvatarList() {
    const container = document.getElementById('avatars-grid');
    if (!container) return;
    if (!db.avatars) db.avatars = [];

    if (db.avatars.length === 0) {
        container.innerHTML = '<p style="color:#999; text-align:center; padding:20px; grid-column: 1/-1;">暂无头像，请添加</p>';
        return;
    }

    let html = '';
    db.avatars.forEach((avatar, index) => {
        html += `
            <div style="background: white; border-radius: 12px; padding: 15px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                <div style="width: 100%; aspect-ratio: 1/1; border-radius: 50%; overflow: hidden; margin-bottom: 10px; background: #f0f0f0;">
                    <img src="${avatar.url}" alt="${avatar.name}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.style.display='none';this.parentElement.style.background='#f0f0f0';this.parentElement.innerHTML='❌'">
                </div>
                <div style="font-weight: bold; margin-bottom: 5px; text-align: center;">${avatar.name}</div>
                <div style="display: flex; gap: 5px; justify-content: center;">
                    <button class="btn btn-edit" onclick="editAvatar(${index})" style="padding: 5px 10px; font-size: 12px;">编辑</button>
                    <button class="btn btn-danger" onclick="deleteAvatar(${index})" style="padding: 5px 10px; font-size: 12px;">删除</button>
                </div>
            </div>
        `;
    });
    container.innerHTML = html;
}

document.addEventListener('input', function (e) {
    if (e.target.id === 'avatar-url') {
        const url = e.target.value.trim();
        const preview = document.getElementById('avatar-preview');
        if (url) {
            preview.style.backgroundImage = `url('${url}')`;
        } else {
            preview.style.backgroundImage = 'none';
        }
    }
});

document.addEventListener('input', function (e) {
    if (e.target.id === 'day-cover') {
        const url = e.target.value.trim();
        let preview = document.getElementById('day-cover-preview');
        if (!preview) {
            const input = e.target;
            preview = document.createElement('div');
            preview.id = 'day-cover-preview';
            preview.style.cssText = 'width: 100px; height: 100px; border: 1px dashed #ccc; border-radius: 8px; margin-top: 10px; background-size: cover; background-position: center;';
            input.parentNode.insertBefore(preview, input.nextSibling);
        }
        if (url) {
            preview.style.backgroundImage = `url('${url}')`;
            preview.style.display = 'block';
        } else {
            preview.style.backgroundImage = 'none';
            preview.style.display = 'none';
        }
    }
});

document.addEventListener('input', function (e) {
    if (e.target.closest('#rec-images') && e.target.type === 'text') {
        const url = e.target.value.trim();
        const inputGroup = e.target.closest('.media-input-group');
        if (inputGroup) {
            let preview = inputGroup.querySelector('.image-preview');
            if (!preview) {
                preview = document.createElement('div');
                preview.className = 'image-preview';
                preview.style.cssText = 'width: 60px; height: 60px; border: 1px dashed #ccc; border-radius: 4px; margin-left: 10px; background-size: cover; background-position: center;';
                inputGroup.appendChild(preview);
            }
            if (url) {
                preview.style.backgroundImage = `url('${url}')`;
                preview.style.display = 'block';
            } else {
                preview.style.backgroundImage = 'none';
                preview.style.display = 'none';
            }
        }
    }
});

document.addEventListener('input', function (e) {
    if (e.target.closest('#topic-rec-images') && e.target.type === 'text') {
        const url = e.target.value.trim();
        const inputGroup = e.target.closest('.media-input-group');
        if (inputGroup) {
            let preview = inputGroup.querySelector('.image-preview');
            if (!preview) {
                preview = document.createElement('div');
                preview.className = 'image-preview';
                preview.style.cssText = 'width: 60px; height: 60px; border: 1px dashed #ccc; border-radius: 4px; margin-left: 10px; background-size: cover; background-position: center;';
                inputGroup.appendChild(preview);
            }
            if (url) {
                preview.style.backgroundImage = `url('${url}')`;
                preview.style.display = 'block';
            } else {
                preview.style.backgroundImage = 'none';
                preview.style.display = 'none';
            }
        }
    }
});

let dataAdapter = null;
const WORKER_ENDPOINT = 'https://work.ryeo6ook.cc.cd/';

function initDataAdapter() {
    if (typeof window.SupabaseAdapter !== 'undefined' && typeof ENV_SUPABASE_CONFIG !== 'undefined') {
        if (ENV_SUPABASE_CONFIG.url && ENV_SUPABASE_CONFIG.key) {
            dataAdapter = new window.SupabaseAdapter(ENV_SUPABASE_CONFIG.url, ENV_SUPABASE_CONFIG.key);
            console.log('DataAdapter (Supabase) 初始化成功');
            return true;
        } else {
            console.warn('Supabase 配置不完整，无法初始化 DataAdapter');
            return false;
        }
    } else {
        console.error('SupabaseAdapter 类未定义');
        return false;
    }
}

async function loadAllData(force = false) {
    if (!dataAdapter) {
        if (!initDataAdapter()) return;
    }

    updateSupabaseStatus('正在检查更新...', '#e6a23c');

    try {
        // 调用 DataAdapter 加载数据 (内部已实现基于服务端时间戳的智能缓存)
        const data = await dataAdapter.loadAllData(force);
        console.log('数据加载完成:', data);

        db = data;
        if (!db.days) db.days = [];
        if (!db.topics) db.topics = [];
        if (!db.themes) db.themes = [];
        if (!db.avatars) db.avatars = [];
        if (!db.members) db.members = [];
        if (!db.bgm) db.bgm = [];
        if (!db.lyrics) db.lyrics = [];
        if (!db.lyricStyles) db.lyricStyles = [];

        refreshUI();
        updateSupabaseStatus('🟢 数据已就绪', '#28a745');

        // 更新显示最后更新时间
        try {
            if (dataAdapter) {
                const lastTime = await dataAdapter.getLastUpdateTime();
                const timeEl = document.getElementById('db-last-update-time');
                if (timeEl) {
                    if (lastTime) {
                        const date = new Date(lastTime);
                        if (!isNaN(date.getTime())) {
                            timeEl.innerText = date.toLocaleString('zh-CN', { hour12: false });
                        } else {
                            timeEl.innerText = lastTime;
                        }
                    } else {
                        timeEl.innerText = '未知';
                    }
                }
            }
        } catch (timeErr) {
            console.warn('获取最后更新时间失败', timeErr);
        }

        if (force) showToast('✅ 已强制刷新数据', 'success');
    } catch (e) {
        console.error('数据加载失败:', e);
        updateSupabaseStatus('❌ 加载失败: ' + e.message, '#dc3545');
        if (force) showToast('❌ 刷新失败: ' + e.message, 'error');
    }
}

async function reloadData() {
    await loadAllData(true);
}

function updateSupabaseStatus(text, color) {
    const el = document.getElementById('supabase-status-indicator');
    if (el) {
        el.innerText = text;
        el.style.color = color;
        el.style.opacity = '0.5';
        setTimeout(() => el.style.opacity = '1', 50);
    }
}

async function deleteFromR2(fileUrl) {
    if (!fileUrl) return;
    if (!fileUrl.includes('ryeo6ook') && !fileUrl.includes('workers.dev')) return;

    const filename = fileUrl.split('/').pop().split('?')[0];
    if (!filename) return;

    const password = typeof ENV_R2_PASSWORD !== 'undefined' ? ENV_R2_PASSWORD : '';
    if (!password) {
        console.warn('未找到R2密码，无法删除云端图片:', filename);
        return;
    }

    const deleteUrl = WORKER_ENDPOINT + filename;
    try {
        const res = await fetch(deleteUrl, {
            method: 'DELETE',
            headers: { 'Authorization': 'Bearer ' + password }
        });
        const data = await res.json();
        console.log(`R2文件 ${filename} 删除结果:`, data);
    } catch (e) {
        console.error('R2删除请求错误:', e);
    }
}

let r2SelectedFiles = [];
if (document.getElementById('r2-dateInput')) {
    document.getElementById('r2-dateInput').valueAsDate = new Date();
}

function handleR2Preview(input) {
    const container = document.getElementById('r2-previewContainer');
    const files = Array.from(input.files);

    files.forEach((file) => {
        const imgUrl = URL.createObjectURL(file);
        const index = r2SelectedFiles.length;

        const div = document.createElement('div');
        div.className = 'preview-item';
        div.id = 'r2-prev-' + index;
        div.style.cssText = "position:relative; width:80px; height:80px; border:1px solid #eee; border-radius:4px; overflow:hidden;";

        div.innerHTML = `
            <img src="${imgUrl}" style="width:100%; height:100%; object-fit:cover;" 
                 onerror="this.src='https://via.placeholder.com/80?text=Error'">
            <div onclick="removeR2File(${index})" style="position:absolute; top:0; right:0; background:rgba(255,0,0,0.7); color:white; width:18px; height:18px; font-size:12px; display:flex; align-items:center; justify-content:center; cursor:pointer;">×</div>
        `;

        container.appendChild(div);
        r2SelectedFiles.push({ file: file, uploaded: false, localUrl: imgUrl });
    });
    input.value = "";
}

function removeR2File(index) {
    r2SelectedFiles[index] = null;
    document.getElementById('r2-prev-' + index).style.display = 'none';
}

async function batchUploadR2() {
    if (!checkPermission()) return;
    const password = typeof ENV_R2_PASSWORD !== 'undefined' ? ENV_R2_PASSWORD : '';
    const category = document.getElementById('r2-category').value;
    const date = document.getElementById('r2-dateInput').value.replace(/-/g, '').slice(2);
    const btn = document.getElementById('r2-upBtn');

    const activeFiles = r2SelectedFiles.filter(f => f !== null && !f.uploaded);
    if (!password) return showToast('无法获取上传凭证，请确保以管理员或Fan身份登录', 'warning');
    if (activeFiles.length === 0) return showToast('请先选择图片', 'warning');

    btn.disabled = true;
    document.getElementById('r2-progress-container').style.display = 'block';

    let successLinks = [];
    let count = 0;

    for (let i = 0; i < r2SelectedFiles.length; i++) {
        const item = r2SelectedFiles[i];
        if (item === null || item.uploaded) continue;

        const formData = new FormData();
        formData.append('file', item.file);
        formData.append('category', category);
        formData.append('dateStr', date);
        formData.append('password', password);

        try {
            const res = await fetch(WORKER_ENDPOINT, { method: 'POST', body: formData });
            const data = await res.json();

            if (res.ok) {
                item.uploaded = true;
                successLinks.push(data.url);
                const prevEl = document.getElementById('r2-prev-' + i);
                if (prevEl) {
                    prevEl.style.border = '2px solid #28a745';
                    const deleteBtn = prevEl.querySelector('div');
                    if (deleteBtn) deleteBtn.style.display = 'none';
                }
                document.getElementById('r2-allLinks').value = successLinks.join('\n');
                document.getElementById('r2-copyArea').style.display = 'block';
            } else {
                showToast('上传中断: ' + (data.error || '密码可能错误'), 'error');
                break;
            }
        } catch (e) {
            showToast('网络错误，请确保 Worker 已开启 CORS 跨域允许', 'error');
            console.error(e);
            break;
        }

        count++;
        document.getElementById('r2-progress-bar').style.width = (count / activeFiles.length * 100) + '%';
    }

    btn.disabled = false;
}

function resetR2Form() {
    const currentPassword = document.getElementById('r2-password').value;
    const saveChecked = document.getElementById('r2-save-password').checked;

    r2SelectedFiles = [];
    document.getElementById('r2-previewContainer').innerHTML = '';
    document.getElementById('r2-allLinks').value = '';
    document.getElementById('r2-copyArea').style.display = 'none';
    document.getElementById('r2-progress-container').style.display = 'none';

    document.getElementById('r2-password').value = currentPassword;
    document.getElementById('r2-save-password').checked = saveChecked;
}

function copyR2Links() {
    const area = document.getElementById('r2-allLinks');
    if (!area.value) return showToast('没有可复制的链接', 'warning');

    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(area.value)
            .then(() => showToast('所有链接已复制 (Modern API)', 'success'))
            .catch(err => fallbackCopy(area));
    } else {
        fallbackCopy(area);
    }
}

function fallbackCopy(textElement) {
    try {
        textElement.select();
        textElement.setSelectionRange(0, 99999);
        const successful = document.execCommand('copy');
        if (successful) {
            showToast('所有链接已复制 (Fallback)', 'success');
        } else {
            showToast('复制失败，请手动选中后 Ctrl+C', 'error');
        }
    } catch (err) {
        console.error('无法复制', err);
        showToast('浏览器不支持自动复制，请手动操作', 'warning');
    }
}

async function directUploadToR2(inputElement, targetContainerId) {
    if (!checkPermission()) return;

    const files = Array.from(inputElement.files);
    if (files.length === 0) return;

    const password = typeof ENV_R2_PASSWORD !== 'undefined' ? ENV_R2_PASSWORD : '';
    if (!password) {
        showToast('无法获取上传凭证，请确保以管理员或Fan身份登录', 'warning');
        inputElement.value = '';
        return;
    }

    let rawDate = '';
    let statusElId = '';
    let categorySelectId = '';

    if (targetContainerId === 'rec-images') {
        rawDate = document.getElementById('rec-date').value;
        statusElId = 'rec-upload-status';
        categorySelectId = 'rec-r2-category';
    } else if (targetContainerId === 'topic-rec-images') {
        rawDate = document.getElementById('topic-rec-date').value;
        statusElId = 'topic-rec-upload-status';
        categorySelectId = 'topic-rec-r2-category';
    }

    if (!rawDate) {
        rawDate = new Date().toISOString().split('T')[0];
    }

    const dateStr = rawDate.replace(/-/g, '').slice(2);

    let category = 'officialcam';
    const categorySelect = document.getElementById(categorySelectId);
    if (categorySelect && categorySelect.value) {
        category = categorySelect.value;
    } else {
        // Fallback
        if (targetContainerId === 'rec-images') {
            const isFan = document.querySelector('input[name="rec-isFan"]:checked')?.value === 'true';
            category = isFan ? 'fancam' : 'officialcam';
        } else if (targetContainerId === 'topic-rec-images') {
            const isFan = document.querySelector('input[name="topic-rec-isFan"]:checked')?.value === 'true';
            category = isFan ? 'fancam' : 'officialcam';
        }
    }

    const statusEl = document.getElementById(statusElId);

    if (statusEl) {
        statusEl.innerHTML = `<span style="color: #e6a23c;">正在上传 ${files.length} 张图片... 0%</span>`;
    }

    const container = document.getElementById(targetContainerId);
    let successCount = 0;

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append('file', file);
        formData.append('category', category);
        formData.append('dateStr', dateStr);
        formData.append('password', password);

        try {
            const res = await fetch(WORKER_ENDPOINT, { method: 'POST', body: formData });
            const data = await res.json();

            if (res.ok && data.url) {
                const div = document.createElement('div');
                div.className = 'media-input-group';
                div.innerHTML = `<input type="text" placeholder="图片URL" value="${data.url}"> <button class="btn btn-danger" onclick="this.parentElement.remove()">✕</button>`;
                container.appendChild(div);

                const newInputs = div.querySelectorAll('input');
                if (newInputs.length > 0) {
                    setTimeout(() => {
                        newInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
                    }, 100);
                }
                successCount++;
            } else {
                showToast(`文件 ${file.name} 上传失败: ` + (data.error || '未知错误'), 'error');
            }
        } catch (e) {
            console.error('上传出错:', e);
            showToast(`文件 ${file.name} 上传异常`, 'error');
        }

        if (statusEl) {
            statusEl.innerHTML = `<span style="color: #e6a23c;">正在上传 ${files.length} 张图片... ${Math.round(((i + 1) / files.length) * 100)}%</span>`;
        }
    }

    if (statusEl) {
        if (successCount === files.length) {
            statusEl.innerHTML = `<span style="color: #28a745;">✅ 成功上传 ${successCount} 张图片</span>`;
        } else if (successCount > 0) {
            statusEl.innerHTML = `<span style="color: #dc3545;">⚠️ 部分成功，成功上传 ${successCount}/${files.length} 张图片</span>`;
        } else {
            statusEl.innerHTML = `<span style="color: #dc3545;">❌ 上传失败</span>`;
        }
        setTimeout(() => {
            if (statusEl) statusEl.innerHTML = '';
        }, 5000);
    }

    inputElement.value = '';
}

// 页面初始化
function loadTags() {
    const savedTags = localStorage.getItem('ryeowook_tags');
    if (savedTags) {
        try {
            tags = JSON.parse(savedTags);
        } catch (e) {
            tags = [];
        }
    } else {
        tags = [
            { id: 'ins-story', name: 'Ins快拍', badge: 'instagram' },
            { id: 'ins-story', name: 'INS', badge: 'instagram' },
            { id: 'yt-shorts', name: 'YouTube', badge: 'youtube' },
            { id: 'tw-update', name: 'Twitter', badge: 'x' }
        ];
        saveTags();
    }
    renderTagsList();
    renderTagCheckboxes();
}

function saveTags() {
    localStorage.setItem('ryeowook_tags', JSON.stringify(tags));
    renderTagsList();
    renderTagCheckboxes();
}

function addTag() {
    const name = document.getElementById('tag-name').value.trim();
    const badge = document.getElementById('tag-badge').value;
    const isFan = document.getElementById('tag-isFan').value;

    if (!name) {
        showToast('请输入Tag名称', 'warning');
        return;
    }

    tags.push({
        id: 'tag_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: name,
        badge: badge || null,
        isFan: isFan || null
    });

    saveTags();

    document.getElementById('tag-name').value = '';
    document.getElementById('tag-badge').value = '';
    document.getElementById('tag-isFan').value = '';

    showToast('Tag已添加', 'success');
}

async function deleteTag(tagId) {
    if (!(await customConfirm('确定删除该Tag吗？'))) return;
    tags = tags.filter(t => t.id !== tagId);
    saveTags();
    showToast('Tag已删除', 'success');
}

function renderTagsList() {
    const tbody = document.getElementById('tags-table-body');
    if (!tbody) return;

    if (tags.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#999;">暂无Tag，请添加</td></tr>';
        return;
    }

    let html = '';
    tags.forEach(tag => {
        const badgeName = tag.badge ?
            { bubble: 'Bubble', instagram: 'Instagram', youtube: 'YouTube', x: 'X' }[tag.badge] || tag.badge : '无';
        const isFanName = tag.isFan === 'true' ? '饭拍内容' :
            tag.isFan === 'false' ? '官方内容' : '无';
        html += `
            <tr>
                <td>${tag.name}</td>
                <td>${badgeName}</td>
                <td>${isFanName}</td>
                <td>
                    <button class="btn btn-danger" onclick="deleteTag('${tag.id}')">删除</button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function renderTagCheckboxes() {
    const createTagHtml = (className) => {
        if (tags.length === 0) {
            return '<small style="color:#999;">暂无Tag，请在Tag管理中添加</small>';
        }
        return tags.map(tag => `
            <label class="tag-pill" onclick="this.classList.toggle('checked', this.querySelector('input').checked)">
                <input type="checkbox" class="${className}" value="${tag.id}" data-name="${tag.name}" data-badge="${tag.badge || ''}" onchange="this.parentElement.classList.toggle('checked', this.checked)">
                ${tag.name}
            </label>
        `).join('');
    };

    const recordContainer = document.getElementById('record-tags-container');
    if (recordContainer) {
        recordContainer.innerHTML = createTagHtml('record-tag');
    }

    const topicContainer = document.getElementById('topic-record-tags-container');
    if (topicContainer) {
        topicContainer.innerHTML = createTagHtml('topic-record-tag');
    }
}

function getSelectedTags(containerClass) {
    const checkboxes = document.querySelectorAll(containerClass);
    const selected = [];
    checkboxes.forEach(cb => {
        if (cb.checked) {
            selected.push({
                id: cb.value,
                name: cb.dataset.name,
                badge: cb.dataset.badge
            });
        }
    });
    return selected;
}

function applyTagsToTitle(titleInput, tags) {
    if (tags.length === 0) return titleInput;
    const prefix = tags.map(t => `${t.name}`).join('');
    if (titleInput.startsWith(prefix)) return titleInput;
    return prefix + titleInput;
}

function updateDayBadgesFromTags(date, selectedTags) {
    let day = db.days.find(d => d.date === date);
    if (!day) {
        day = { date, badges: {}, cover: '', records: [], order: 0 };
        db.days.push(day);
    }
    selectedTags.forEach(tag => {
        if (tag.badge) {
            day.badges[tag.badge] = true;
        }
    });
}

function updateDataStats() {
    let totalRecords = 0;
    let totalTopicRecords = 0;
    let totalImages = 0;
    let totalVideos = 0;

    if (db.days) {
        db.days.forEach(day => {
            if (day.records) {
                totalRecords += day.records.length;
                day.records.forEach(record => {
                    if (record.media) {
                        record.media.forEach(m => {
                            if (m.type === 'image' || !m.type) totalImages++;
                            if (m.type === 'video') totalVideos++;
                        });
                    }
                });
            }
        });
    }

    if (db.topics) {
        db.topics.forEach(topic => {
            if (topic.records) {
                totalTopicRecords += topic.records.length;
                topic.records.forEach(record => {
                    if (record.media) {
                        record.media.forEach(m => {
                            if (m.type === 'image' || !m.type) totalImages++;
                            if (m.type === 'video') totalVideos++;
                        });
                    }
                });
            }
        });
    }

    const setStat = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    setStat('stat-days', db.days?.length || 0);
    setStat('stat-records', totalRecords);
    setStat('stat-topics', db.topics?.length || 0);
    setStat('stat-topic-records', totalTopicRecords);
    setStat('stat-images', totalImages);
    setStat('stat-videos', totalVideos);
    setStat('stat-themes', (db.themes || []).length || 0);
    setStat('stat-avatars', (db.avatars || []).length || 0);
    setStat('stat-members', (db.members || []).length || 0);
    setStat('stat-bgm', (db.bgm || []).length || 0);
    setStat('stat-lyrics', (db.lyrics || []).length || 0);
}

function addMediaInput(containerId, type) {
    const container = document.getElementById(containerId);
    const div = document.createElement('div');
    div.className = 'media-input-group';
    if (type === 'url') {
        div.innerHTML = `<input type="text" placeholder="图片URL"> <button class="btn btn-danger" onclick="this.parentElement.remove()">✕</button>`;
    } else {
        div.innerHTML = `<input type="text" placeholder="按钮文字" style="flex:1"> <input type="text" placeholder="链接" style="flex:2"> <button class="btn btn-danger" onclick="this.parentElement.remove()">✕</button>`;
    }
    container.appendChild(div);
}

function editDayConfig(date) {
    const day = db.days.find(d => d.date === date);
    if (!day) {
        showToast('未找到该日期的配置', 'warning');
        return;
    }

    showForm('day');
    document.getElementById('day-editing-indicator').style.display = 'inline-block';
    document.getElementById('day-editing-date').value = date;

    // 更新 flatpickr 实例的值
    const dateInput = document.getElementById('day-date');
    if (dateInput._flatpickr) {
        dateInput._flatpickr.setDate(day.date);
    } else {
        dateInput.value = day.date;
    }

    document.getElementById('day-cover').value = day.cover || '';
    // Removed order setting

    document.getElementById('day-b').checked = day.badges?.bubble || false;
    document.getElementById('day-i').checked = day.badges?.instagram || false;
    document.getElementById('day-y').checked = day.badges?.youtube || false;
    document.getElementById('day-x').checked = day.badges?.x || false;

    showTab('tab-day');

    const coverUrl = day.cover || '';
    if (coverUrl) {
        const coverInput = document.getElementById('day-cover');
        coverInput.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
        // 清除预览
        const preview = document.getElementById('day-cover-preview');
        if (preview) {
            preview.style.backgroundImage = 'none';
            preview.style.display = 'none';
        }
    }

    document.querySelector('#tab-day .form-group').scrollIntoView({ behavior: 'smooth' });
}

function cancelEditDay() {
    hideForm('day');
    document.getElementById('day-editing-indicator').style.display = 'none';
    document.getElementById('day-editing-date').value = '';
    clearDayForm();
}

function clearDayForm() {
    document.getElementById('day-date').value = '';
    document.getElementById('day-b').checked = false;
    document.getElementById('day-i').checked = false;
    document.getElementById('day-y').checked = false;
    document.getElementById('day-x').checked = false;
    document.getElementById('day-cover').value = '';
    // Removed order reset
}

function clearRecordForm() {
    document.getElementById('rec-date').value = '';
    document.getElementById('rec-time').value = '';
    document.getElementById('rec-title-zh').value = '';
    document.getElementById('rec-title-ko').value = '';
    document.getElementById('rec-order').value = '0';
    document.getElementById('rec-content').value = '';
    document.getElementById('rec-images').innerHTML = '';
    document.getElementById('rec-videos').innerHTML = '';
}

function editRecord(dayIndex, recordId) {
    const day = db.days[dayIndex];
    if (!day || !day.records) return;

    const record = day.records.find(r => r.id === recordId);
    if (!record) return;

    document.getElementById('record-editing-indicator').style.display = 'inline-block';
    document.getElementById('cancel-record-edit').style.display = 'inline-block';

    document.getElementById('rec-editing-id').value = record.id;
    document.getElementById('rec-editing-day-index').value = dayIndex;

    document.getElementById('rec-date').value = day.date;
    document.getElementById('rec-time').value = record.time || '';
    document.getElementById('rec-title-zh').value = record.title?.zh || '';
    document.getElementById('rec-title-ko').value = record.title?.ko || '';
    document.getElementById('rec-order').value = record.order || 0;
    document.getElementById('rec-content').value = record.contentHtml || '';

    if (record.isFan === true) {
        document.getElementById('rec-isFan-true').checked = true;
    } else {
        document.getElementById('rec-isFan-false').checked = true;
    }

    document.getElementById('rec-images').innerHTML = '';
    document.getElementById('rec-videos').innerHTML = '';

    if (record.media && record.media.length) {
        record.media.forEach(item => {
            if (item.type === 'image') {
                addMediaInput('rec-images', 'url');
                const inputs = document.querySelectorAll('#rec-images input');
                if (inputs.length) {
                    inputs[inputs.length - 1].value = item.url || '';
                    setTimeout(() => {
                        inputs[inputs.length - 1].dispatchEvent(new Event('input', { bubbles: true }));
                    }, 100);
                }
            } else if (item.type === 'video') {
                addMediaInput('rec-videos', 'video');
                const groups = document.querySelectorAll('#rec-videos .media-input-group');
                if (groups.length) {
                    const lastGroup = groups[groups.length - 1];
                    const inputs = lastGroup.querySelectorAll('input');
                    if (inputs.length >= 2) {
                        inputs[0].value = item.text || '';
                        inputs[1].value = item.url || '';
                    }
                }
            }
        });
    }

    showTab('tab-record');
}

function cancelEditRecord() {
    document.getElementById('record-editing-indicator').style.display = 'none';
    document.getElementById('cancel-record-edit').style.display = 'none';
    document.getElementById('rec-editing-id').value = '';
    document.getElementById('rec-editing-day-index').value = '';
    clearRecordForm();
}

function collectMedia(imgId, vidId) {
    const media = [];
    document.querySelectorAll(`#${imgId} input`).forEach(i => {
        if (i.value.trim()) {
            media.push({ type: 'image', url: i.value.trim() });
        }
    });
    document.querySelectorAll(`#${vidId} .media-input-group`).forEach(row => {
        const inputs = row.querySelectorAll('input');
        if (inputs.length >= 2 && inputs[1].value.trim()) {
            media.push({
                type: 'video',
                text: inputs[0].value.trim() || '',
                url: inputs[1].value.trim()
            });
        }
    });
    return media;
}

function batchAddImages(containerId, textareaId) {
    const textarea = document.getElementById(textareaId);
    if (!textarea) return;

    const urls = textarea.value.trim().split('\n')
        .map(url => url.trim())
        .filter(url => url && (url.startsWith('http://') || url.startsWith('https://')));

    if (urls.length === 0) {
        showToast('请输入至少一个有效的图片URL', 'warning');
        return;
    }

    const container = document.getElementById(containerId);
    if (!container) return;

    let addedCount = 0;

    urls.forEach(url => {
        if (url) {
            const div = document.createElement('div');
            div.className = 'media-input-group';
            div.innerHTML = `<input type="text" placeholder="图片URL" value="${url.replace(/"/g, '"')}"> <button class="btn btn-danger" onclick="this.parentElement.remove()">✕</button>`;
            container.appendChild(div);
            addedCount++;
        }
    });

    textarea.value = '';
    showToast(`✅ 成功添加 ${addedCount} 张图片`, 'success');
}

function clearBatchInput(textareaId) {
    document.getElementById(textareaId).value = '';
}

function clearBatchAvatarInput() {
    document.getElementById('batch-avatar-urls').value = '';
}

function clearTopicRecordForm() {
    document.getElementById('topic-rec-date').value = '';
    document.getElementById('topic-rec-time').value = '';
    document.getElementById('topic-rec-title-zh').value = '';
    document.getElementById('topic-rec-title-ko').value = '';
    document.getElementById('topic-rec-order').value = '0';
    document.getElementById('topic-rec-desc').value = '';
    const linkInput = document.getElementById('topic-rec-link');
    if (linkInput) linkInput.value = '';
    document.getElementById('topic-rec-images').innerHTML = '';
    document.getElementById('topic-rec-videos').innerHTML = '';
}

function editTopicRecord(topicId, recordId) {
    const topic = db.topics.find(t => t.id === topicId);
    if (!topic || !topic.records) return;

    const record = topic.records.find(r => r.id === recordId);
    if (!record) return;

    document.getElementById('topic-rec-editing-indicator').style.display = 'inline-block';
    document.getElementById('cancel-topic-rec-edit').style.display = 'inline-block';
    document.getElementById('topic-rec-editing-id').value = record.id;
    document.getElementById('topic-rec-editing-topic-id').value = topicId;

    document.getElementById('top-rec-select').value = topicId;
    document.getElementById('topic-rec-date').value = record.date || '';
    document.getElementById('topic-rec-time').value = record.time || '';
    document.getElementById('topic-rec-title-zh').value = record.title?.zh || '';
    document.getElementById('topic-rec-title-ko').value = record.title?.ko || '';
    document.getElementById('topic-rec-order').value = record.order || 0;
    document.getElementById('topic-rec-desc').value = record.description || '';

    document.getElementById('topic-rec-images').innerHTML = '';
    document.getElementById('topic-rec-videos').innerHTML = '';

    if (record.media && record.media.length) {
        record.media.forEach(item => {
            if (item.type === 'image') {
                addMediaInput('topic-rec-images', 'url');
                const inputs = document.querySelectorAll('#topic-rec-images input');
                if (inputs.length) {
                    inputs[inputs.length - 1].value = item.url || '';
                }
            } else if (item.type === 'video') {
                addMediaInput('topic-rec-videos', 'video');
                const groups = document.querySelectorAll('#topic-rec-videos .media-input-group');
                if (groups.length) {
                    const lastGroup = groups[groups.length - 1];
                    const inputs = lastGroup.querySelectorAll('input');
                    if (inputs.length >= 2) {
                        inputs[0].value = item.text || '';
                        inputs[1].value = item.url || '';
                    }
                }
            }
        });
    }

    showTab('tab-topic-record');
}

function clearTopicForm() {
    document.getElementById('top-id').value = '';
    document.getElementById('top-title').value = '';
    document.getElementById('top-color').value = '#0047AB';
    if (pickr) {
        pickr.setColor('#0047AB');
    }
    document.getElementById('top-banner').value = '';
    document.getElementById('top-order').value = '0';
    if(document.getElementById('top-hidden')) document.getElementById('top-hidden').checked = false;
}

function editTopic(index) {
    const topic = db.topics[index];
    if (!topic) return;

    showForm('topic');
    document.getElementById('topic-editing-indicator').style.display = 'inline-block';
    document.getElementById('top-editing-index').value = index;

    document.getElementById('top-id').value = topic.id;
    document.getElementById('top-title').value = topic.title || '';
    document.getElementById('top-color').value = topic.color || '#0047AB';
    if (pickr) {
        pickr.setColor(topic.color || '#0047AB');
    }
    document.getElementById('top-banner').value = topic.banner || '';
    document.getElementById('top-order').value = topic.order || 0;
    if(document.getElementById('top-hidden')) {
        document.getElementById('top-hidden').checked = topic.isHidden || false;
    }

    showTab('tab-topic');
}

function cancelEditTopic() {
    hideForm('topic');
    document.getElementById('topic-editing-indicator').style.display = 'none';
    document.getElementById('top-editing-index').value = '';
    clearTopicForm();
}

function cancelEditTopicRecord() {
    document.getElementById('topic-rec-editing-indicator').style.display = 'none';
    document.getElementById('cancel-topic-rec-edit').style.display = 'none';
    document.getElementById('topic-rec-editing-id').value = '';
    document.getElementById('topic-rec-editing-topic-id').value = '';
    clearTopicRecordForm();
}

function displayAllRecords() {
    filterRecords();
}

function displayTopicRecords() {
    updateTopicFilterSelect();
    filterTopicRecords();
}

function showDayRecords(dayIndex) {
    showTab('tab-record');
}

function updateTopicSelect() {
    const select = document.getElementById('top-rec-select');
    if (!select) return;

    const currentValue = select.value;

    if (!db.topics || db.topics.length === 0) {
        select.innerHTML = '<option value="">请先创建专题</option>';
        return;
    }

    let options = '';
    db.topics.forEach(t => {
        options += `<option value="${t.id}">${t.title || t.id} (排序:${t.order || 0})</option>`;
    });
    select.innerHTML = options;

    if (currentValue) {
        select.value = currentValue;
    }
}

function clearThemeForm() {
    document.getElementById('theme-name').value = '';
    document.getElementById('theme-data').value = '';
    document.getElementById('theme-order').value = '0';
}

function editTheme(index) {
    const theme = db.themes[index];
    if (!theme) return;

    showForm('theme');
    document.getElementById('theme-editing-indicator').style.display = 'inline-block';
    document.getElementById('theme-editing-index').value = index;

    document.getElementById('theme-name').value = theme.name || '';
    document.getElementById('theme-data').value = JSON.stringify(theme.data, null, 2);
    document.getElementById('theme-order').value = theme.order || 0;

    showTab('tab-theme');
}

function cancelEditTheme() {
    hideForm('theme');
    document.getElementById('theme-editing-indicator').style.display = 'none';
    document.getElementById('theme-editing-index').value = '';
    clearThemeForm();
}

function uploadTheme(event) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const themeData = JSON.parse(e.target.result);
            
            // 智能识别：如果上传的是完整的包含 id/name/data 的对象，提取其中的 data
            let dataToFill = themeData;
            if (themeData.data && (themeData.data.css || themeData.data.title || themeData.data.bannerImage)) {
                dataToFill = themeData.data;
            }

            document.getElementById('theme-data').value = JSON.stringify(dataToFill, null, 2);
            
            if (themeData.name) {
                document.getElementById('theme-name').value = themeData.name;
            }
            if (themeData.order !== undefined) {
                document.getElementById('theme-order').value = themeData.order;
            }
            
            showToast("主题数据已加载到表单，请点击保存主题按钮完成添加", 'success');
        } catch (e) {
            showToast("主题文件格式错误", 'error');
        }
    };
    reader.readAsText(event.target.files[0]);
    event.target.value = '';
}

function renderPagination(containerId, paginationType, totalItems, currentPage, pageSize) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const totalPages = Math.ceil(totalItems / pageSize);
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    let paginationHtml = `
        <div class="pagination" style="display: flex; justify-content: center; align-items: center; gap: 10px; margin: 20px 0;">
            <button class="btn btn-warning" onclick="changePage('${paginationType}', ${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}><</button>
            <span style="font-size: 14px; color: #666;">
                ${currentPage} / ${totalPages} (共 ${totalItems} 条)
            </span>
            <button class="btn btn-warning" onclick="changePage('${paginationType}', ${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>></button>
            <div style="display: flex; align-items: center; gap: 5px;">
                <select onchange="changePageSize('${paginationType}', this.value)" style="padding: 3px 8px; border: 1px solid #ddd; border-radius: 4px;">
                    <option value="5" ${pageSize === 5 ? 'selected' : ''}>5</option>
                    <option value="10" ${pageSize === 10 ? 'selected' : ''}>10</option>
                    <option value="20" ${pageSize === 20 ? 'selected' : ''}>20</option>
                    <option value="50" ${pageSize === 50 ? 'selected' : ''}>50</option>
                </select>
            </div>
        </div>
    `;

    container.innerHTML = paginationHtml;
}

function changePage(paginationType, newPage) {
    const pagination = paginationState[paginationType];
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);

    if (newPage < 1 || newPage > totalPages) return;

    pagination.currentPage = newPage;

    switch (paginationType) {
        case 'records': filterRecords(); break;
        case 'topics': filterTopics(); break;
        case 'topicRecords': filterTopicRecords(); break;
        case 'days': filterDays(); break;
        case 'bgm': renderBgmList(); break;
        case 'lyrics': renderLyricsList(); break;
        case 'lyricStyles': renderLyricStylesList(); break;
        case 'fanRecords': renderFanDailyRecords(); break;
        case 'fanTopicRecords': renderFanTopicRecords(); break;
    }
}

function changePageSize(paginationType, newSize) {
    const pagination = paginationState[paginationType];
    const newPageSize = parseInt(newSize);

    if (newPageSize !== pagination.pageSize) {
        pagination.pageSize = newPageSize;
        pagination.currentPage = 1;

        switch (paginationType) {
            case 'records': filterRecords(); break;
            case 'topics': filterTopics(); break;
            case 'topicRecords': filterTopicRecords(); break;
            case 'days': filterDays(); break;
            case 'bgm': renderBgmList(); break;
            case 'lyrics': renderLyricsList(); break;
            case 'lyricStyles': renderLyricStylesList(); break;
            case 'fanRecords': renderFanDailyRecords(); break;
            case 'fanTopicRecords': renderFanTopicRecords(); break;
        }
    }
}

function resetPagination(paginationType) {
    paginationState[paginationType].currentPage = 1;
}

// 切换“我的记录”中的子Tab
function switchFanRecordTab(tabName) {
    const dailyContainer = document.getElementById('fan-daily-container');
    const topicContainer = document.getElementById('fan-topic-container');
    const btnDaily = document.getElementById('btn-fan-daily');
    const btnTopic = document.getElementById('btn-fan-topic');

    if (!dailyContainer || !topicContainer) return;

    // Reset styles
    const inactiveStyle = "border-radius: 20px; padding: 6px 20px; background: #f8f9fa; color: #666; border: 1px solid #ddd;";
    const activeStyle = "border-radius: 20px; padding: 6px 20px; background: #007bff; color: white; border: 1px solid #007bff;";

    if (tabName === 'daily') {
        dailyContainer.style.display = 'block';
        topicContainer.style.display = 'none';

        btnDaily.classList.add('active');
        btnDaily.style.cssText = activeStyle;

        btnTopic.classList.remove('active');
        btnTopic.style.cssText = inactiveStyle;
    } else {
        dailyContainer.style.display = 'none';
        topicContainer.style.display = 'block';

        btnDaily.classList.remove('active');
        btnDaily.style.cssText = inactiveStyle;

        btnTopic.classList.add('active');
        btnTopic.style.cssText = activeStyle;
    }
}

function renderFanRecordsList() {
    renderFanDailyRecords();
    renderFanTopicRecords();

    // 初始化Tab样式 (如果尚未初始化)
    const btnDaily = document.getElementById('btn-fan-daily');
    if (btnDaily && !btnDaily.style.background) {
        switchFanRecordTab('daily');
    }
}

function renderFanDailyRecords() {
    const tbody = document.getElementById('fan-records-table-body');
    if (!tbody) return;

    const filterDate = document.getElementById('fan-record-filter-date')?.value || '';
    const filterMonth = document.getElementById('fan-record-filter-month')?.value || '';

    let myRecords = [];

    // 收集普通活动记录
    db.days.forEach((day, dayIndex) => {
        // 应用筛选
        if (filterDate && day.date !== filterDate) return;
        if (filterMonth && (!day.date || !day.date.startsWith(filterMonth))) return;

        if (day.records) {
            day.records.forEach(record => {
                if (String(record.createdBy) === String(CURRENT_USER_ID)) {
                    myRecords.push({
                        dayIndex: dayIndex,
                        date: day.date,
                        time: record.time,
                        titleZh: record.title?.zh || '',
                        record: record
                    });
                }
            });
        }
    });

    // 排序：按日期倒序，时间倒序
    myRecords.sort((a, b) => {
        const dateA = a.date || '';
        const dateB = b.date || '';
        if (dateA !== dateB) return dateB.localeCompare(dateA);

        const timeA = a.time || '';
        const timeB = b.time || '';
        return timeB.localeCompare(timeA);
    });

    // 这里我们复用 fanRecords 的分页状态给 Daily 列表
    const pagination = paginationState.fanRecords;
    pagination.totalItems = myRecords.length;
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);
    if (pagination.currentPage > totalPages && totalPages > 0) pagination.currentPage = totalPages;

    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = Math.min(startIndex + pagination.pageSize, myRecords.length);
    const paginatedItems = myRecords.slice(startIndex, endIndex);

    let html = '';

    if (paginatedItems.length === 0) {
        html = '<tr><td colspan="6" style="text-align:center; color:#999; padding:20px;">您还没有提交过活动记录</td></tr>';
    } else {
        paginatedItems.forEach(item => {
            const typeLabel = '<span style="color:#28a745; font-weight:bold; font-size:12px; padding: 2px 6px; background:#e8f5e9; border-radius:4px;">单日活动</span>';
            const actions = `
                <button class="btn btn-edit" onclick="editRecord(${item.dayIndex}, '${item.record.id}')">编辑</button>
                <button class="btn btn-danger" onclick="deleteRecord(${item.dayIndex}, '${item.record.id}')">删除</button>
                <button class="btn btn-warning" onclick="copyRecordToTopic(${item.dayIndex}, '${item.record.id}')" style="background: #d3f9d8; color: #2b8a3e;">复制</button>
            `;

            let details = item.record.contentHtml ? item.record.contentHtml.replace(/<[^>]*>?/gm, '').trim() : '';
            if (details.length > 100) {
                details = details.substring(0, 100) + '...';
            }

            html += `
                <tr>
                    <td>${typeLabel}</td>
                    <td>${item.date}</td>
                    <td>${item.time || '-'}</td>
                    <td class="text-truncate" style="max-width: 150px;" title="${item.titleZh}">${item.titleZh || '-'}</td>
                    <td class="text-truncate" style="max-width: 200px;" title="${details}">${details || '-'}</td>
                    <td style="white-space: nowrap;">${actions}</td>
                </tr>
            `;
        });
    }

    tbody.innerHTML = html;
    renderPagination('fan-records-pagination', 'fanRecords', pagination.totalItems, pagination.currentPage, pagination.pageSize);
}

function renderFanTopicRecords() {
    const tbody = document.getElementById('fan-topic-records-table-body');
    if (!tbody) return;

    const filterTopicId = document.getElementById('fan-topic-record-filter')?.value || '';

    let myRecords = [];

    // 收集专题活动记录
    db.topics.forEach(topic => {
        if (filterTopicId && topic.id !== filterTopicId) return;

        if (topic.records) {
            topic.records.forEach(record => {
                if (String(record.createdBy) === String(CURRENT_USER_ID)) {
                    myRecords.push({
                        topicId: topic.id,
                        topicTitle: topic.title || topic.id,
                        date: record.date,
                        time: record.time,
                        titleZh: record.title?.zh || '',
                        record: record
                    });
                }
            });
        }
    });

    // 排序：按日期倒序
    myRecords.sort((a, b) => {
        const dateA = a.date || '';
        const dateB = b.date || '';
        return dateB.localeCompare(dateA);
    });

    // 这里我们也许需要一个新的分页状态，但暂时复用 fanRecords，或者创建新的状态
    // 为了避免冲突，我们在 paginationState 中添加一个 fanTopicRecords
    if (!paginationState.fanTopicRecords) {
        paginationState.fanTopicRecords = { currentPage: 1, pageSize: 10, totalItems: 0 };
    }

    const pagination = paginationState.fanTopicRecords;
    pagination.totalItems = myRecords.length;
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);
    if (pagination.currentPage > totalPages && totalPages > 0) pagination.currentPage = totalPages;

    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = Math.min(startIndex + pagination.pageSize, myRecords.length);
    const paginatedItems = myRecords.slice(startIndex, endIndex);

    let html = '';

    if (paginatedItems.length === 0) {
        html = '<tr><td colspan="6" style="text-align:center; color:#999; padding:20px;">您还没有提交过专题活动</td></tr>';
    } else {
        paginatedItems.forEach(item => {
            const typeLabel = '<span style="color:#8a4fff; font-weight:bold; font-size:12px; padding: 2px 6px; background:#f3e5f5; border-radius:4px;">专题活动</span>';
            const actions = `
                <button class="btn btn-edit" onclick="editTopicRecord('${item.topicId}', '${item.record.id}')">编辑</button>
                <button class="btn btn-danger" onclick="deleteTopicRecord('${item.topicId}', '${item.record.id}')">删除</button>
                <button class="btn btn-warning" onclick="copyTopicRecordToTopic('${item.topicId}', '${item.record.id}')" style="background: #d3f9d8; color: #2b8a3e;">复制</button>
            `;
            const dateTime = (item.date || '') + (item.time ? ' ' + item.time : '');

            let details = item.record.description ? item.record.description.replace(/<[^>]*>?/gm, '').trim() : '';
            if (details.length > 100) {
                details = details.substring(0, 100) + '...';
            }

            html += `
                <tr>
                    <td>${typeLabel}</td>
                    <td>${item.topicTitle}</td>
                    <td>${dateTime || '-'}</td>
                    <td class="text-truncate" style="max-width: 150px;" title="${item.titleZh}">${item.titleZh || '-'}</td>
                    <td class="text-truncate" style="max-width: 200px;" title="${details}">${details || '-'}</td>
                    <td style="white-space: nowrap;">${actions}</td>
                </tr>
            `;
        });
    }

    tbody.innerHTML = html;
    renderPagination('fan-topic-records-pagination', 'fanTopicRecords', pagination.totalItems, pagination.currentPage, pagination.pageSize);
}

function filterRecords() {
    const filterDate = document.getElementById('record-filter-date')?.value || '';
    const filterMonth = document.getElementById('record-filter-month')?.value || '';

    if (filterDate !== currentRecordFilter.date || filterMonth !== currentRecordFilter.month) {
        resetPagination('records');
    }

    currentRecordFilter.date = filterDate;
    currentRecordFilter.month = filterMonth;

    const container = document.getElementById('records-list');
    if (!container) return;

    let filteredDays = [];
    let allRecords = [];

    if (filterDate) {
        const day = db.days.find(d => d.date === filterDate);
        if (day && day.records && day.records.length > 0) {
            filteredDays = [day];
            day.records.forEach(record => {
                allRecords.push({
                    day: day,
                    originalDayIndex: db.days.findIndex(d => d.date === day.date),
                    record: record
                });
            });
        }
    } else if (filterMonth) {
        filteredDays = db.days.filter(day => day.date && day.date.startsWith(filterMonth));
        filteredDays.forEach(day => {
            if (day.records && day.records.length > 0) {
                const originalDayIndex = db.days.findIndex(d => d.date === day.date);
                day.records.forEach(record => {
                    allRecords.push({
                        day: day,
                        originalDayIndex: originalDayIndex,
                        record: record
                    });
                });
            }
        });
    } else {
        filteredDays = db.days.filter(day => day.records && day.records.length > 0);
        filteredDays.forEach(day => {
            const originalDayIndex = db.days.findIndex(d => d.date === day.date);
            day.records.forEach(record => {
                allRecords.push({
                    day: day,
                    originalDayIndex: originalDayIndex,
                    record: record
                });
            });
        });
    }

    if (typeof CURRENT_ROLE !== 'undefined' && CURRENT_ROLE === 'fan') {
        if (typeof CURRENT_USER_ID !== 'undefined' && CURRENT_USER_ID && CURRENT_USER_ID !== 'None') {
            allRecords = allRecords.filter(item => String(item.record.createdBy) === String(CURRENT_USER_ID));
        } else {
            allRecords = [];
        }
    }

    allRecords.sort((a, b) => {
        if (a.day.date !== b.day.date) {
            return b.day.date.localeCompare(a.day.date);
        }
        if (a.record.time && b.record.time) {
            return a.record.time.localeCompare(b.record.time);
        }
        return (a.record.order || 0) - (b.record.order || 0);
    });

    const pagination = paginationState.records;
    pagination.totalItems = allRecords.length;
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);

    if (pagination.currentPage > totalPages && totalPages > 0) {
        pagination.currentPage = totalPages;
    }

    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = Math.min(startIndex + pagination.pageSize, allRecords.length);
    const paginatedRecords = allRecords.slice(startIndex, endIndex);

    let html = '';

    if (paginatedRecords.length === 0) {
        html = '<p style="color:#999; text-align:center; padding:20px;">暂无活动记录</p>';
    } else {
        paginatedRecords.forEach(item => {
            const { day, originalDayIndex, record } = item;
            html += `
                  <div class="sub-record">
                      <div class="sub-record-header">
                          <span class="sub-record-title">
                              ${day.date} ${record.time || ''} - ${record.title?.zh || '无标题'}
                              <span class="order-badge">#${record.order || 0}</span>
                          </span>
                      </div>
                      <div class="sub-record-meta">
                          <span>韩文: ${record.title?.ko || '-'}</span>
                          <span>媒体: ${record.media?.length || 0}</span>
                          <span>类型: ${record.isFan ? '饭拍' : '官方'}</span>
                      </div>
                      ${record.contentHtml ? `
                      <div class="content-preview">
                          <strong>详情：</strong>
                          <span class="preview-text">${record.contentHtml.replace(/<[^>]*>?/gm, '').substring(0, 60)}${record.contentHtml.replace(/<[^>]*>?/gm, '').length > 60 ? '...' : ''}</span>
                      </div>
                      ` : ''}
                      <div class="sub-record-actions">
                          <button class="btn btn-edit" onclick="editRecord(${originalDayIndex}, '${record.id}')">编辑</button>
                          <button class="btn btn-danger" onclick="deleteRecord(${originalDayIndex}, '${record.id}')">删除</button>
                          <button class="btn btn-warning" onclick="browseRecordImages(${originalDayIndex}, '${record.id}')" style="background: #17a2b8;">图</button>
                          <button class="btn btn-warning" onclick="copyRecordToTopic(${originalDayIndex}, '${record.id}')" style="background: #d3f9d8; color: #2b8a3e;">复制</button>
                      </div>
                  </div>
              `;
        });
    }

    container.innerHTML = html;

    renderPagination('records-pagination', 'records', pagination.totalItems, pagination.currentPage, pagination.pageSize);

    const statsEl = document.getElementById('record-filter-stats');
    if (statsEl) {
        if (filterDate) {
            statsEl.innerHTML = `筛选: ${filterDate}，共 ${pagination.totalItems} 条记录，显示 ${startIndex + 1}-${endIndex} 条`;
        } else {
            statsEl.innerHTML = `共 ${pagination.totalItems} 条记录，显示 ${startIndex + 1}-${endIndex} 条`;
        }
    }
}

function clearRecordFilter() {
    document.getElementById('record-filter-date').value = '';
    document.getElementById('record-filter-month').value = '';
    currentRecordFilter.date = '';
    currentRecordFilter.month = '';
    filterRecords();
}

function filterDays() {
    const filterMonth = document.getElementById('day-filter-month')?.value || '';

    if (filterMonth !== currentDayFilter.month) {
        resetPagination('days');
    }
    currentDayFilter.month = filterMonth;

    const tableDays = document.getElementById('table-days');
    if (!tableDays) return;

    let filteredDays = [...db.days];

    if (filterMonth) {
        filteredDays = filteredDays.filter(day => day.date && day.date.startsWith(filterMonth));
    }

    // 自动按照日期排序 (倒序，最新日期在前)
    const sortedDays = filteredDays.sort((a, b) => {
        if (a.date && b.date) {
            return b.date.localeCompare(a.date);
        }
        return 0;
    });

    const pagination = paginationState.days;
    pagination.totalItems = sortedDays.length;
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);

    if (pagination.currentPage > totalPages && totalPages > 0) {
        pagination.currentPage = totalPages;
    }

    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = Math.min(startIndex + pagination.pageSize, sortedDays.length);
    const paginatedDays = sortedDays.slice(startIndex, endIndex);

    // 删掉表头，直接显示内容
    let html = ``;

    if (paginatedDays.length === 0) {
        html += '<tr><td colspan="3" style="text-align:center; color:#999; padding:20px;">暂无单日配置</td></tr>';
    } else {
        paginatedDays.forEach((d) => {
            const originalIndex = db.days.findIndex(day => day.date === d.date);
            html += `<tr>
                <td>${d.date || '未知'}</td>
                <td>${d.badges ? Object.keys(d.badges).filter(k => d.badges[k]).join(', ') : '无'}</td>
                <td>
                    <button class="btn btn-edit" onclick="editDayConfig('${d.date}')">编辑</button>
                    <button class="btn btn-danger" onclick="deleteItem('days', ${originalIndex})">删除</button>
                    <button class="btn btn-warning" onclick="showDayRecords(${originalIndex})">查看记录</button>
                </td>
            </tr>`;
        });
    }

    tableDays.innerHTML = html;

    renderPagination('days-pagination', 'days', pagination.totalItems, pagination.currentPage, pagination.pageSize);

    const statsEl = document.getElementById('day-filter-stats');
    if (statsEl) {
        if (filterMonth) {
            statsEl.innerHTML = `筛选: ${filterMonth}，共 ${pagination.totalItems} 条配置，显示 ${startIndex + 1}-${endIndex} 条`;
        } else {
            statsEl.innerHTML = `共 ${pagination.totalItems} 条配置，显示 ${startIndex + 1}-${endIndex} 条`;
        }
    }
}

function clearDayFilter() {
    document.getElementById('day-filter-month').value = '';
    currentDayFilter.month = '';
    filterDays();
}

function updateTopicFilterSelect() {
    const select = document.getElementById('topic-record-filter');
    const fanSelect = document.getElementById('fan-topic-record-filter');

    let options = '<option value="">全部专题</option>';

    if (db.topics && db.topics.length > 0) {
        const sortedTopics = [...db.topics].sort((a, b) => (a.order || 0) - (b.order || 0));
        sortedTopics.forEach(topic => {
            const recordCount = topic.records?.length || 0;
            options += `<option value="${topic.id}">${topic.title || topic.id} (${recordCount}条记录)</option>`;
        });
    }

    if (select) {
        const currentVal = select.value;
        select.innerHTML = options;
        if (currentVal) select.value = currentVal;
    }
    if (fanSelect) {
        const currentVal = fanSelect.value;
        fanSelect.innerHTML = options;
        if (currentVal) fanSelect.value = currentVal;
    }
}

function clearFanRecordFilter() {
    const dateInput = document.getElementById('fan-record-filter-date');
    const monthInput = document.getElementById('fan-record-filter-month');
    if (dateInput) dateInput.value = '';
    if (monthInput) monthInput.value = '';
    resetPagination('fanRecords');
    renderFanDailyRecords();
}

function clearFanTopicRecordFilter() {
    const select = document.getElementById('fan-topic-record-filter');
    if (select) select.value = '';
    resetPagination('fanTopicRecords');
    renderFanTopicRecords();
}

function filterTopicRecords() {
    const filterTopicId = document.getElementById('topic-record-filter')?.value || '';

    if (filterTopicId !== currentTopicRecordFilter.topicId) {
        resetPagination('topicRecords');
    }

    currentTopicRecordFilter.topicId = filterTopicId;

    const container = document.getElementById('topic-records-list');
    if (!container) return;

    let allRecords = [];

    const sortedTopics = [...db.topics].sort((a, b) => (a.order || 0) - (b.order || 0));

    sortedTopics.forEach(topic => {
        if (filterTopicId && topic.id !== filterTopicId) return;

        if (topic.records && topic.records.length > 0) {
            const sortedRecords = [...topic.records].sort((a, b) => {
                if ((a.order || 0) !== (b.order || 0)) {
                    return (a.order || 0) - (b.order || 0);
                }
                if (a.date && b.date) {
                    if (a.date !== b.date) {
                        return b.date.localeCompare(a.date);
                    }
                    if (a.time && b.time) {
                        return a.time.localeCompare(b.time);
                    }
                }
                return 0;
            });

            sortedRecords.forEach(record => {
                allRecords.push({
                    topic: topic,
                    record: record
                });
            });
        }
    });

    if (typeof CURRENT_ROLE !== 'undefined' && CURRENT_ROLE === 'fan') {
        if (typeof CURRENT_USER_ID !== 'undefined' && CURRENT_USER_ID && CURRENT_USER_ID !== 'None') {
            allRecords = allRecords.filter(item => String(item.record.createdBy) === String(CURRENT_USER_ID));
        } else {
            allRecords = [];
        }
    }

    const pagination = paginationState.topicRecords;
    pagination.totalItems = allRecords.length;
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);

    if (pagination.currentPage > totalPages && totalPages > 0) {
        pagination.currentPage = totalPages;
    }

    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = Math.min(startIndex + pagination.pageSize, allRecords.length);
    const paginatedRecords = allRecords.slice(startIndex, endIndex);

    let html = '';

    if (paginatedRecords.length === 0) {
        html = '<p style="color:#999; text-align:center; padding:20px;">暂无专题活动记录</p>';
    } else {
        paginatedRecords.forEach(item => {
            const { topic, record } = item;
            html += `
                <div class="sub-record">
                    <div class="sub-record-header">
                        <span class="sub-record-title">
                            [${topic.title || topic.id}] ${record.date || '无日期'} ${record.time || ''} - ${record.title?.zh || '无标题'}
                            <span class="order-badge">#${record.order || 0}</span>
                        </span>
                    </div>
                    <div class="sub-record-meta">
                        <span>韩文: ${record.title?.ko || '-'}</span>
                        <span>媒体: ${record.media?.length || 0}</span>
                    </div>
                    ${record.description ? `
                    <div class="content-preview">
                        <strong>描述：</strong>
                        <span class="preview-text">${record.description.replace(/<[^>]*>?/gm, '').substring(0, 60)}${record.description.replace(/<[^>]*>?/gm, '').length > 60 ? '...' : ''}</span>
                    </div>
                    ` : ''}
                    <div class="sub-record-actions">
                        ${record.link ? `<a href="${record.link}" target="_blank" class="btn" style="background:#17a2b8; color:white; text-decoration:none; text-align:center;">链接</a>` : ''}
                        <button class="btn btn-edit" onclick="editTopicRecord('${topic.id}', '${record.id}')">编辑</button>
                        <button class="btn btn-danger" onclick="deleteTopicRecord('${topic.id}', '${record.id}')">删除</button>
                        <button class="btn btn-warning" onclick="copyTopicRecordToTopic('${topic.id}', '${record.id}')" style="background: #d3f9d8; color: #2b8a3e;">复制</button>
                    </div>
                </div>
            `;
        });
    }

    container.innerHTML = html;

    renderPagination('topic-records-pagination', 'topicRecords', pagination.totalItems, pagination.currentPage, pagination.pageSize);

    const statsEl = document.getElementById('topic-record-filter-stats');
    if (statsEl) {
        const topicName = filterTopicId ?
            (db.topics.find(t => t.id === filterTopicId)?.title || filterTopicId) :
            '全部专题';
        statsEl.innerHTML = `筛选: ${topicName}，共 ${pagination.totalItems} 条记录，显示 ${startIndex + 1}-${endIndex} 条`;
    }
}

function filterTopics() {
    const container = document.getElementById('table-topics');
    if (!container) return;

    // 应该先排序，再分页
    const sortedAllTopics = [...db.topics].sort((a, b) => (a.order || 0) - (b.order || 0));

    const pagination = paginationState.topics;
    pagination.totalItems = sortedAllTopics.length;
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);

    if (pagination.currentPage > totalPages && totalPages > 0) {
        pagination.currentPage = totalPages;
    }

    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = Math.min(startIndex + pagination.pageSize, sortedAllTopics.length);
    const paginatedTopics = sortedAllTopics.slice(startIndex, endIndex);

    // 删除专题表头
    let html = ``;

    if (paginatedTopics.length === 0) {
        html += '<tr><td colspan="3" style="text-align:center; color:#999; padding:20px;">暂无专题</td></tr>';
    } else {
        paginatedTopics.forEach((t) => {
            const originalIndex = db.topics.findIndex(topic => topic.id === t.id);
            const hiddenBadge = t.isHidden ? '<span style="color:#dc3545; font-size:12px; margin-left:5px; border:1px solid #dc3545; padding:1px 4px; border-radius:3px;">已隐藏</span>' : '';
            html += `<tr>
            <td class="text-truncate" title="${t.title || t.id}">${t.title || t.id}${hiddenBadge}</td>
                <td class="text-truncate" title="${t.id}">${t.id}</td>
                <td style="white-space: nowrap;">
                    <button class="btn btn-edit" onclick="editTopic(${originalIndex})">编辑</button>
                    <button class="btn btn-danger" onclick="deleteItem('topics', ${originalIndex})">删除专题</button>
                </td>
            </tr>`;
        });
    }

    container.innerHTML = html;

    renderPagination('topics-pagination', 'topics', pagination.totalItems, pagination.currentPage, pagination.pageSize);
}

function clearTopicRecordFilter() {
    document.getElementById('topic-record-filter').value = '';
    currentTopicRecordFilter.topicId = '';
    filterTopicRecords();
}

function exportJSON() {
    const exportData = JSON.parse(JSON.stringify(db));
    
    // 注入导出时间作为版本号
    const lastUpdateTs = localStorage.getItem('archive_last_update_ts_v2');
    exportData.exportTime = lastUpdateTs || new Date().toISOString();

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.json';
    a.click();
    URL.revokeObjectURL(url);
}

function handleRecordJSONUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const jsonContent = e.target.result;
            document.getElementById('record-json-text').value = jsonContent;
            showToast("JSON文件已加载到文本框中，请点击'导入JSON记录'按钮进行导入", 'success');
        } catch (e) {
            showToast("读取文件失败：" + e.message, 'error');
        }
    };
    reader.onerror = () => {
        showToast("读取文件失败", 'error');
    };
    reader.readAsText(file);

    event.target.value = '';
}

function clearRecordJSONInput() {
    document.getElementById('record-json-text').value = '';
    document.getElementById('record-json-file').value = '';
}

function exportRecordsToJSON() {
    const allRecords = [];

    db.days.forEach(day => {
        if (day.records && day.records.length > 0) {
            day.records.forEach(record => {
                allRecords.push({
                    date: day.date,
                    time: record.time || '',
                    order: record.order || 0,
                    title: {
                        zh: record.title?.zh || '',
                        ko: record.title?.ko || ''
                    },
                    media: record.media || [],
                    contentHtml: record.contentHtml || ''
                });
            });
        }
    });

    if (allRecords.length === 0) {
        showToast("没有活动记录可以导出", 'warning');
        return;
    }

    const jsonStr = JSON.stringify(allRecords, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity_records_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);

    showToast(`已导出 ${allRecords.length} 条活动记录`, 'success');
}

function openLightbox(src) {
    const lb = document.getElementById('lightbox');
    const img = document.getElementById('lightboxImg');
    img.src = src;
    lb.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeLightbox() {
    document.getElementById('lightbox').style.display = 'none';
    document.body.style.overflow = 'auto';
}

function browseDayImages(date) {
    const day = db.days.find(d => d.date === date);
    if (!day) {
        showToast('未找到该日期的配置', 'warning');
        return;
    }

    const allImages = [];

    if (day.records && day.records.length > 0) {
        day.records.forEach(record => {
            if (record.media && record.media.length > 0) {
                record.media.forEach(mediaItem => {
                    if (mediaItem.type === 'image' || !mediaItem.type) {
                        allImages.push({
                            url: mediaItem.url,
                            title: record.title?.zh || '图片',
                            date: day.date,
                            time: record.time || ''
                        });
                    }
                });
            }
        });
    }

    if (allImages.length === 0) {
        showToast('该日期没有图片', 'warning');
        return;
    }

    openLightbox(allImages[0].url);

}

function showDayImagesForSelection() {
    const date = document.getElementById('day-date').value;
    if (!date) {
        showToast('请先选择日期', 'warning');
        return;
    }

    const day = db.days.find(d => d.date === date);
    if (!day) {
        showToast('该日期没有配置，请先保存单日配置或添加活动记录', 'warning');
        return;
    }

    const allImages = [];

    if (day.records && day.records.length > 0) {
        day.records.forEach(record => {
            if (record.media && record.media.length > 0) {
                record.media.forEach(mediaItem => {
                    if (mediaItem.type === 'image' || !mediaItem.type) {
                        allImages.push({
                            url: mediaItem.url,
                            title: record.title?.zh || '图片',
                            date: day.date,
                            time: record.time || '',
                            recordTitle: record.title?.zh || '无标题'
                        });
                    }
                });
            }
        });
    }

    if (allImages.length === 0) {
        showToast('该日期没有图片，请先添加活动记录并上传图片', 'warning');
        return;
    }

    const selector = document.getElementById('day-images-selector');
    const grid = document.getElementById('day-images-grid');
    const info = document.getElementById('day-images-info');

    selector.style.display = 'block';
    info.innerHTML = `共找到 ${allImages.length} 张图片，点击选择作为日历背景图`;

    let html = '';
    allImages.forEach((image, index) => {
        html += `
            <div class="day-image-item" onclick="selectDayImage('${image.url.replace(/'/g, "\\'")}')" 
                 style="cursor: pointer; border: 2px solid #ddd; border-radius: 8px; overflow: hidden; transition: border-color 0.2s;">
                <img src="${image.url}" alt="${image.title}" 
                     style="width: 100%; height: 100px; object-fit: cover;"
                     onerror="this.src='https://via.placeholder.com/100?text=Error'">
                <div style="padding: 5px; font-size: 11px; text-align: center; background: #f8f9fa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                    ${image.time || ''}
                </div>
            </div>
        `;
    });

    grid.innerHTML = html;

    selector.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeDayImageSelector() {
    document.getElementById('day-images-selector').style.display = 'none';
    document.getElementById('day-images-grid').innerHTML = '';
}

function selectDayImage(url) {
    document.getElementById('day-cover').value = url;

    const event = new Event('input', { bubbles: true });
    document.getElementById('day-cover').dispatchEvent(event);

    closeDayImageSelector();

    const imageItems = document.querySelectorAll('.day-image-item');
    imageItems.forEach(item => {
        const img = item.querySelector('img');
        if (img && img.src === url) {
            item.style.borderColor = '#17a2b8';
            item.style.boxShadow = '0 0 0 2px rgba(23, 162, 184, 0.3)';
        } else {
            item.style.borderColor = '#ddd';
            item.style.boxShadow = 'none';
        }
    });

    const info = document.getElementById('day-images-info');
    info.innerHTML = `<span style="color: #28a745;">✅ 已选择图片，URL已填入输入框</span>`;

    setTimeout(() => {
        info.innerHTML = `点击图片选择作为日历背景图`;
    }, 3000);
}

function browseRecordImages(dayIndex, recordId) {
    const day = db.days[dayIndex];
    if (!day || !day.records) {
        showToast('未找到活动记录', 'warning');
        return;
    }

    const record = day.records.find(r => r.id === recordId);
    if (!record) {
        showToast('未找到活动记录', 'warning');
        return;
    }

    const images = [];

    if (record.media && record.media.length > 0) {
        record.media.forEach(mediaItem => {
            if (mediaItem.type === 'image' || !mediaItem.type) {
                images.push({
                    url: mediaItem.url,
                    title: record.title?.zh || '图片',
                    date: day.date,
                    time: record.time || ''
                });
            }
        });
    }

    if (images.length === 0) {
        showToast('该活动记录没有图片', 'warning');
        return;
    }

    openLightbox(images[0].url);
}

function browseTopicRecordImages(topicId, recordId) {
    const topic = db.topics.find(t => t.id === topicId);
    if (!topic || !topic.records) {
        showToast('未找到专题活动记录', 'warning');
        return;
    }

    const record = topic.records.find(r => r.id === recordId);
    if (!record) {
        showToast('未找到专题活动记录', 'warning');
        return;
    }

    const images = [];

    if (record.media && record.media.length > 0) {
        record.media.forEach(mediaItem => {
            if (mediaItem.type === 'image' || !mediaItem.type) {
                images.push({
                    url: mediaItem.url,
                    title: record.title?.zh || '图片',
                    date: record.date || '',
                    time: record.time || ''
                });
            }
        });
    }

    if (images.length === 0) {
        showToast('该专题活动记录没有图片', 'warning');
        return;
    }

    openLightbox(images[0].url);
}

function initMobileFeatures() {
    console.log('initMobileFeatures 开始执行');

    const fab = document.getElementById('mobile-fab');
    const overlay = document.getElementById('mobile-menu-overlay');
    const closeBtn = document.getElementById('mobile-menu-close');

    if (!fab) {
        console.error('未找到移动端悬浮球元素');
        return;
    }
    if (!overlay) {
        console.error('未找到移动端菜单覆盖层元素');
        return;
    }
    if (!closeBtn) {
        console.error('未找到移动端菜单关闭按钮');
        return;
    }

    console.log('移动端元素全部找到，开始初始化事件监听器');

    let isDragging = false;
    let startX, startY, initialX, initialY;
    const DRAG_THRESHOLD = 10;

    const handleStart = (clientX, clientY) => {
        console.log('拖拽开始', clientX, clientY);
        isDragging = false;
        startX = clientX;
        startY = clientY;

        const rect = fab.getBoundingClientRect();
        initialX = rect.left;
        initialY = rect.top;

        fab.style.transition = 'none';
    };

    const handleMove = (clientX, clientY, e) => {
        const moveX = Math.abs(clientX - startX);
        const moveY = Math.abs(clientY - startY);

        if (!isDragging && (moveX > DRAG_THRESHOLD || moveY > DRAG_THRESHOLD)) {
            isDragging = true;
            console.log('开始拖拽，移动距离:', moveX, moveY);
        }

        if (isDragging) {
            if (e) e.preventDefault();

            const deltaX = clientX - startX;
            const deltaY = clientY - startY;

            let newX = initialX + deltaX;
            let newY = initialY + deltaY;

            const maxX = window.innerWidth - fab.offsetWidth;
            const maxY = window.innerHeight - fab.offsetHeight;

            newX = Math.max(0, Math.min(newX, maxX));
            newY = Math.max(0, Math.min(newY, maxY));

            fab.style.right = 'auto';
            fab.style.bottom = 'auto';
            fab.style.left = newX + 'px';
            fab.style.top = newY + 'px';
            fab.style.transform = 'none';
        }
    };

    const handleEnd = () => {
        console.log('拖拽结束，isDragging:', isDragging);
        if (isDragging) {
            fab.style.transition = 'left 0.3s ease-out, top 0.3s ease-out, transform 0.2s';

            const rect = fab.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const screenCenterX = window.innerWidth / 2;
            const padding = 20;

            if (centerX < screenCenterX) {
                fab.style.left = padding + 'px';
            } else {
                fab.style.left = (window.innerWidth - rect.width - padding) + 'px';
            }

            let topPos = rect.top;
            if (topPos < padding) topPos = padding;
            if (topPos > window.innerHeight - rect.height - padding) {
                topPos = window.innerHeight - rect.height - padding;
            }
            fab.style.top = topPos + 'px';

            setTimeout(() => {
                isDragging = false;
                console.log('拖拽状态已重置');
            }, 50);
        } else {
            console.log('检测到点击，打开菜单');
            openMenu();
        }
    };

    const openMenu = () => {
        console.log('打开移动端菜单');
        overlay.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    };

    const closeMenu = () => {
        console.log('关闭移动端菜单');
        overlay.style.display = 'none';
        document.body.style.overflow = 'auto';
    };

    fab.removeEventListener('touchstart', handleStart);
    fab.removeEventListener('touchmove', handleMove);
    fab.removeEventListener('touchend', handleEnd);
    fab.removeEventListener('mousedown', handleStart);
    fab.removeEventListener('click', openMenu);
    closeBtn.removeEventListener('click', closeMenu);
    overlay.removeEventListener('click', closeMenu);

    fab.addEventListener('touchstart', (e) => {
        console.log('touchstart 事件触发');
        handleStart(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });

    fab.addEventListener('touchmove', (e) => {
        handleMove(e.touches[0].clientX, e.touches[0].clientY, e);
    }, { passive: false });

    fab.addEventListener('touchend', (e) => {
        console.log('touchend 事件触发');
        handleEnd();
    });

    fab.addEventListener('mousedown', (e) => {
        console.log('mousedown 事件触发');
        handleStart(e.clientX, e.clientY);

        const onMouseMove = (moveEvent) => {
            handleMove(moveEvent.clientX, moveEvent.clientY, moveEvent);
        };

        const onMouseUp = () => {
            console.log('mouseup 事件触发');
            handleEnd();
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    });

    fab.addEventListener('click', (e) => {
        console.log('click 事件触发，isDragging:', isDragging);
        if (!isDragging) {
            openMenu();
        }
    });

    closeBtn.addEventListener('click', closeMenu);

    overlay.addEventListener('click', function (e) {
        if (e.target === overlay) {
            closeMenu();
        }
    });

    console.log('移动端事件监听器初始化完成');

    initMobileFormOptimization();
    initMobileTableOptimization();
}

function initMobileFormOptimization() {
    const dateInputs = document.querySelectorAll('input[type="date"]');
    dateInputs.forEach(input => {
        input.addEventListener('touchstart', function () {
            if (window.innerWidth <= 768) {
                this.focus();
            }
        });
    });

    const textareas = document.querySelectorAll('textarea');
    textareas.forEach(textarea => {
        textarea.addEventListener('focus', function () {
            if (window.innerWidth <= 768) {
                setTimeout(() => {
                    this.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 300);
            }
        });
    });

    const inputs = document.querySelectorAll('input, select, textarea');
    inputs.forEach(input => {
        input.addEventListener('focus', function () {
            if (window.innerWidth <= 768) {
                this.style.fontSize = '16px';
            }
        });

        input.addEventListener('blur', function () {
            if (window.innerWidth <= 768) {
                this.style.fontSize = '';
            }
        });
    });
}

function initMobileTableOptimization() {
    const tables = document.querySelectorAll('.list-table');
    tables.forEach(table => {
        if (window.innerWidth <= 768) {
            if (!table.parentElement.classList.contains('table-responsive')) {
                const wrapper = document.createElement('div');
                wrapper.className = 'table-responsive';
                wrapper.style.overflowX = 'auto';
                wrapper.style.webkitOverflowScrolling = 'touch';
                table.parentNode.insertBefore(wrapper, table);
                wrapper.appendChild(table);
            }
        }
    });
}

async function saveTopic() {
    if (!checkPermission()) return;
    const id = document.getElementById('top-id').value.trim();
    if (!id) return showToast("请输入ID", 'warning');

    const editingIndex = document.getElementById('top-editing-index').value;

    const topicData = {
        id: id,
        title: document.getElementById('top-title').value.trim() || id,
        color: document.getElementById('top-color').value,
        banner: document.getElementById('top-banner').value.trim() || '',
        order: parseInt(document.getElementById('top-order').value) || 0,
        isHidden: document.getElementById('top-hidden') ? document.getElementById('top-hidden').checked : false
    };

    if (editingIndex === '' && db.topics.some(t => t.id === id)) {
        return showToast("该ID已存在，请使用其他ID", 'warning');
    }

    try {
        updateSupabaseStatus('正在保存专题...', '#e6a23c');
        const savedData = await dataAdapter.saveTopic(topicData);

        if (editingIndex !== '') {
            db.topics[parseInt(editingIndex)] = { ...db.topics[parseInt(editingIndex)], ...savedData };
        } else {
            db.topics.push({ ...savedData, records: [] });
        }

        syncLocalCache();
        cancelEditTopic();
        showToast(editingIndex !== '' ? "专题已更新" : "专题已保存", 'success');
    } catch (e) {
        showToast("保存失败: " + e.message, 'error');
    }
}

async function saveTopicRecord() {
    if (!checkPermission()) return;
    const topicId = document.getElementById('top-rec-select').value;
    if (!topicId) return showToast("请选择专题", 'warning');
    const date = document.getElementById('topic-rec-date').value;

    const editingId = document.getElementById('topic-rec-editing-id').value;
    const selectedTags = getSelectedTags('.topic-record-tag');
    const zhTitleInput = document.getElementById('topic-rec-title-zh');
    zhTitleInput.value = applyTagsToTitle(zhTitleInput.value, selectedTags);

    let isFan = document.querySelector('input[name="topic-rec-isFan"]:checked')?.value === 'true';
    if (typeof CURRENT_ROLE !== 'undefined' && CURRENT_ROLE === 'fan') {
        isFan = true;
    }

    let userId = null;
    if (typeof CURRENT_USER_ID !== 'undefined' && CURRENT_USER_ID && CURRENT_USER_ID !== 'None') {
        userId = CURRENT_USER_ID;
    }

    const newRecord = {
        id: editingId || Date.now().toString(),
        date: date,
        time: document.getElementById('topic-rec-time').value,
        order: parseInt(document.getElementById('topic-rec-order').value) || 0,
        isFan: isFan,
        createdBy: userId,
        title: {
            zh: document.getElementById('topic-rec-title-zh').value,
            ko: document.getElementById('topic-rec-title-ko').value
        },
        description: document.getElementById('topic-rec-desc').value,
        media: []
    };

    document.querySelectorAll('#topic-rec-images input').forEach(i => {
        if (i.value.trim()) newRecord.media.push({ type: 'image', url: i.value.trim() });
    });
    document.querySelectorAll('#topic-rec-videos .media-input-group').forEach(row => {
        const inputs = row.querySelectorAll('input');
        if (inputs.length >= 2 && inputs[1].value.trim()) {
            newRecord.media.push({ type: 'video', text: inputs[0].value.trim() || '', url: inputs[1].value.trim() });
        }
    });

    try {
        updateSupabaseStatus('正在保存专题活动...', '#e6a23c');
        const savedData = await dataAdapter.saveTopicRecord(newRecord, topicId);

        const topic = db.topics.find(t => t.id === topicId);
        if (topic) {
            if (!topic.records) topic.records = [];
            const frontendRecord = {
                id: savedData.id,
                date: savedData.date,
                time: savedData.time,
                order: savedData.order,
                title: savedData.title,
                description: savedData.description,
                media: savedData.media,
                isFan: savedData.is_fan,
                createdBy: savedData.created_by
            };
            const existingIndex = topic.records.findIndex(r => r.id === frontendRecord.id);
            if (existingIndex >= 0) {
                topic.records[existingIndex] = frontendRecord;
            } else {
                topic.records.push(frontendRecord);
            }
        }

        if (selectedTags.length > 0) {
            updateDayBadgesFromTags(date, selectedTags);
        }

        syncLocalCache();
        cancelEditTopicRecord();
        showToast(editingId ? "专题活动已更新" : "专题活动已保存", 'success');
    } catch (e) {
        showToast("保存失败: " + e.message, 'error');
    }
}

async function deleteTopicRecord(topicId, recordId) {
    if (!checkPermission()) return;
    if (!(await customConfirm("确定删除该活动记录吗？"))) return;
    try {
        updateSupabaseStatus('正在删除...', '#e6a23c');
        await dataAdapter.deleteTopicRecord(recordId);

        const topic = db.topics.find(t => t.id === topicId);
        if (topic && topic.records) {
            topic.records = topic.records.filter(r => r.id !== recordId);
        }

        syncLocalCache();
        showToast("记录已删除", 'success');
    } catch (e) {
        showToast('删除失败: ' + e.message, 'error');
    }
}

async function saveTheme() {
    if (!checkPermission()) return;
    const name = document.getElementById('theme-name').value.trim();
    if (!name) return showToast("请输入主题名称", 'warning');

    let themeData;
    try { themeData = JSON.parse(document.getElementById('theme-data').value); }
    catch (e) { return showToast("JSON格式错误", 'error'); }

    const editingIndex = document.getElementById('theme-editing-index').value;
    const theme = {
        name: name,
        data: themeData,
        order: parseInt(document.getElementById('theme-order').value) || 0
    };
    if (editingIndex !== '') {
        const existing = db.themes[editingIndex];
        if (existing && existing.id) theme.id = existing.id;
    }

    try {
        updateSupabaseStatus('正在保存主题...', '#e6a23c');
        const savedData = await dataAdapter.saveTheme(theme);

        if (editingIndex !== '') {
            db.themes[parseInt(editingIndex)] = savedData;
        } else {
            db.themes.push(savedData);
        }

        syncLocalCache();
        cancelEditTheme();
        showToast(editingIndex !== '' ? "主题已更新" : "主题已添加", 'success');
    } catch (e) { showToast("保存失败: " + e.message, 'error'); }
}

async function deleteTheme(index) {
    if (!checkPermission()) return;
    if (!(await customConfirm("确定删除该主题吗？"))) return;
    try {
        const item = db.themes[index];
        if (item && item.id) {
            updateSupabaseStatus('正在删除...', '#e6a23c');
            await dataAdapter.deleteTheme(item.id);
            db.themes.splice(index, 1);
            syncLocalCache();
            showToast('主题已删除', 'success');
        }
    } catch (e) { showToast('删除失败: ' + e.message, 'error'); }
}

async function saveMember() {
    if (!checkPermission()) return;
    const name = document.getElementById('member-name').value.trim();
    const displayName = document.getElementById('member-displayName').value.trim();
    if (!name || !displayName) return showToast("请输入名称", 'warning');

    const nicknamesInput = document.getElementById('member-nicknames').value.trim();
    const editingIndex = document.getElementById('member-editing-index').value;

    const memberData = {
        name: name,
        displayName: displayName,
        nicknames: nicknamesInput ? nicknamesInput.split(',').map(n => n.trim()).filter(n => n) : [],
        avatar: document.getElementById('member-avatar').value.trim() || ''
    };

    if (editingIndex !== '') {
        const existing = db.members[editingIndex];
        if (existing && existing.id) memberData.id = existing.id;
    }

    try {
        updateSupabaseStatus('正在保存...', '#e6a23c');
        const savedData = await dataAdapter.saveMember(memberData);

        const frontendMember = {
            id: savedData.id,
            name: savedData.name,
            displayName: savedData.display_name,
            avatar: savedData.avatar,
            nicknames: savedData.nicknames || []
        };

        if (editingIndex !== '') {
            db.members[parseInt(editingIndex)] = frontendMember;
        } else {
            db.members.push(frontendMember);
        }

        syncLocalCache();
        cancelEditMember();
        showToast(editingIndex !== '' ? "更新成功" : "添加成功", 'success');
    } catch (e) { showToast("保存失败: " + e.message, 'error'); }
}

async function deleteMember(index) {
    if (!checkPermission()) return;
    if (!(await customConfirm("确定删除吗？"))) return;
    try {
        const item = db.members[index];
        if (item && item.id) {
            updateSupabaseStatus('正在删除...', '#e6a23c');
            await dataAdapter.deleteMember(item.id);
            db.members.splice(index, 1);
            syncLocalCache();
            showToast('成员已删除', 'success');
        }
    } catch (e) { showToast('删除失败: ' + e.message, 'error'); }
}

function renderMembersList() {
    const tbody = document.getElementById('members-table-body');
    if (!tbody) return;

    if (!db.members || db.members.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#999; padding:20px;">暂无成员</td></tr>';
        return;
    }

    let html = '';
    db.members.forEach((member, index) => {
        html += `
            <tr>
                <td>${member.name}</td>
                <td>${member.displayName || '-'}</td>
                <td>${member.nicknames ? member.nicknames.join(', ') : '-'}</td>
                <td>${member.avatar ? `<img src="${member.avatar}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;">` : '-'}</td>
                <td>
                    <button class="btn btn-edit" onclick="editMember(${index})">编辑</button>
                    <button class="btn btn-danger" onclick="deleteMember(${index})">删除</button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function editMember(index) {
    const member = db.members[index];
    if (!member) return;

    showForm('members');
    document.getElementById('member-editing-indicator').style.display = 'inline-block';
    document.getElementById('member-editing-index').value = index;

    document.getElementById('member-name').value = member.name || '';
    document.getElementById('member-displayName').value = member.displayName || '';
    document.getElementById('member-nicknames').value = member.nicknames ? member.nicknames.join(', ') : '';
    document.getElementById('member-avatar').value = member.avatar || '';

    if (member.avatar) {
        document.getElementById('member-avatar-preview').style.backgroundImage = `url('${member.avatar}')`;
    }

    showTab('tab-members');
}

function cancelEditMember() {
    hideForm('members');
    document.getElementById('member-editing-indicator').style.display = 'none';
    document.getElementById('member-editing-index').value = '';

    document.getElementById('member-name').value = '';
    document.getElementById('member-displayName').value = '';
    document.getElementById('member-nicknames').value = '';
    document.getElementById('member-avatar').value = '';
    document.getElementById('member-avatar-preview').style.backgroundImage = 'none';
}

function clearBatchMembersInput() {
    document.getElementById('batch-members-json').value = '';
}

async function saveBgm() {
    if (!checkPermission()) return;
    const id = document.getElementById('bgm-id').value.trim();
    if (!id) return showToast("请输入ID", 'warning');

    const editingIndex = document.getElementById('bgm-editing-index').value;
    const bgmData = {
        id: id,
        name: document.getElementById('bgm-name').value.trim(),
        artist: document.getElementById('bgm-artist').value.trim(),
        url: document.getElementById('bgm-url').value.trim(),
        cover: document.getElementById('bgm-cover').value.trim()
    };

    try {
        updateSupabaseStatus('正在保存...', '#e6a23c');
        const savedData = await dataAdapter.saveBgm(bgmData);

        if (editingIndex !== '') {
            db.bgm[parseInt(editingIndex)] = savedData;
        } else {
            db.bgm.push(savedData);
        }

        syncLocalCache();
        cancelEditBgm();
        showToast(editingIndex !== '' ? "更新成功" : "添加成功", 'success');
    } catch (e) { showToast("保存失败: " + e.message, 'error'); }
}

async function deleteBgm(index) {
    if (!checkPermission()) return;
    if (!(await customConfirm("确定删除吗？"))) return;
    try {
        const item = db.bgm[index];
        if (item && item.id) {
            updateSupabaseStatus('正在删除...', '#e6a23c');
            await dataAdapter.deleteBgm(item.id);
            db.bgm.splice(index, 1);
            syncLocalCache();
            showToast('已删除', 'success');
        }
    } catch (e) { showToast('删除失败: ' + e.message, 'error'); }
}

async function saveLyrics() {
    if (!checkPermission()) return;
    const song = document.getElementById('lyrics-song').value.trim();
    if (!song) return showToast("请输入名称", 'warning');

    const lines = [];
    document.querySelectorAll('.lyric-line-item').forEach(item => {
        const zh = item.querySelector('.lyric-zh').value.trim();
        const ko = item.querySelector('.lyric-ko').value.trim();
        if (zh || ko) lines.push({ zh, ko });
    });

    const editingIndex = document.getElementById('lyrics-editing-index').value;
    const lyricsData = {
        song: song,
        songKo: document.getElementById('lyrics-song-ko').value.trim(),
        lines: lines
    };
    if (editingIndex !== '') {
        const existing = db.lyrics[editingIndex];
        if (existing && existing.id) lyricsData.id = existing.id;
    }

    try {
        updateSupabaseStatus('正在保存...', '#e6a23c');
        const savedData = await dataAdapter.saveLyrics(lyricsData);

        const frontendLyrics = {
            id: savedData.id,
            song: savedData.song,
            songKo: savedData.song_ko,
            lines: savedData.lines || []
        };

        if (editingIndex !== '') {
            db.lyrics[parseInt(editingIndex)] = frontendLyrics;
        } else {
            db.lyrics.push(frontendLyrics);
        }

        syncLocalCache();
        cancelEditLyrics();
        showToast(editingIndex !== '' ? "更新成功" : "添加成功", 'success');
    } catch (e) { showToast("保存失败: " + e.message, 'error'); }
}

async function deleteLyrics(index) {
    if (!checkPermission()) return;
    if (!(await customConfirm("确定删除吗？"))) return;
    try {
        const item = db.lyrics[index];
        if (item && item.id) {
            updateSupabaseStatus('正在删除...', '#e6a23c');
            await dataAdapter.deleteLyrics(item.id);
            db.lyrics.splice(index, 1);
            syncLocalCache();
            showToast('已删除', 'success');
        }
    } catch (e) { showToast('删除失败: ' + e.message, 'error'); }
}

async function saveLyricStyle() {
    if (!checkPermission()) return;
    const id = document.getElementById('lyric-style-id').value.trim();
    if (!id) return showToast("请输入ID", 'warning');

    const styleData = {
        id: id,
        name: document.getElementById('lyric-style-name').value.trim(),
        kaomoji: document.getElementById('lyric-style-kaomoji').value.trim(),
        template: document.getElementById('lyric-style-template').value,
        css: document.getElementById('lyric-style-css').value
    };

    const editingIndex = document.getElementById('lyric-style-editing-index').value;
    try {
        updateSupabaseStatus('正在保存...', '#e6a23c');
        const savedData = await dataAdapter.saveLyricStyle(styleData);

        const frontendStyle = { id: savedData.id, ...savedData.style_data };
        if (editingIndex !== '') {
            db.lyricStyles[parseInt(editingIndex)] = frontendStyle;
        } else {
            db.lyricStyles.push(frontendStyle);
        }

        syncLocalCache();
        cancelEditLyricStyle();
        showToast(editingIndex !== '' ? "更新成功" : "添加成功", 'success');
    } catch (e) { showToast("保存失败: " + e.message, 'error'); }
}

async function deleteLyricStyle(index) {
    if (!checkPermission()) return;
    if (!(await customConfirm("确定删除吗？"))) return;
    try {
        const item = db.lyricStyles[index];
        if (item && item.id) {
            updateSupabaseStatus('正在删除...', '#e6a23c');
            await dataAdapter.deleteLyricStyle(item.id);
            db.lyricStyles.splice(index, 1);
            syncLocalCache();
            showToast('已删除', 'success');
        }
    } catch (e) { showToast('删除失败: ' + e.message, 'error'); }
}

async function saveUser() {
    if (!checkPermission()) return;
    const username = document.getElementById('new-user-name').value.trim();
    const email = document.getElementById('new-user-email').value.trim();
    const password = document.getElementById('new-user-password').value.trim();

    if (!username || !email || !password) return showToast("请填写完整信息", 'warning');

    try {
        updateSupabaseStatus('正在创建用户...', '#e6a23c');
        await dataAdapter.registerUser(username, password, email);

        document.getElementById('new-user-name').value = '';
        document.getElementById('new-user-email').value = '';
        document.getElementById('new-user-password').value = '';

        await renderUserList();
        showToast("用户创建成功", 'success');
    } catch (e) {
        showToast("创建用户失败: " + e.message, 'error');
    }
}

async function renderUserList() {
    const container = document.getElementById('users-table-body');
    if (!container) return;

    try {
        updateSupabaseStatus('正在加载用户列表...', '#e6a23c');
        const users = await dataAdapter.getUsers();

        if (!users || users.length === 0) {
            container.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#999; padding:20px;">暂无用户</td></tr>';
            updateSupabaseStatus('🟢 用户列表已更新', '#28a745');
            return;
        }

        let html = '';
        users.forEach(user => {
            const created = new Date(user.created_at).toLocaleString();
            const lastLogin = user.last_login ? new Date(user.last_login).toLocaleString() : '从未登录';
            const roleSelect = `
                <select onchange="changeUserRole('${user.id}', this.value)" ${user.username === CURRENT_USERNAME ? 'disabled' : ''} style="padding: 2px 5px; border-radius: 4px;">
                    <option value="fan" ${user.role === 'fan' ? 'selected' : ''}>Fan</option>
                    <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
                </select>
            `;

            const deleteBtn = user.username === CURRENT_USERNAME ?
                `<span style="color:#999; font-size:12px;">(当前用户)</span>` :
                `<button class="btn btn-danger" onclick="deleteUser('${user.id}')" style="padding: 5px 10px; font-size: 12px;">删除</button>`;

            html += `
                <tr>
                    <td>${user.username}</td>
                    <td>${user.email || '-'}</td>
                    <td>${roleSelect}</td>
                    <td>${user.records_count || 0}</td>
                    <td>${created}</td>
                    <td>${lastLogin}</td>
                    <td>${deleteBtn}</td>
                </tr>
            `;
        });
        container.innerHTML = html;
        updateSupabaseStatus('🟢 用户列表已更新', '#28a745');
    } catch (e) {
        console.error("加载用户列表失败:", e);
        container.innerHTML = `<tr><td colspan="6" style="text-align:center; color:red; padding:20px;">加载失败: ${e.message} (可能权限不足)</td></tr>`;
    }
}

async function changeUserRole(id, newRole) {
    if (!checkPermission()) return;
    if (!(await customConfirm(`确定将该用户的角色修改为 ${newRole} 吗？`))) {
        renderUserList();
        return;
    }

    try {
        updateSupabaseStatus('正在修改权限...', '#e6a23c');
        await dataAdapter.updateUserRole(id, newRole);
        await renderUserList();
        showToast("权限修改成功", 'success');
    } catch (e) {
        showToast("修改失败: " + e.message, 'error');
        renderUserList();
    }
}

async function deleteUser(id) {
    if (!checkPermission()) return;
    if (!(await customConfirm("确定删除该用户吗？此操作不可恢复！"))) return;

    try {
        updateSupabaseStatus('正在删除用户...', '#e6a23c');
        await dataAdapter.deleteUser(id);
        await renderUserList();
        showToast("用户已删除", 'success');
    } catch (e) {
        showToast("删除失败: " + e.message, 'error');
    }
}

async function batchAddLyrics() {
    if (!checkPermission()) return;
    const jsonStr = document.getElementById('batch-lyrics-json').value.trim();
    if (!jsonStr) return showToast("请输入JSON数据", 'warning');

    let data;
    try {
        data = JSON.parse(jsonStr);
    } catch (e) {
        try {
            const match = jsonStr.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
            if (match) {
                data = JSON.parse(match[0]);
            } else {
                throw new Error("未找到JSON");
            }
        } catch (innerE) {
            return showToast("JSON解析失败: " + e.message, 'error');
        }
    }

    try {
        const list = Array.isArray(data) ? data : [data];

        if (list.length === 0) return showToast("数据为空", 'warning');
        if (!(await customConfirm(`确定导入 ${list.length} 首歌曲的歌词吗？`))) return;

        updateSupabaseStatus(`正在批量导入歌词 (0/${list.length})...`, '#e6a23c');

        let successCount = 0;
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            try {
                const lyricsData = {
                    song: item.song,
                    songKo: item.songKo,
                    lines: item.lines || []
                };
                if (item.id) lyricsData.id = item.id;

                const savedData = await dataAdapter.saveLyrics(lyricsData);
                db.lyrics.push({
                    id: savedData.id,
                    song: savedData.song,
                    songKo: savedData.song_ko,
                    lines: savedData.lines || []
                });

                successCount++;
                updateSupabaseStatus(`正在批量导入歌词 (${successCount}/${list.length})...`, '#e6a23c');
            } catch (err) {
                console.error(`导入第 ${i + 1} 条失败:`, err);
            }
        }

        syncLocalCache();
        clearBatchLyricsInput();
        showToast(`批量导入完成: 成功 ${successCount}/${list.length}`, 'success');
    } catch (e) {
        console.error("执行过程中发生错误:", e);
        showToast("执行失败: " + e.message, 'error');
    }
}

async function batchAddLyricStyles() {
    if (!checkPermission()) return;
    const jsonStr = document.getElementById('batch-lyric-styles-json').value.trim();
    if (!jsonStr) return showToast("请输入JSON数据", 'warning');

    let data;
    try {
        data = JSON.parse(jsonStr);
    } catch (e) {
        try {
            const match = jsonStr.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
            if (match) {
                data = JSON.parse(match[0]);
            } else {
                throw new Error("未找到JSON");
            }
        } catch (innerE) {
            return showToast("JSON解析失败: 请确保只包含有效的 JSON。错误信息: " + e.message, 'error');
        }
    }

    try {
        const list = Array.isArray(data) ? data : [data];

        if (list.length === 0) return showToast("数据为空", 'warning');
        if (!(await customConfirm(`确定导入 ${list.length} 个样式吗？`))) return;

        updateSupabaseStatus(`正在批量导入样式 (0/${list.length})...`, '#e6a23c');

        let successCount = 0;
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (!item.id) {
                console.warn(`第 ${i + 1} 条数据缺少 id，跳过`);
                continue;
            }
            try {
                const styleData = {
                    id: item.id,
                    name: item.name || '',
                    kaomoji: item.kaomoji || '',
                    template: item.template || '',
                    css: item.css || ''
                };

                const savedData = await dataAdapter.saveLyricStyle(styleData);
                const frontendStyle = { id: savedData.id, ...savedData.style_data };

                // 处理可能的更新
                const existingIndex = db.lyricStyles.findIndex(s => s.id === savedData.id);
                if (existingIndex >= 0) {
                    db.lyricStyles[existingIndex] = frontendStyle;
                } else {
                    db.lyricStyles.push(frontendStyle);
                }

                successCount++;
                updateSupabaseStatus(`正在批量导入样式 (${successCount}/${list.length})...`, '#e6a23c');
            } catch (err) {
                console.error(`导入第 ${i + 1} 条失败:`, err);
            }
        }

        syncLocalCache();
        clearBatchLyricStylesInput();
        showToast(`批量导入完成: 成功 ${successCount}/${list.length}`, 'success');
    } catch (e) {
        console.error("执行过程中发生错误:", e);
        showToast("执行失败: " + e.message, 'error');
    }
}

async function batchAddBgm() {
    if (!checkPermission()) return;
    const jsonStr = document.getElementById('batch-bgm-json').value.trim();
    if (!jsonStr) return showToast("请输入JSON数据", 'warning');

    let data;
    try {
        data = JSON.parse(jsonStr);
    } catch (e) {
        try {
            const match = jsonStr.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
            if (match) {
                data = JSON.parse(match[0]);
            } else {
                throw new Error("未找到JSON");
            }
        } catch (innerE) {
            return showToast("JSON解析失败: " + e.message, 'error');
        }
    }

    try {
        const list = Array.isArray(data) ? data : [data];

        if (list.length === 0) return showToast("数据为空", 'warning');
        if (!(await customConfirm(`确定导入 ${list.length} 首音乐吗？`))) return;

        updateSupabaseStatus(`正在批量导入音乐 (0/${list.length})...`, '#e6a23c');

        let successCount = 0;
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            try {
                const bgmData = {
                    id: item.id,
                    name: item.name,
                    artist: item.artist,
                    url: item.url,
                    cover: item.cover
                };

                const savedData = await dataAdapter.saveBgm(bgmData);
                db.bgm.push(savedData);

                successCount++;
                updateSupabaseStatus(`正在批量导入音乐 (${successCount}/${list.length})...`, '#e6a23c');
            } catch (err) {
                console.error(`导入第 ${i + 1} 条失败:`, err);
            }
        }

        syncLocalCache();
        clearBatchBgmInput();
        showToast(`批量导入完成: 成功 ${successCount}/${list.length}`, 'success');
    } catch (e) {
        console.error("执行过程中发生错误:", e);
        showToast("执行失败: " + e.message, 'error');
    }
}

async function batchAddMembers() {
    if (!checkPermission()) return;
    const jsonStr = document.getElementById('batch-members-json').value.trim();
    if (!jsonStr) return showToast("请输入JSON数据", 'warning');

    let data;
    try {
        data = JSON.parse(jsonStr);
    } catch (e) {
        try {
            const match = jsonStr.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
            if (match) {
                data = JSON.parse(match[0]);
            } else {
                throw new Error("未找到JSON");
            }
        } catch (innerE) {
            return showToast("JSON解析失败: " + e.message, 'error');
        }
    }

    try {
        const list = Array.isArray(data) ? data : [data];

        if (list.length === 0) return showToast("数据为空", 'warning');
        if (!(await customConfirm(`确定导入 ${list.length} 位成员吗？`))) return;

        updateSupabaseStatus(`正在批量导入成员 (0/${list.length})...`, '#e6a23c');

        let successCount = 0;
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            try {
                const memberData = {
                    name: item.name,
                    displayName: item.displayName || item.display_name,
                    avatar: item.avatar,
                    nicknames: item.nicknames || []
                };
                if (item.id) memberData.id = item.id;

                const savedData = await dataAdapter.saveMember(memberData);
                db.members.push({
                    id: savedData.id,
                    name: savedData.name,
                    displayName: savedData.display_name,
                    avatar: savedData.avatar,
                    nicknames: savedData.nicknames || []
                });

                successCount++;
                updateSupabaseStatus(`正在批量导入成员 (${successCount}/${list.length})...`, '#e6a23c');
            } catch (err) {
                console.error(`导入第 ${i + 1} 条失败:`, err);
            }
        }

        syncLocalCache();
        clearBatchMembersInput();
        showToast(`批量导入完成: 成功 ${successCount}/${list.length}`, 'success');
    } catch (e) {
        console.error("执行过程中发生错误:", e);
        showToast("执行失败: " + e.message, 'error');
    }
}

async function batchAddAvatars() {
    if (!checkPermission()) return;

    const prefix = document.getElementById('batch-avatar-prefix').value.trim();
    const urlsText = document.getElementById('batch-avatar-urls').value.trim();

    if (!prefix) return showToast("请输入头像名称前缀", 'warning');
    if (!urlsText) return showToast("请输入图片URL", 'warning');

    const urls = urlsText.split('\n').map(u => u.trim()).filter(u => u);
    if (urls.length === 0) return showToast("没有有效的URL", 'warning');

    if (!(await customConfirm(`确定添加 ${urls.length} 个头像吗？`))) return;

    updateSupabaseStatus(`正在批量添加头像 (0/${urls.length})...`, '#e6a23c');

    let successCount = 0;
    for (let i = 0; i < urls.length; i++) {
        const url = urls[i];
        const num = (i + 1).toString().padStart(2, '0');
        const name = `${prefix}_${num}`;

        try {
            const savedData = await dataAdapter.saveAvatar({
                name: name,
                url: url
            });
            db.avatars.push(savedData);

            successCount++;
            updateSupabaseStatus(`正在批量添加头像 (${successCount}/${urls.length})...`, '#e6a23c');
        } catch (err) {
            console.error(`添加第 ${i + 1} 个头像失败:`, err);
        }
    }

    syncLocalCache();
    clearBatchAvatarInput();
    showToast(`批量添加完成: 成功 ${successCount}/${urls.length}`, 'success');
}

async function importRecordsFromJSON() {
    if (!checkPermission()) return;
    const jsonStr = document.getElementById('record-json-text').value.trim();
    if (!jsonStr) return showToast("请输入JSON数据", 'warning');

    let data;
    try {
        data = JSON.parse(jsonStr);
    } catch (e) {
        try {
            const match = jsonStr.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
            if (match) {
                data = JSON.parse(match[0]);
            } else {
                throw new Error("未找到JSON");
            }
        } catch (innerE) {
            return showToast("JSON解析失败: " + e.message, 'error');
        }
    }

    try {
        const list = Array.isArray(data) ? data : [data];

        if (list.length === 0) return showToast("数据为空", 'warning');
        if (!(await customConfirm(`确定导入 ${list.length} 条活动记录吗？`))) return;

        updateSupabaseStatus(`正在批量导入记录 (0/${list.length})...`, '#e6a23c');

        let userId = null;
        if (typeof CURRENT_USER_ID !== 'undefined' && CURRENT_USER_ID && CURRENT_USER_ID !== 'None') {
            userId = CURRENT_USER_ID;
        }

        let successCount = 0;
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (!item.date) {
                console.warn(`第 ${i + 1} 条记录缺少日期，已跳过`);
                continue;
            }

            try {
                let dayObj = db.days.find(d => d.date === item.date);
                if (!dayObj) {
                    await dataAdapter.saveDay({
                        date: item.date,
                        badges: {},
                        cover: '',
                        order: 0
                    });
                    dayObj = { date: item.date, badges: {}, cover: '', order: 0, records: [] };
                    db.days.push(dayObj);
                }
                if (!dayObj.records) dayObj.records = [];

                const recordData = {
                    id: item.id || Date.now().toString() + Math.random().toString(36).substr(2, 5),
                    time: item.time || '',
                    order: parseInt(item.order) || 0,
                    title: {
                        zh: item.title?.zh || item.title || '',
                        ko: item.title?.ko || ''
                    },
                    media: item.media || [],
                    contentHtml: item.contentHtml || '',
                    isFan: item.isFan || false,
                    createdBy: userId
                };

                if (typeof CURRENT_ROLE !== 'undefined' && CURRENT_ROLE === 'fan') {
                    recordData.isFan = true;
                }

                const savedData = await dataAdapter.saveRecord(recordData, item.date);
                dayObj.records.push({
                    id: savedData.id,
                    time: savedData.time,
                    order: savedData.order,
                    title: savedData.title,
                    media: savedData.media,
                    contentHtml: savedData.content_html,
                    isFan: savedData.is_fan,
                    createdBy: savedData.created_by
                });

                successCount++;
                updateSupabaseStatus(`正在批量导入记录 (${successCount}/${list.length})...`, '#e6a23c');

            } catch (err) {
                console.error(`导入 ${item.date} 的记录失败:`, err);
            }
        }

        syncLocalCache();
        clearRecordJSONInput();
        showToast(`批量导入完成: 成功 ${successCount}/${list.length}`, 'success');
    } catch (e) {
        console.error("执行过程中发生错误:", e);
        showToast("执行失败: " + e.message, 'error');
    }
}


// ========== 新增核心功能 ==========

// 缓存同步
async function syncLocalCache() {
    // 统一使用 data-adapter.js 中定义的 key，确保读写一致
    const CACHE_KEY = 'archive_data_cache_v2';
    const CACHE_TIME_KEY = 'archive_last_update_ts_v2';
    localStorage.setItem(CACHE_KEY, JSON.stringify(db));

    // 我们必须获取服务器的最新的 last_update_ts 以保持同步
    // 否则下次刷新 localTime != serverTime 就会全量拉取
    if (dataAdapter) {
        try {
            // 注意：由于我们在 data-adapter 中是通过 trigger 更新时间的，
            // 写入操作后立即获取可能存在微小的延迟，但在单用户场景下通常没问题。
            // 理想情况下，后端写入操作应该返回最新的时间戳。
            // 这里我们再次请求一次 get_last_update_time
            const newServerTime = await dataAdapter.getLastUpdateTime();
            if (newServerTime) {
                localStorage.setItem(CACHE_TIME_KEY, newServerTime);

                // 顺便更新界面的显示
                const timeEl = document.getElementById('db-last-update-time');
                if (timeEl) {
                    const date = new Date(newServerTime);
                    if (!isNaN(date.getTime())) {
                        timeEl.innerText = date.toLocaleString('zh-CN', { hour12: false });
                    } else {
                        timeEl.innerText = newServerTime;
                    }
                }
            }
        } catch (e) {
            console.warn("更新缓存时间戳失败", e);
        }
    }

    refreshUI();
}

// ========== 基础数据保存 ==========
async function saveDayConfig() {
    if (!checkPermission()) return;
    const dateInput = document.getElementById('day-date').value;
    if (!dateInput) return showToast("请选择日期", 'warning');

    // 处理多选日期
    const dates = dateInput.split(',').map(d => d.trim()).filter(d => d);
    if (dates.length === 0) return showToast("请选择有效日期", 'warning');

    const badges = {
        bubble: document.getElementById('day-b').checked,
        instagram: document.getElementById('day-i').checked,
        youtube: document.getElementById('day-y').checked,
        x: document.getElementById('day-x').checked
    };
    const cover = document.getElementById('day-cover').value.trim() || '';

    if (dates.length > 1 && !(await customConfirm(`确定要批量更新 ${dates.length} 个日期的配置吗？这将会覆盖这些日期的标识设置。`))) {
        return;
    }

    try {
        updateSupabaseStatus(`正在保存 ${dates.length} 个单日配置...`, '#e6a23c');

        let successCount = 0;
        for (let i = 0; i < dates.length; i++) {
            const date = dates[i];
            const dayData = {
                date: date,
                badges: badges,
                cover: cover
            };

            if (dates.length > 1 && !cover) {
                // 批量且未填封面时，尝试保留原封面
                const existingDay = db.days.find(d => d.date === date);
                if (existingDay && existingDay.cover) {
                    dayData.cover = existingDay.cover;
                }
            }

            const savedData = await dataAdapter.saveDay(dayData);

            const index = db.days.findIndex(d => d.date === date);
            if (index >= 0) {
                db.days[index] = { ...db.days[index], ...savedData, records: db.days[index].records || [] };
            } else {
                db.days.push({ ...savedData, records: [] });
            }
            successCount++;
        }

        syncLocalCache();
        cancelEditDay();
        showToast(dates.length > 1 ? `成功更新 ${successCount} 个日期配置` : "单日配置已保存", 'success');
    } catch (e) {
        showToast("保存失败: " + e.message, 'error');
    }
}

async function saveRecord() {
    if (!checkPermission()) return;
    const date = document.getElementById('rec-date').value;
    if (!date) return showToast("请选择日期", 'warning');

    const editingId = document.getElementById('rec-editing-id').value;
    const dayIndex = document.getElementById('rec-editing-day-index').value;

    const selectedTags = getSelectedTags('.record-tag');
    const zhTitleInput = document.getElementById('rec-title-zh');
    zhTitleInput.value = applyTagsToTitle(zhTitleInput.value, selectedTags);

    let isFan = document.querySelector('input[name="rec-isFan"]:checked')?.value === 'true';
    if (typeof CURRENT_ROLE !== 'undefined' && CURRENT_ROLE === 'fan') {
        isFan = true;
    }

    let userId = null;
    if (typeof CURRENT_USER_ID !== 'undefined' && CURRENT_USER_ID && CURRENT_USER_ID !== 'None') {
        userId = CURRENT_USER_ID;
    }

    const newRecord = {
        id: editingId || Date.now().toString() + Math.random().toString(36).substr(2, 5),
        time: document.getElementById('rec-time').value,
        order: parseInt(document.getElementById('rec-order').value) || 0,
        title: {
            zh: document.getElementById('rec-title-zh').value,
            ko: document.getElementById('rec-title-ko').value
        },
        media: collectMedia('rec-images', 'rec-videos'),
        contentHtml: document.getElementById('rec-content').value,
        isFan: isFan,
        createdBy: userId
    };

    try {
        updateSupabaseStatus('正在保存活动记录...', '#e6a23c');

        let dayObj = db.days.find(d => d.date === date);
        if (!dayObj) {
            const newDay = await dataAdapter.saveDay({ date: date, badges: {}, cover: '', order: 0 });
            dayObj = { date: date, badges: {}, cover: '', order: 0, records: [] };
            db.days.push(dayObj);
        }

        const savedData = await dataAdapter.saveRecord(newRecord, date);
        const frontendRecord = {
            id: savedData.id,
            time: savedData.time,
            order: savedData.order,
            title: savedData.title,
            media: savedData.media,
            contentHtml: savedData.content_html,
            isFan: savedData.is_fan,
            createdBy: savedData.created_by
        };

        if (!dayObj.records) dayObj.records = [];

        if (editingId && dayIndex !== '') {
            const oldDay = db.days[dayIndex];
            if (oldDay.date !== date) {
                oldDay.records = oldDay.records.filter(r => r.id !== editingId);
                dayObj.records.push(frontendRecord);
            } else {
                const rIndex = oldDay.records.findIndex(r => r.id === editingId);
                if (rIndex >= 0) oldDay.records[rIndex] = frontendRecord;
            }
        } else {
            dayObj.records.push(frontendRecord);
        }

        if (selectedTags.length > 0) {
            updateDayBadgesFromTags(date, selectedTags);
            await dataAdapter.saveDay(dayObj);
        }

        syncLocalCache();
        cancelEditRecord();
        showToast(editingId ? "活动记录已更新" : "活动记录已添加", 'success');
    } catch (e) {
        showToast("保存失败: " + e.message, 'error');
    }
}

async function deleteRecord(dayIndex, recordId) {
    if (!checkPermission()) return;
    if (!(await customConfirm("确定删除该活动记录吗？"))) return;

    try {
        updateSupabaseStatus('正在删除...', '#e6a23c');
        await dataAdapter.deleteRecord(recordId);

        if (db.days[dayIndex] && db.days[dayIndex].records) {
            db.days[dayIndex].records = db.days[dayIndex].records.filter(r => r.id !== recordId);
        }

        syncLocalCache();
        showToast('记录已删除', 'success');
    } catch (e) {
        showToast('删除失败: ' + e.message, 'error');
    }
}

async function deleteItem(type, index) {
    if (!checkPermission()) return;

    let item, name;
    if (type === 'days') {
        item = db.days[index];
        name = item.date;
    } else if (type === 'topics') {
        item = db.topics[index];
        name = item.title || item.id;
    } else {
        return;
    }

    if (!(await customConfirm(`确定删除 ${name} 吗？`))) return;

    try {
        updateSupabaseStatus('正在删除...', '#e6a23c');
        if (type === 'days') {
            await dataAdapter.deleteDay(item.date);
            db.days.splice(index, 1);
        } else if (type === 'topics') {
            await dataAdapter.deleteTopic(item.id);
            db.topics.splice(index, 1);
        }
        syncLocalCache();
        showToast('删除成功', 'success');
    } catch (e) {
        showToast('删除失败: ' + e.message, 'error');
    }
}

async function copyTopicRecordToTopic(sourceTopicId, recordId) {
    if (!checkPermission()) return;
    const sourceTopic = db.topics.find(t => t.id === sourceTopicId);
    if (!sourceTopic || !sourceTopic.records) return;

    const record = sourceTopic.records.find(r => r.id === recordId);
    if (!record) return;

    if (!db.topics || db.topics.length === 0) {
        showToast('请先创建至少一个专题', 'warning');
        return;
    }

    let topicOptions = db.topics.map(t => `<option value="${t.id}">${t.title || t.id}</option>`).join('');

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); z-index: 10001; display: flex; justify-content: center; align-items: center; backdrop-filter: blur(2px);';

    const dialog = document.createElement('div');
    dialog.style.cssText = 'background: white; padding: 24px; border-radius: 12px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); max-width: 400px; width: 90%;';

    dialog.innerHTML = `
        <h3 style="margin-top: 0; margin-bottom: 15px;">复制到专题活动</h3>
        <p style="margin-bottom: 15px; font-size: 14px; color: #666;">请选择目标专题：</p>
        <select id="copy-target-topic" style="width: 100%; padding: 8px; margin-bottom: 20px; border: 1px solid #ddd; border-radius: 4px;">
            ${topicOptions}
        </select>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
            <button id="copy-cancel" class="btn btn-warning" style="margin: 0; background: #6c757d;">取消</button>
            <button id="copy-confirm" class="btn btn-save" style="margin: 0;">确认复制</button>
        </div>
    `;

    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    return new Promise((resolve) => {
        const close = () => {
            overlay.remove();
            resolve();
        };

        overlay.querySelector('#copy-cancel').onclick = close;

        overlay.querySelector('#copy-confirm').onclick = async () => {
            const targetTopicId = overlay.querySelector('#copy-target-topic').value;
            if (!targetTopicId) return;

            const newRecord = {
                id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
                date: record.date || '',
                time: record.time,
                order: record.order,
                title: record.title,
                description: record.description || '',
                media: record.media,
                isFan: record.isFan,
                createdBy: record.createdBy
            };

            try {
                updateSupabaseStatus('正在复制到专题...', '#e6a23c');
                const savedData = await dataAdapter.saveTopicRecord(newRecord, targetTopicId);

                const targetTopic = db.topics.find(t => t.id === targetTopicId);
                if (targetTopic) {
                    if (!targetTopic.records) targetTopic.records = [];
                    targetTopic.records.push({
                        id: savedData.id,
                        date: savedData.date,
                        time: savedData.time,
                        order: savedData.order,
                        title: savedData.title,
                        description: savedData.description,
                        media: savedData.media,
                        isFan: savedData.is_fan,
                        createdBy: savedData.created_by
                    });
                }

                syncLocalCache();
                showToast('已成功复制到专题活动', 'success');
                close();
            } catch (e) {
                showToast('复制失败: ' + e.message, 'error');
            }
        };
    });
}

async function copyRecordToTopic(dayIndex, recordId) {
    if (!checkPermission()) return;
    const day = db.days[dayIndex];
    if (!day || !day.records) return;

    const record = day.records.find(r => r.id === recordId);
    if (!record) return;

    if (!db.topics || db.topics.length === 0) {
        showToast('请先创建至少一个专题', 'warning');
        return;
    }

    let topicOptions = db.topics.map(t => `<option value="${t.id}">${t.title || t.id}</option>`).join('');

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); z-index: 10001; display: flex; justify-content: center; align-items: center; backdrop-filter: blur(2px);';

    const dialog = document.createElement('div');
    dialog.style.cssText = 'background: white; padding: 24px; border-radius: 12px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); max-width: 400px; width: 90%;';

    dialog.innerHTML = `
        <h3 style="margin-top: 0; margin-bottom: 15px;">复制到专题活动</h3>
        <p style="margin-bottom: 15px; font-size: 14px; color: #666;">请选择目标专题：</p>
        <select id="copy-target-topic" style="width: 100%; padding: 8px; margin-bottom: 20px; border: 1px solid #ddd; border-radius: 4px;">
            ${topicOptions}
        </select>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
            <button id="copy-cancel" class="btn btn-warning" style="margin: 0; background: #6c757d;">取消</button>
            <button id="copy-confirm" class="btn btn-save" style="margin: 0;">确认复制</button>
        </div>
    `;

    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    return new Promise((resolve) => {
        const close = () => {
            overlay.remove();
            resolve();
        };

        overlay.querySelector('#copy-cancel').onclick = close;

        overlay.querySelector('#copy-confirm').onclick = async () => {
            const topicId = overlay.querySelector('#copy-target-topic').value;
            if (!topicId) return;

            const newRecord = {
                id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
                date: day.date,
                time: record.time,
                order: record.order,
                title: record.title,
                description: record.contentHtml || '',
                media: record.media,
                isFan: record.isFan,
                createdBy: record.createdBy
            };

            try {
                updateSupabaseStatus('正在复制到专题...', '#e6a23c');
                const savedData = await dataAdapter.saveTopicRecord(newRecord, topicId);

                const topic = db.topics.find(t => t.id === topicId);
                if (topic) {
                    if (!topic.records) topic.records = [];
                    topic.records.push({
                        id: savedData.id,
                        date: savedData.date,
                        time: savedData.time,
                        order: savedData.order,
                        title: savedData.title,
                        description: savedData.description,
                        media: savedData.media,
                        isFan: savedData.is_fan,
                        createdBy: savedData.created_by
                    });
                }

                syncLocalCache();
                showToast('已成功复制到专题活动', 'success');
                close();
            } catch (e) {
                showToast('复制失败: ' + e.message, 'error');
            }
        };
    });
}

function copyLyricStylePrompt() {
    const prompt = `请帮我生成一个 JSON 格式的歌词样式配置对象。该配置将被用于一个前端程序，通过动态注入 CSS 和替换 HTML 模板来渲染歌词卡片。

请严格按照以下 JSON 格式返回结果（不要包含 Markdown 代码块标记以外的文字）：

\`\`\`json
{
  "id": "style-[样式英文名]-[随机数字]",
  "name": "[样式中文名]",
  "kaomoji": "[可选的颜文字，如 🌸]",
  "template": "[单行 HTML 字符串，使用单引号或转义双引号]",
  "css": "[单行 CSS 字符串，使用类名限定样式范围]"
}
\`\`\`

**关键要求：**

1. **Template (HTML模板)**:
   - 必须包含一个最外层的容器 \`div\`，并给它一个**唯一的类名**（例如 \`lyric-card-neon\`），以防止样式冲突。
   - 使用以下占位符来动态插入内容：
     - \`{{zh}}\`: 中文歌词
     - \`{{ko}}\`: 韩文歌词
     - \`{{song}}\`: 歌曲名称
     - \`{{songKo}}\`: 歌曲韩文名（可选）
     - \`{{kaomoji}}\`: 颜文字（可选）
   - HTML 结构要扁平化，不要太深。

2. **CSS (样式代码)**:
   - **必须**使用模板中定义的唯一类名作为前缀（例如 \`.lyric-card-neon .zh { ... }\`），严禁使用全局标签选择器（如直接写 \`p { ... }\`）。
   - CSS 字符串必须压缩为一行。
   - 支持所有现代 CSS 属性（Flexbox, Grid, Gradient, Box-shadow, Animation 等）。
   - 容器高度尽量控制在200以内，防止页面溢出。

3.**装饰元素参考**:
   - 使用丰富的字体展现歌词之美
   - 使用css构建多种装饰元素，背景色，动画，特效，弹幕，边框，标题样式，分割线，加粗或特殊色彩
   - 加入装饰性的符号，文本，emoji
   - 容器高度尽量控制在200以内，防止页面溢出。

**示例参考：**

\`\`\`json
{
  "id": "style-[unique-id]",
  "name": "样式名称",
  "kaomoji": " 🌸",
  "template": "<div class=\\"my-style\\"><p class=\\"zh\\">{{zh}}</p><p class=\\"ko\\">{{ko}}</p></div>",
  "css": ".my-style { background: #fff; padding: 20px; } .my-style .zh { font-weight: bold; } .my-style .ko { color: #999; }"
}
\`\`\`

**请帮我生成一个 [在此处描述你想要的风格，例如：赛博朋克风格 / 复古拍立得风格 / 极简黑白风格] 的样式配置。**`;

    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(prompt)
            .then(() => showToast('已复制 AI 提示词', 'success'))
            .catch(err => {
                fallbackCopyLyricStyle(prompt);
            });
    } else {
        fallbackCopyLyricStyle(prompt);
    }
}

function fallbackCopyLyricStyle(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    try {
        document.execCommand('copy');
        showToast('已复制 AI 提示词', 'success');
    } catch (err) {
        showToast('复制失败', 'error');
    }
    document.body.removeChild(textarea);
}

// ========== 音乐管理 (BGM) ==========
function renderBgmList() {
    const tbody = document.getElementById('bgm-table-body');
    if (!tbody) return;

    if (!db.bgm || db.bgm.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#999; padding:20px;">暂无音乐</td></tr>';
        const paginationContainer = document.getElementById('bgm-pagination');
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }

    const pagination = paginationState.bgm;
    pagination.totalItems = db.bgm.length;
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);
    if (pagination.currentPage > totalPages && totalPages > 0) pagination.currentPage = totalPages;

    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = Math.min(startIndex + pagination.pageSize, db.bgm.length);
    const paginatedItems = db.bgm.slice(startIndex, endIndex);

    let html = '';
    paginatedItems.forEach((item, displayIndex) => {
        const originalIndex = startIndex + displayIndex;
        html += `
            <tr>
                <td class="text-truncate" title="${item.id}">${item.id}</td>
                <td class="text-truncate" title="${item.name}">${item.name}</td>
                <td class="text-truncate" title="${item.artist}">${item.artist}</td>
                <td><a href="${item.url}" target="_blank">链接</a></td>
                <td>${item.cover ? `<img src="${item.cover}" style="width:30px;height:30px;object-fit:cover;">` : '-'}</td>
                <td>
                    <button class="btn btn-edit" onclick="editBgm(${originalIndex})">编辑</button>
                    <button class="btn btn-danger" onclick="deleteBgm(${originalIndex})">删除</button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
    renderPagination('bgm-pagination', 'bgm', pagination.totalItems, pagination.currentPage, pagination.pageSize);
}

function editBgm(index) {
    const item = db.bgm[index];
    if (!item) return;

    showForm('bgm');
    document.getElementById('bgm-editing-indicator').style.display = 'inline-block';
    document.getElementById('bgm-editing-index').value = index;

    document.getElementById('bgm-id').value = item.id || '';
    document.getElementById('bgm-name').value = item.name || '';
    document.getElementById('bgm-artist').value = item.artist || '';
    document.getElementById('bgm-url').value = item.url || '';
    document.getElementById('bgm-cover').value = item.cover || '';

    updateBgmPreview();
    showTab('tab-bgm');
}

function cancelEditBgm() {
    hideForm('bgm');
    document.getElementById('bgm-editing-indicator').style.display = 'none';
    document.getElementById('bgm-editing-index').value = '';

    document.getElementById('bgm-id').value = '';
    document.getElementById('bgm-name').value = '';
    document.getElementById('bgm-artist').value = '';
    document.getElementById('bgm-url').value = '';
    document.getElementById('bgm-cover').value = '';

    updateBgmPreview();
}

function updateBgmPreview() {
    const url = document.getElementById('bgm-url').value.trim();
    const cover = document.getElementById('bgm-cover').value.trim();

    const audio = document.getElementById('bgm-audio-preview');
    const coverPreview = document.getElementById('bgm-cover-preview');

    if (url) {
        audio.src = url;
        audio.style.display = 'block';
    } else {
        audio.pause();
        audio.style.display = 'none';
    }

    if (cover) {
        coverPreview.style.backgroundImage = `url('${cover}')`;
        coverPreview.style.display = 'block';
    } else {
        coverPreview.style.display = 'none';
    }
}

function clearBatchBgmInput() {
    document.getElementById('batch-bgm-json').value = '';
}


// ========== 歌词管理 (Lyrics) ==========
function renderLyricsList() {
    const tbody = document.getElementById('lyrics-table-body');
    if (!tbody) return;

    if (!db.lyrics || db.lyrics.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#999; padding:20px;">暂无歌词</td></tr>';
        const paginationContainer = document.getElementById('lyrics-pagination');
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }

    const pagination = paginationState.lyrics;
    pagination.totalItems = db.lyrics.length;
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);
    if (pagination.currentPage > totalPages && totalPages > 0) pagination.currentPage = totalPages;

    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = Math.min(startIndex + pagination.pageSize, db.lyrics.length);
    const paginatedItems = db.lyrics.slice(startIndex, endIndex);

    let html = '';
    paginatedItems.forEach((item, displayIndex) => {
        const originalIndex = startIndex + displayIndex;
        html += `
            <tr>
                <td class="text-truncate" title="${item.song}">${item.song}</td>
                <td class="text-truncate" title="${item.songKo || ''}">${item.songKo || '-'}</td>
                <td>${item.lines ? item.lines.length : 0} 行</td>
                <td>
                    <button class="btn btn-edit" onclick="editLyrics(${originalIndex})">编辑</button>
                    <button class="btn btn-danger" onclick="deleteLyrics(${originalIndex})">删除</button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
    renderPagination('lyrics-pagination', 'lyrics', pagination.totalItems, pagination.currentPage, pagination.pageSize);
}

function editLyrics(index) {
    const item = db.lyrics[index];
    if (!item) return;

    showForm('lyrics');
    document.getElementById('lyrics-editing-indicator').style.display = 'inline-block';
    document.getElementById('lyrics-editing-index').value = index;

    document.getElementById('lyrics-song').value = item.song || '';
    document.getElementById('lyrics-song-ko').value = item.songKo || '';

    const container = document.getElementById('lyrics-lines-container');
    container.innerHTML = '';

    if (item.lines && item.lines.length > 0) {
        item.lines.forEach(line => {
            addLyricLine(line.zh, line.ko);
        });
    } else {
        addLyricLine(); // 至少添加一行
    }

    showTab('tab-lyrics');
}

function cancelEditLyrics() {
    hideForm('lyrics');
    document.getElementById('lyrics-editing-indicator').style.display = 'none';
    document.getElementById('lyrics-editing-index').value = '';

    document.getElementById('lyrics-song').value = '';
    document.getElementById('lyrics-song-ko').value = '';
    document.getElementById('lyrics-lines-container').innerHTML = '';
    addLyricLine();
}

function addLyricLine(zh = '', ko = '') {
    const container = document.getElementById('lyrics-lines-container');
    const div = document.createElement('div');
    div.className = 'lyric-line-item';
    div.style.cssText = 'display: flex; gap: 10px; margin-bottom: 5px; align-items: center;';
    div.innerHTML = `
        <input type="text" class="lyric-zh" placeholder="中文歌词" value="${zh.replace(/"/g, '"')}" style="flex: 1;">
        <input type="text" class="lyric-ko" placeholder="韩文歌词" value="${ko.replace(/"/g, '"')}" style="flex: 1;">
        <button class="btn btn-danger" onclick="this.parentElement.remove()" style="padding: 5px 10px;">✕</button>
    `;
    container.appendChild(div);
}

function clearBatchLyricsInput() {
    document.getElementById('batch-lyrics-json').value = '';
}


// ========== 歌词样式管理 (Lyric Styles) ==========
function renderLyricStylesList() {
    const tbody = document.getElementById('lyric-styles-table-body');
    if (!tbody) return;

    if (!db.lyricStyles || db.lyricStyles.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#999; padding:20px;">暂无样式</td></tr>';
        const paginationContainer = document.getElementById('lyric-styles-pagination');
        if (paginationContainer) paginationContainer.innerHTML = '';
        return;
    }

    const pagination = paginationState.lyricStyles;
    pagination.totalItems = db.lyricStyles.length;
    const totalPages = Math.ceil(pagination.totalItems / pagination.pageSize);
    if (pagination.currentPage > totalPages && totalPages > 0) pagination.currentPage = totalPages;

    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = Math.min(startIndex + pagination.pageSize, db.lyricStyles.length);
    const paginatedItems = db.lyricStyles.slice(startIndex, endIndex);

    let html = '';
    paginatedItems.forEach((item, displayIndex) => {
        const originalIndex = startIndex + displayIndex;
        html += `
            <tr>
                <td class="text-truncate" title="${item.id}">${item.id}</td>
                <td class="text-truncate" title="${item.name || ''}">${item.name || '-'}</td>
                <td>${item.kaomoji || '-'}</td>
                <td>
                    <button class="btn btn-edit" onclick="editLyricStyle(${originalIndex})">编辑</button>
                    <button class="btn btn-danger" onclick="deleteLyricStyle(${originalIndex})">删除</button>
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
    renderPagination('lyric-styles-pagination', 'lyricStyles', pagination.totalItems, pagination.currentPage, pagination.pageSize);
}

function editLyricStyle(index) {
    const item = db.lyricStyles[index];
    if (!item) return;

    showForm('lyric-styles');
    document.getElementById('lyric-style-editing-indicator').style.display = 'inline-block';
    document.getElementById('lyric-style-editing-index').value = index;

    document.getElementById('lyric-style-id').value = item.id || '';
    document.getElementById('lyric-style-name').value = item.name || '';
    document.getElementById('lyric-style-kaomoji').value = item.kaomoji || '';
    document.getElementById('lyric-style-template').value = item.template || '';
    document.getElementById('lyric-style-css').value = item.css || '';

    updateLyricStylePreview();
    showTab('tab-lyric-styles');
}

function cancelEditLyricStyle() {
    hideForm('lyric-styles');
    document.getElementById('lyric-style-editing-indicator').style.display = 'none';
    document.getElementById('lyric-style-editing-index').value = '';

    document.getElementById('lyric-style-id').value = '';
    document.getElementById('lyric-style-name').value = '';
    document.getElementById('lyric-style-kaomoji').value = '';
    document.getElementById('lyric-style-template').value = '';
    document.getElementById('lyric-style-css').value = '';

    document.getElementById('lyric-style-preview-container').innerHTML = '';
}

function updateLyricStylePreview() {
    const container = document.getElementById('lyric-style-preview-container');
    if (!container) return;

    const template = document.getElementById('lyric-style-template').value;
    const css = document.getElementById('lyric-style-css').value;
    const kaomoji = document.getElementById('lyric-style-kaomoji').value || '';

    if (!template) {
        container.innerHTML = '<span style="color:#999; line-height: 120px;">预览区域</span>';
        return;
    }

    // 模拟数据
    const mockData = {
        zh: "像星星一样闪耀的我的眼泪",
        ko: "별처럼 빛나는 나의 눈물이",
        song: "The Little Prince",
        songKo: "어린왕자",
        kaomoji: kaomoji
    };

    let html = template;
    Object.keys(mockData).forEach(key => {
        html = html.replace(new RegExp(`{{${key}}}`, 'g'), mockData[key]);
    });

    // 注入 CSS (为了不影响全局，我们需要限定范围或者使用 shadow dom，这里简单起见直接注入 style 标签，并假设用户写的 CSS 限定了类名)
    // 为了防止 ID 重复，我们给 style 标签一个特定的 ID
    let styleTag = document.getElementById('preview-style-tag');
    if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'preview-style-tag';
        document.head.appendChild(styleTag);
    }
    styleTag.textContent = css;

    container.innerHTML = html;
}

function clearBatchLyricStylesInput() {
    document.getElementById('batch-lyric-styles-json').value = '';
}


// ========== 辅助工具 (自动打标与数据迁移) ==========
async function autoTagAllRecords() {
    if (!checkPermission()) return;
    if (!(await customConfirm("此操作将扫描所有记录，这可能需要一点时间。确定继续吗？"))) return;

    try {
        updateSupabaseStatus('正在扫描并自动打标...', '#e6a23c');
        let updateCount = 0;

        for (let day of db.days) {
            if (!day.records || day.records.length === 0) continue;

            let badgesChanged = false;
            if (!day.badges) day.badges = {};

            for (let record of day.records) {
                const title = record.title?.zh || '';
                for (let tag of tags) {
                    if (tag.badge && title.includes(tag.name) && !day.badges[tag.badge]) {
                        day.badges[tag.badge] = true;
                        badgesChanged = true;
                    }
                }
            }

            if (badgesChanged) {
                await dataAdapter.saveDay({
                    date: day.date,
                    badges: day.badges,
                    cover: day.cover,
                    order: day.order
                });
                updateCount++;
            }
        }

        syncLocalCache();
        showToast(`打标完成，共更新了 ${updateCount} 天的配置`, 'success');
        document.getElementById('auto-tag-result').innerText = `成功更新了 ${updateCount} 天的标识配置。`;
    } catch (e) {
        showToast("自动打标失败: " + e.message, 'error');
    }
}

async function migrateIsFanFields() {
    if (!checkPermission()) return;
    if (!(await customConfirm("确定要为所有记录补充 isFan 字段吗？"))) return;

    try {
        updateSupabaseStatus('正在迁移数据...', '#e6a23c');
        let updateCount = 0;

        for (let day of db.days) {
            if (!day.records || day.records.length === 0) continue;
            for (let record of day.records) {
                if (record.isFan === undefined) {
                    record.isFan = false;
                    await dataAdapter.saveRecord({
                        id: record.id,
                        time: record.time,
                        order: record.order,
                        title: record.title,
                        media: record.media,
                        contentHtml: record.contentHtml,
                        isFan: record.isFan,
                        createdBy: record.createdBy
                    }, day.date);
                    updateCount++;
                }
            }
        }

        for (let topic of db.topics) {
            if (!topic.records || topic.records.length === 0) continue;
            for (let record of topic.records) {
                if (record.isFan === undefined) {
                    record.isFan = false;
                    await dataAdapter.saveTopicRecord({
                        id: record.id,
                        date: record.date,
                        time: record.time,
                        order: record.order,
                        title: record.title,
                        description: record.description,
                        media: record.media,
                        isFan: record.isFan,
                        createdBy: record.createdBy
                    }, topic.id);
                    updateCount++;
                }
            }
        }

        syncLocalCache();
        showToast(`迁移完成，更新了 ${updateCount} 条记录`, 'success');
        document.getElementById('migrate-result').innerText = `成功补充了 ${updateCount} 条记录的 isFan 字段。`;
    } catch (e) {
        showToast("迁移失败: " + e.message, 'error');
    }
}

// ========== 图床配置 ==========
// (配置功能已移除，保留变量以免报错)
function initImageHostConfig() {
    // 默认配置
    imageHostConfig = { prefix: 'https://archiveuploadpic.ryeo6ook.workers.dev/', enabled: true };
}

async function parseSocialLink(targetType) {
    if (!checkPermission()) return;

    // 优先使用 R2 密码，如果未定义则提示
    const r2Password = typeof ENV_R2_PASSWORD !== 'undefined' ? ENV_R2_PASSWORD : '';
    if (!r2Password) {
        return showToast('无法获取上传凭证，请确保已配置 R2 密码 (或以管理员身份登录)', 'warning');
    }

    let urlInputId = targetType === 'record' ? 'rec-smart-url' : 'topic-rec-smart-url';
    let btnId = targetType === 'record' ? 'btn-parse-record' : 'btn-parse-topic';

    const urlInput = document.getElementById(urlInputId);
    if (!urlInput) return;

    const targetUrl = urlInput.value.trim();
    if (!targetUrl) return showToast("请输入社交媒体链接", 'warning');

    const btn = document.getElementById(btnId);
    if (!btn) return;

    const originalText = btn.innerHTML;
    btn.innerHTML = '⏳ 解析并上传中...';
    btn.disabled = true;

    // 获取日期和类型用于 R2 路径
    let rawDate = '';
    let isFan = false;
    if (targetType === 'record') {
        rawDate = document.getElementById('rec-date').value;
        const fanRadio = document.querySelector('input[name="rec-isFan"]:checked');
        isFan = fanRadio ? fanRadio.value === 'true' : false;
    } else {
        rawDate = document.getElementById('topic-rec-date').value;
        const fanRadio = document.querySelector('input[name="topic-rec-isFan"]:checked');
        isFan = fanRadio ? fanRadio.value === 'true' : false;
    }

    // 如果没有选择日期，默认使用今天
    if (!rawDate) {
        rawDate = new Date().toISOString().split('T')[0];
    }
    const dateStr = rawDate.replace(/-/g, '').slice(2); // YYMMDD
    const category = isFan ? 'fancam' : 'officialcam';

    try {
        const response = await fetch('/api/parse-link', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                url: targetUrl,
                password: r2Password,
                category: category,
                dateStr: dateStr
            })
        });

        const data = await response.json();

        if (data.success) {
            let uploadedCount = data.media ? data.media.length : 0;

            // 填充文本
            if (data.text) {
                if (targetType === 'record') {
                    const contentEl = document.getElementById('rec-content');
                    if (contentEl && !contentEl.value) contentEl.value = data.text;
                } else {
                    const descEl = document.getElementById('topic-rec-desc');
                    if (descEl && !descEl.value) descEl.value = data.text;
                }
            }

            // 填充媒体
            if (data.media && data.media.length > 0) {
                const imgContainerId = targetType === 'record' ? 'rec-images' : 'topic-rec-images';
                const vidContainerId = targetType === 'record' ? 'rec-videos' : 'topic-rec-videos';

                const imgContainer = document.getElementById(imgContainerId);
                const vidContainer = document.getElementById(vidContainerId);

                data.media.forEach(m => {
                    if (m.type === 'image') {
                        if (imgContainer) {
                            const div = document.createElement('div');
                            div.className = 'media-input-group';
                            div.innerHTML = `<input type="text" placeholder="图片URL" value="${m.url}"> <button class="btn btn-danger" onclick="this.parentElement.remove()">✕</button>`;
                            imgContainer.appendChild(div);

                            // 触发输入事件以显示预览
                            setTimeout(() => {
                                const input = div.querySelector('input');
                                if (input) input.dispatchEvent(new Event('input', { bubbles: true }));
                            }, 100);
                        }
                    } else if (m.type === 'video') {
                        if (vidContainer) {
                            const div = document.createElement('div');
                            div.className = 'media-input-group';
                            div.innerHTML = `<input type="text" placeholder="按钮文字" style="flex:1" value="视频"><input type="text" placeholder="视频URL" value="${m.url}" style="flex:2"> <button class="btn btn-danger" onclick="this.parentElement.remove()">✕</button>`;
                            vidContainer.appendChild(div);
                        }
                    }
                });
            }

            showToast(`✅ 解析完成！共获取到 ${data.original_count || uploadedCount} 个媒体，成功上传 ${uploadedCount} 个。`, 'success');
            if (urlInput) urlInput.value = ''; // 清空输入框
        } else {
            showToast(`❌ 解析失败: ${data.error}`, 'error');
        }
    } catch (err) {
        console.error('智能解析错误:', err);
        showToast('❌ 请求服务器失败', 'error');
    } finally {
        if (btn) {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    }
}

let pickr = null;

document.addEventListener('DOMContentLoaded', function () {
    console.log('DOM Content Loaded');

    // 初始化 Pickr 颜色选择器
    try {
        const pickrContainer = document.getElementById('color-picker-container');
        if (pickrContainer && typeof Pickr !== 'undefined') {
            pickr = Pickr.create({
                el: pickrContainer,
                theme: 'classic',
                default: '#8a4fff',
                swatches: [
                    '#8a4fff',
                    '#0047AB',
                    '#F44336',
                    '#E91E63',
                    '#9C27B0',
                    '#673AB7',
                    '#3F51B5',
                    '#2196F3',
                    '#03A9F4',
                    '#00BCD4',
                    '#009688',
                    '#4CAF50',
                    '#8BC34A',
                    '#CDDC39',
                    '#FFEB3B',
                    '#FFC107',
                    '#FF9800',
                    '#FF5722',
                    '#795548',
                    '#9E9E9E',
                    '#607D8B',
                    '#000000',
                    '#FFFFFF'
                ],
                components: {
                    preview: true,
                    opacity: true,
                    hue: true,
                    interaction: {
                        hex: true,
                        rgba: true,
                        hsla: true,
                        hsva: true,
                        cmyk: true,
                        input: true,
                        clear: true,
                        save: true
                    }
                },
                i18n: {
                    'btn:save': '保存',
                    'btn:cancel': '取消',
                    'btn:clear': '清除'
                }
            });

            pickr.on('save', (color, instance) => {
                const hexColor = color ? color.toHEXA().toString() : '';
                const input = document.getElementById('top-color');
                if (input) {
                    input.value = hexColor;
                    pickr.hide();
                }
            });

            pickr.on('change', (color, source, instance) => {
                const hexColor = color ? color.toHEXA().toString() : '';
                const input = document.getElementById('top-color');
                if (input) {
                    input.value = hexColor;
                }
            });
        }
    } catch (e) {
        console.error("Pickr initialization error: ", e);
    }

    // 监听手动输入颜色，同步到 Pickr
    const colorInput = document.getElementById('top-color');
    if (colorInput && pickr) {
        colorInput.addEventListener('change', (e) => {
            pickr.setColor(e.target.value);
        });
    }

    // 初始化 Flatpickr
    try {
        let pluginsConfig = [];
        if (typeof monthSelectPlugin !== 'undefined') {
            pluginsConfig = [
                new monthSelectPlugin({
                    shorthand: true,
                    dateFormat: "Y-m",
                    altFormat: "Y年 m月",
                    theme: "light"
                })
            ];
        } else if (typeof flatpickr.plugins !== 'undefined' && typeof flatpickr.plugins.monthSelect !== 'undefined') {
            pluginsConfig = [
                flatpickr.plugins.monthSelect({
                    shorthand: true,
                    dateFormat: "Y-m",
                    altFormat: "Y年 m月",
                    theme: "light"
                })
            ];
        }

        // 1. 月份筛选 (单日配置)
        if (document.getElementById('day-filter-month')) {
            flatpickr("#day-filter-month", {
                plugins: pluginsConfig,
                locale: "zh",
                onChange: function (selectedDates, dateStr, instance) {
                    filterDays();
                }
            });
        }

        // 1.1 单日配置的多选日期
        if (document.getElementById('day-date')) {
            flatpickr("#day-date", {
                mode: "multiple",
                dateFormat: "Y-m-d",
                locale: "zh",
                allowInput: true
            });
        }

        // 2. 日期筛选 (活动记录)
        if (document.getElementById('record-filter-date')) {
            flatpickr("#record-filter-date", {
                dateFormat: "Y-m-d",
                locale: "zh",
                allowInput: true,
                onChange: function (selectedDates, dateStr, instance) {
                    filterRecords();
                }
            });
        }
        if (document.getElementById('fan-record-filter-date')) {
            flatpickr("#fan-record-filter-date", {
                dateFormat: "Y-m-d",
                locale: "zh",
                allowInput: true,
                onChange: function (selectedDates, dateStr, instance) {
                    resetPagination('fanRecords');
                    renderFanDailyRecords();
                }
            });
        }

        // 3. 月份筛选 (活动记录)
        if (document.getElementById('record-filter-month')) {
            flatpickr("#record-filter-month", {
                plugins: pluginsConfig,
                locale: "zh",
                onChange: function (selectedDates, dateStr, instance) {
                    filterRecords();
                }
            });
        }
        if (document.getElementById('fan-record-filter-month')) {
            flatpickr("#fan-record-filter-month", {
                plugins: pluginsConfig,
                locale: "zh",
                onChange: function (selectedDates, dateStr, instance) {
                    resetPagination('fanRecords');
                    renderFanDailyRecords();
                }
            });
        }
    } catch (e) {
        console.error("Flatpickr initialization error: ", e);
    }

    if (typeof loadTags === 'function') loadTags();
    if (typeof initImageHostConfig === 'function') initImageHostConfig();
    if (typeof initMobileFeatures === 'function') initMobileFeatures();

    loadAllData();

    let defaultTab = 'tab-day';
    if (typeof CURRENT_ROLE !== 'undefined' && CURRENT_ROLE === 'fan') {
        defaultTab = 'tab-fan-records';
    } else {
        defaultTab = 'tab-day';
    }

    showTab(defaultTab);
});
