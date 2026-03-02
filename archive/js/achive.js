let bgmList = [];
        let currentBgmIndex = 0;
        let isShuffle = false;
        let isMusicPlaying = false;
        // 在文件开头添加全局变量
        let tempRecordMap = {};       // 临时记录映射，用于点击查看详情
        let currentRecords = [];      // 当前显示的记录（全部）
        let currentFilteredRecords = []; // 筛选后的记录
        let currentFilter = 'all';    // 当前筛选状态: 'all', 'official', 'fan'
        let currentTitle = '';        // 当前标题
        let currentIsTopic = false;   // 是否是专题
        let currentColor = null;      // 当前颜色
        let currentBanner = null;     // 当前横幅
        let eventsData = [];
        let topicsData = [];
        let themesData = [];
        let avatarsData = []; // 头像库
        // 成员数据（可从data.json读取）
        let membersData = [];
        let lyricsData = []; // 歌词数据
        let lyricStylesData = []; // 歌词样式数据

        let currentThemeId = null;
        let currentYear = new Date().getFullYear();
        let currentMonth = new Date().getMonth() + 1;
        let pickerYear = currentYear;
        let touchStartX = 0;


        // 初始化音乐
        function initMusic() {
            const player = document.getElementById('bgmPlayer');

            // 从data中读取BGM列表
            if (window.bgmData && window.bgmData.length > 0) {
                bgmList = window.bgmData;
            } else if (typeof bgmData !== 'undefined') {
                bgmList = bgmData;
            }

            if (bgmList.length === 0) return;

            // 随机选择第一首
            currentBgmIndex = Math.floor(Math.random() * bgmList.length);
            player.src = bgmList[currentBgmIndex].url;

            // 更新显示
            updateMusicDisplay();
            renderMusicPlaylist();

            // 事件监听
            player.addEventListener('ended', function () {
                playNextBgm();
            });

            player.addEventListener('play', function () {
                isMusicPlaying = true;
                updatePlayPauseButton();
            });

            player.addEventListener('pause', function () {
                isMusicPlaying = false;
                updatePlayPauseButton();
            });

            player.addEventListener('error', function (e) {
                console.error('音乐加载失败', e);
                // 加载失败时自动切换到下一首
                playNextBgm();
            });
        }

        // 更新音乐显示
        function updateMusicDisplay() {
            if (bgmList.length === 0) return;

            const currentBgm = bgmList[currentBgmIndex];
            document.getElementById('currentMusicName').textContent = currentBgm.name;
            document.getElementById('currentMusicArtist').textContent = currentBgm.artist || '厉旭';

            const coverImg = document.getElementById('musicCoverImg');
            if (currentBgm.cover) {
                coverImg.src = currentBgm.cover;
            } else {
                coverImg.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" fill="%238a4fff"/><text x="40" y="50" font-size="30" text-anchor="middle" fill="white" dy=".3em">🎵</text></svg>';
            }

            // 更新播放列表中的激活状态
            document.querySelectorAll('.music-playlist-item').forEach((item, index) => {
                if (index === currentBgmIndex) {
                    item.classList.add('active');
                } else {
                    item.classList.remove('active');
                }
            });
        }

        // 渲染播放列表
        function renderMusicPlaylist() {
            const playlist = document.getElementById('musicPlaylist');
            if (bgmList.length === 0) {
                playlist.innerHTML = '<div style="text-align: center; color: var(--text-soft); padding: 20px;">暂无背景音乐</div>';
                return;
            }

            playlist.innerHTML = bgmList.map((bgm, index) => `
        <div class="music-playlist-item ${index === currentBgmIndex ? 'active' : ''}" onclick="playBgmByIndex(${index})">
            <div class="music-playlist-item-cover">
                <img src="${bgm.cover || 'data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'40\' height=\'40\' viewBox=\'0 0 40 40\'><rect width=\'40\' height=\'40\' fill=\'%238a4fff\'/><text x=\'20\' y=\'25\' font-size=\'14\' text-anchor=\'middle\' fill=\'white\' dy=\'.3em\'>🎵</text></svg>'}" alt="${bgm.name}">
            </div>
            <div class="music-playlist-item-info">
                <div class="music-playlist-item-name">${bgm.name}</div>
                <div class="music-playlist-item-artist">${bgm.artist || '厉旭'}</div>
            </div>
            ${index === currentBgmIndex ? '<span class="music-playlist-item-playing">▶</span>' : ''}
        </div>
    `).join('');
        }

        // 播放/暂停
        function togglePlayPause() {
            const player = document.getElementById('bgmPlayer');
            if (bgmList.length === 0) return;

            if (player.paused) {
                player.play();
            } else {
                player.pause();
            }
        }

        // 更新播放/暂停按钮
        function updatePlayPauseButton() {
            const btn = document.getElementById('playPauseBtn');
            if (btn) {
                btn.textContent = isMusicPlaying ? '⏸' : '▶';
            }
        }

        // 播放下一首
        function playNextBgm() {
            if (bgmList.length === 0) return;

            if (isShuffle) {
                // 随机播放
                let newIndex;
                do {
                    newIndex = Math.floor(Math.random() * bgmList.length);
                } while (bgmList.length > 1 && newIndex === currentBgmIndex);
                currentBgmIndex = newIndex;
            } else {
                // 顺序播放
                currentBgmIndex = (currentBgmIndex + 1) % bgmList.length;
            }

            playCurrentBgm();
        }

        // 播放上一首
        function playPreviousBgm() {
            if (bgmList.length === 0) return;

            if (isShuffle) {
                playNextBgm(); // 随机模式下，上一首也随机
            } else {
                currentBgmIndex = (currentBgmIndex - 1 + bgmList.length) % bgmList.length;
                playCurrentBgm();
            }
        }

        // 播放指定索引的音乐
        function playBgmByIndex(index) {
            if (index >= 0 && index < bgmList.length) {
                currentBgmIndex = index;
                playCurrentBgm();
            }
        }

        // 播放当前音乐
        function playCurrentBgm() {
            const player = document.getElementById('bgmPlayer');
            player.src = bgmList[currentBgmIndex].url;
            player.play();
            updateMusicDisplay();
        }

        // 切换随机模式
        function toggleShuffle() {
            isShuffle = !isShuffle;
            const shuffleBtn = document.getElementById('shuffleBtn');
            if (isShuffle) {
                shuffleBtn.classList.add('active');
            } else {
                shuffleBtn.classList.remove('active');
            }
        }

        // 打开音乐面板
        function openMusicPanel() {
            renderMusicPlaylist();
            document.getElementById('musicPanel').style.display = 'flex';
        }

        // 关闭音乐面板
        function closeMusicPanel(e) {
            if (!e || e.target.id === 'musicPanel') {
                document.getElementById('musicPanel').style.display = 'none';
            }
        }

        // 切换背景音乐开关
        function toggleMusic() {
            const toggle = document.getElementById('musicToggle');
            const player = document.getElementById('bgmPlayer');

            settings.musicEnabled = !settings.musicEnabled;
            saveSettings();

            if (settings.musicEnabled) {
                toggle.classList.add('active');
                if (bgmList.length > 0) {
                    player.src = bgmList[currentBgmIndex].url;
                    player.play().catch(e => console.log('自动播放被浏览器阻止'));
                }
            } else {
                toggle.classList.remove('active');
                player.pause();
            }
        }

        // 设置状态
        let settings = {
            showAvatar: false,
            avatarMode: 'specific', // 'specific', 'random', 'scheduled'
            specificAvatar: null,
            frequency: 'daily',
            showDate: false
        };

        function getPlatformLinkHtml(url, customText = null) {
            if (!url) return '';
            const u = url.toLowerCase();
            let info = { name: customText || '查看详情', icon: '🔗', color: '#8e8e93' };
            if (u.includes('youtube.com') || u.includes('youtu.be')) info = { name: customText || 'YouTube', icon: '▶️', color: '#FF0000' };
            else if (u.includes('bilibili.com') || u.includes('b23.tv')) info = { name: customText || 'Bilibili', icon: '📺', color: '#fb7299' };
            else if (u.includes('instagram.com')) info = { name: customText || 'Instagram', icon: '📸', color: '#E1306C' };
            else if (u.includes('weibo.com') || u.includes('weibo.cn')) info = { name: customText || '微博', icon: '📱', color: '#E6162D' };
            else if (u.includes('xiaohongshu.com') || u.includes('xhslink.com')) info = { name: customText || '小红书', icon: '📕', color: '#ff2442' };
            else if (u.includes('x.com') || u.includes('twitter.com')) info = { name: customText || 'X (Twitter)', icon: '𝕏', color: '#000000' };

            // 移除内联的 border-left，改为通过 data-color 属性传递颜色
            return `<a href="${url}" target="_blank" class="platform-btn" data-platform-color="${info.color}">
                <span class="icon">${info.icon}</span>
                <span>${info.name}</span>
            </a>`;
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

        window.onload = () => {
            loadSettings();
            loadDefaultData();
            setupSwipe();
            initFloatingMenuDrag();
            
            const lyricsContainer = document.getElementById('lyricsContainer');
            if (lyricsContainer) {
                lyricsContainer.addEventListener('click', function() {
                    renderLyrics();
                });
            }
        };

        // --- 悬浮菜单拖拽功能 ---
        function initFloatingMenuDrag() {
            const floatingBtn = document.getElementById('floatingMenuBtn');
            if (!floatingBtn) return;

            let isDragging = false;
            let hasMoved = false;
            let startX, startY;
            let initialX, initialY;

            // 恢复保存的位置
            const savedPos = localStorage.getItem('ryeowook-menu-pos');
            if (savedPos) {
                try {
                    const pos = JSON.parse(savedPos);
                    // 等待下一帧以确保元素已经渲染获取正确尺寸
                    setTimeout(() => {
                        const maxX = window.innerWidth - floatingBtn.offsetWidth;
                        const maxY = window.innerHeight - floatingBtn.offsetHeight;
                        const safeX = Math.min(Math.max(0, pos.x), maxX);
                        const safeY = Math.min(Math.max(0, pos.y), maxY);
                        
                        floatingBtn.style.left = safeX + 'px';
                        floatingBtn.style.top = safeY + 'px';
                        floatingBtn.style.right = 'auto';
                        floatingBtn.style.bottom = 'auto';
                    }, 0);
                } catch (e) {}
            }

            function dragStart(e) {
                if (e.type === 'touchstart') {
                    startX = e.touches[0].clientX;
                    startY = e.touches[0].clientY;
                } else {
                    startX = e.clientX;
                    startY = e.clientY;
                }
                
                const rect = floatingBtn.getBoundingClientRect();
                initialX = rect.left;
                initialY = rect.top;
                
                isDragging = true;
                hasMoved = false;
                
                floatingBtn.style.transition = 'none';
            }

            function dragMove(e) {
                if (!isDragging) return;
                
                let currentX, currentY;
                if (e.type === 'touchmove') {
                    currentX = e.touches[0].clientX;
                    currentY = e.touches[0].clientY;
                } else {
                    currentX = e.clientX;
                    currentY = e.clientY;
                }
                
                const diffX = currentX - startX;
                const diffY = currentY - startY;
                
                if (Math.abs(diffX) > 10 || Math.abs(diffY) > 10) {
                    hasMoved = true;
                }
                
                if (hasMoved) {
                    e.preventDefault();
                    
                    let newX = initialX + diffX;
                    let newY = initialY + diffY;
                    
                    const maxX = window.innerWidth - floatingBtn.offsetWidth;
                    const maxY = window.innerHeight - floatingBtn.offsetHeight;
                    
                    newX = Math.min(Math.max(0, newX), maxX);
                    newY = Math.min(Math.max(0, newY), maxY);
                    
                    floatingBtn.style.left = newX + 'px';
                    floatingBtn.style.top = newY + 'px';
                    floatingBtn.style.right = 'auto';
                    floatingBtn.style.bottom = 'auto';
                }
            }

            function dragEnd(e) {
                if (!isDragging) return;
                isDragging = false;
                
                floatingBtn.style.transition = 'all 0.3s ease';
                
                if (hasMoved) {
                    const rect = floatingBtn.getBoundingClientRect();
                    localStorage.setItem('ryeowook-menu-pos', JSON.stringify({
                        x: rect.left,
                        y: rect.top
                    }));
                } else {
                    openFloatingMenu();
                }
            }

            floatingBtn.addEventListener('mousedown', dragStart);
            document.addEventListener('mousemove', dragMove, { passive: false });
            document.addEventListener('mouseup', dragEnd);
            
            floatingBtn.addEventListener('touchstart', dragStart, { passive: true });
            document.addEventListener('touchmove', dragMove, { passive: false });
            document.addEventListener('touchend', dragEnd);
            
            window.addEventListener('resize', () => {
                if (floatingBtn.style.left) {
                    const rect = floatingBtn.getBoundingClientRect();
                    const maxX = window.innerWidth - floatingBtn.offsetWidth;
                    const maxY = window.innerHeight - floatingBtn.offsetHeight;
                    
                    let newX = Math.min(rect.left, maxX);
                    let newY = Math.min(rect.top, maxY);
                    
                    floatingBtn.style.left = newX + 'px';
                    floatingBtn.style.top = newY + 'px';
                }
            });
        }

        function showToast(message, icon = '✅') {
            let toast = document.getElementById('customToast');
            if (!toast) {
                toast = document.createElement('div');
                toast.id = 'customToast';
                toast.className = 'custom-toast';
                document.body.appendChild(toast);
            }
            
            toast.innerHTML = `<span class="custom-toast-icon">${icon}</span><span>${message}</span>`;
            toast.classList.add('show');
            
            if (toast.timeoutId) {
                clearTimeout(toast.timeoutId);
            }
            
            toast.timeoutId = setTimeout(() => {
                toast.classList.remove('show');
            }, 3000);
        }

        function updateLastUpdateTimeDisplay() {
            const display = document.getElementById('lastUpdateTimeDisplay');
            if (!display) return;
            
            const version = localStorage.getItem('ryeowook_archive_version_v2');
            if (version) {
                if (version.length === 32 && !version.includes('-')) {
                    display.innerText = '已同步最新数据';
                } else {
                    try {
                        let date;
                        if (/^\d+(\.\d+)?$/.test(version)) {
                            date = new Date(parseFloat(version) * 1000); 
                        } else {
                            date = new Date(version);
                        }
                        
                        if (!isNaN(date.getTime())) {
                            const y = date.getFullYear();
                            const m = String(date.getMonth() + 1).padStart(2, '0');
                            const d = String(date.getDate()).padStart(2, '0');
                            const h = String(date.getHours()).padStart(2, '0');
                            const min = String(date.getMinutes()).padStart(2, '0');
                            display.innerText = `更新于 ${y}-${m}-${d} ${h}:${min}`;
                        } else {
                            display.innerText = '已同步最新数据';
                        }
                    } catch (e) {
                        display.innerText = '已同步最新数据';
                    }
                }
            } else {
                display.innerText = '暂无更新记录';
            }
        }

        function openFloatingMenu() {
            updateLastUpdateTimeDisplay();
            document.getElementById('floatingMenuPanel').style.display = 'flex';
        }

        function closeFloatingMenu(e) {
            if (!e || e.target.id === 'floatingMenuPanel') {
                document.getElementById('floatingMenuPanel').style.display = 'none';
            }
        }

        function openMenuAction(action) {
            closeFloatingMenu();
            if (action === 'settings') {
                openSettingsPanel();
            } else if (action === 'theme') {
                openThemePanel();
            } else if (action === 'refresh') {
                refreshData();
            } else if (action === 'music') {
                openMusicPanel();
            }
        }

        async function refreshData() {
            const btnText = document.querySelector('.menu-item-text[data-action="refresh"]');
            const originalText = btnText ? btnText.innerText : '拉取数据';
            
            if (btnText) btnText.innerText = '更新中...';
            
            try {
                // Clear local version to force update
                localStorage.removeItem('ryeowook_archive_version_v2');
                localStorage.removeItem('ryeowook_archive_base_data_v2');
                localStorage.removeItem('ryeowook_archive_events_data_v2');
                
                // Reload data with force flag
                await loadDefaultData(true);
                
                showToast('已同步最新数据！', '☁️');
            } catch (e) {
                console.error(e);
                showToast('更新失败，请重试', '❌');
            } finally {
                if (btnText) btnText.innerText = originalText;
            }
        }

        function setupSwipe() {
            const swipeArea = document.getElementById('calendarSwipeArea');

            swipeArea.addEventListener('touchstart', (e) => {
                touchStartX = e.changedTouches[0].screenX;
            }, { passive: true });

            swipeArea.addEventListener('touchend', (e) => {
                const touchEndX = e.changedTouches[0].screenX;
                const diff = touchStartX - touchEndX;

                if (Math.abs(diff) > 50) {
                    changeMonth(diff > 0 ? 1 : -1);
                }
            }, { passive: true });
        }

        // 加载设置
        function loadSettings() {
            const saved = localStorage.getItem('ryeowook-settings');
            if (saved) {
                settings = JSON.parse(saved);
            } else {
                settings.musicEnabled = false; // 默认关闭
            }

            // 页面加载后，根据设置初始化音乐
            setTimeout(() => {
                if (settings.musicEnabled) {
                    document.getElementById('musicToggle').classList.add('active');
                    if (bgmList.length > 0) {
                        document.getElementById('bgmPlayer').src = bgmList[currentBgmIndex].url;
                    }
                }
            }, 500);
        }

        // 保存设置
        function saveSettings() {
            localStorage.setItem('ryeowook-settings', JSON.stringify(settings));
        }

        // 将 eventsData 增量合并
        function updateMonthEventsData(yearMonth, newDays) {
            // 在增量模式下，不应该直接清空整月数据，而是应该合并
            mergeDeltaData({ days: newDays });
        }

        // 应用基础数据
        function applyBaseData(data) {
            if (!data) return;
            if (data.topics) topicsData = data.topics;
            if (data.avatars) avatarsData = data.avatars;
            if (data.members) membersData = data.members;
            if (data.bgm) {
                bgmList = data.bgm;
                window.bgmData = bgmList;
                // 注意：如果需要在此处初始化音乐，可调用 initMusic()，但避免重复调用
            }
            if (data.themes) {
                themesData = data.themes.map((t, index) => ({
                    ...t,
                    id: t.id ? t.id.toString() : `theme_${index}`,
                    name: t.name || '未命名主题',
                    title: t.data?.title || t.title || t.name,
                    css: t.data?.css || t.css || '',
                    bannerImage: t.data?.bannerImage || t.bannerImage || '',
                    order: t.order || 0
                }));
            }
            if (data.lyrics) lyricsData = data.lyrics;
            if (data.lyricStyles) lyricStylesData = data.lyricStyles;
        }

        // 数据合并算法 (Delta Merge)
        function mergeDeltaData(delta) {
            // 处理 Days 和 Records
            if (delta.days && Array.isArray(delta.days)) {
                delta.days.forEach(newDay => {
                    if (newDay.isDeleted) {
                        // 删除 day
                        eventsData = eventsData.filter(d => d.date !== newDay.date);
                    } else {
                        // 查找现有 day
                        let existingDay = eventsData.find(d => d.date === newDay.date);
                        
                        if (!existingDay) {
                            // 新增 Day，初始化 records 数组以防为 undefined
                            existingDay = { ...newDay, records: [] };
                            eventsData.push(existingDay);
                        } else {
                            // 更新 Day 属性，但防止覆盖旧的 records 数组引用
                            const oldRecords = existingDay.records || [];
                            const { records: _, ...dayProps } = newDay;
                            Object.assign(existingDay, dayProps);
                            existingDay.records = oldRecords;
                        }

                        // 合并 records
                        if (newDay.records && Array.isArray(newDay.records)) {
                            newDay.records.forEach(newRecord => {
                                if (newRecord.isDeleted) {
                                    existingDay.records = existingDay.records.filter(r => r.id !== newRecord.id);
                                } else {
                                    const recordIndex = existingDay.records.findIndex(r => r.id === newRecord.id);
                                    if (recordIndex !== -1) {
                                        // 更新
                                        existingDay.records[recordIndex] = { ...existingDay.records[recordIndex], ...newRecord };
                                    } else {
                                        // 新增
                                        existingDay.records.push(newRecord);
                                    }
                                }
                            });
                        }
                    }
                });
                eventsData.sort((a, b) => a.date.localeCompare(b.date));
            }

            // 处理 Topics 和 Topic Records
            if (delta.topics && Array.isArray(delta.topics)) {
                delta.topics.forEach(newTopic => {
                    if (newTopic.isDeleted) {
                        topicsData = topicsData.filter(t => t.id !== newTopic.id);
                    } else {
                    let existingTopic = topicsData.find(t => t.id === newTopic.id);
                    if (!existingTopic) {
                        existingTopic = { ...newTopic, records: [] };
                        topicsData.push(existingTopic);
                    } else {
                        // 更新专题属性，防止 records 被覆盖
                        const oldRecords = existingTopic.records || [];
                        const { records: _, ...topicProps } = newTopic;
                        Object.assign(existingTopic, topicProps);
                        existingTopic.records = oldRecords;
                    }

                        if (newTopic.records && Array.isArray(newTopic.records)) {
                            newTopic.records.forEach(newRecord => {
                                if (newRecord.isDeleted) {
                                    existingTopic.records = existingTopic.records.filter(r => r.id !== newRecord.id);
                                } else {
                                    const recordIndex = existingTopic.records.findIndex(r => r.id === newRecord.id);
                                    if (recordIndex !== -1) {
                                        existingTopic.records[recordIndex] = { ...existingTopic.records[recordIndex], ...newRecord };
                                    } else {
                                        existingTopic.records.push(newRecord);
                                    }
                                }
                            });
                        }
                    }
                });
                topicsData.sort((a, b) => (a.order || 0) - (b.order || 0));
            }

            // 通用合并函数
            const mergeSimpleList = (currentList, deltaList, key = 'id') => {
                if (!deltaList || !Array.isArray(deltaList)) return currentList;
                let newList = [...currentList];
                deltaList.forEach(item => {
                    if (item.isDeleted) {
                        newList = newList.filter(existing => existing[key] !== item[key]);
                    } else {
                        const index = newList.findIndex(existing => existing[key] === item[key]);
                        if (index !== -1) {
                            newList[index] = { ...newList[index], ...item };
                        } else {
                            newList.push(item);
                        }
                    }
                });
                return newList;
            };

            if (delta.avatars) avatarsData = mergeSimpleList(avatarsData, delta.avatars);
            if (delta.members) membersData = mergeSimpleList(membersData, delta.members);
            if (delta.bgm) {
                bgmList = mergeSimpleList(bgmList, delta.bgm);
                window.bgmData = bgmList;
            }
            if (delta.themes) {
                const mappedThemes = delta.themes.map((t, index) => ({
                    ...t,
                    id: t.id ? t.id.toString() : `theme_${index}`,
                    name: t.name || '未命名主题',
                    title: t.data?.title || t.title || t.name,
                    css: t.data?.css || t.css || '',
                    bannerImage: t.data?.bannerImage || t.bannerImage || '',
                    order: t.order || 0
                }));
                themesData = mergeSimpleList(themesData, mappedThemes);
            }
            if (delta.lyrics) lyricsData = mergeSimpleList(lyricsData, delta.lyrics);
            if (delta.lyricStyles) lyricStylesData = mergeSimpleList(lyricStylesData, delta.lyricStyles);
        }

        // 缓存事件数据
        function saveEventsDataToCache() {
            try {
                localStorage.setItem('ryeowook_archive_events_data_v2', JSON.stringify(eventsData));
            } catch (e) {
                console.warn('缓存事件数据失败（可能超出配额）', e);
            }
        }

        async function loadDefaultData(force = false) {
            try {
                // 清理旧版本缓存
                localStorage.removeItem('ryeowook_archive_version');
                localStorage.removeItem('ryeowook_archive_base_data');
                localStorage.removeItem('ryeowook_archive_events_data');
                localStorage.removeItem('ryeowook_archive_loaded_months');

                // 1. 加载 data.json 作为基础数据源
                let baseData = null;
                let baseExportTime = null;
                try {
                    // 非强制模式下不加时间戳，利用浏览器缓存
                    const fallbackResp = await fetch('data.json?t=' + (force ? Date.now() : ''));
                    if (fallbackResp.ok) {
                        baseData = await fallbackResp.json();
                        baseExportTime = baseData.exportTime;
                        console.log('已加载 data.json, ExportTime:', baseExportTime);
                    }
                } catch (e) { console.warn('加载 data.json 失败', e); }

                // 2. 检查本地缓存
                // 逻辑：如果本地缓存比 data.json 新，则使用缓存（包含增量）。否则使用 data.json 重置。
                const cachedDataStr = !force ? localStorage.getItem('ryeowook_archive_base_data_v2') : null;
                const cachedEventsStr = !force ? localStorage.getItem('ryeowook_archive_events_data_v2') : null;
                const cachedVersion = !force ? localStorage.getItem('ryeowook_archive_version_v2') : null;

                let currentLocalVersion = null;
                let dataLoaded = false;
                let useCache = false;

                if (cachedDataStr && cachedVersion) {
                    if (!baseExportTime) {
                        useCache = true; // 无 data.json 或旧版无时间戳，保守策略使用缓存
                    } else if (cachedVersion > baseExportTime) {
                        useCache = true; // 缓存较新
                    } else {
                        console.log('检测到 data.json 更新 (Newer than cache)，丢弃旧缓存。');
                    }
                }

                if (useCache) {
                    try {
                        applyBaseData(JSON.parse(cachedDataStr));
                        if (cachedEventsStr) eventsData = JSON.parse(cachedEventsStr);
                        currentLocalVersion = cachedVersion;
                        dataLoaded = true;
                        console.log('使用本地缓存数据，版本:', currentLocalVersion);
                    } catch (e) { console.warn("缓存解析失败", e); }
                }

                // 如果未加载缓存（缓存不存在或已过期），则应用 data.json
                if (!dataLoaded && baseData) {
                    if (baseData.days) eventsData = baseData.days;
                    applyBaseData(baseData);
                    currentLocalVersion = baseExportTime;
                    dataLoaded = true;
                    console.log('使用 data.json 数据');
                }

                // 立即渲染
                if (dataLoaded) {
                    renderAll();
                    renderLyrics();
                }

                // 3. 后台请求版本检查
                let serverVersion = null;
                try {
                    const ts = Date.now();
                    const verUrl = force ? `/api/check_update?force=true&t=${ts}` : `/api/check_update?t=${ts}`;
                    const verResp = await fetch(verUrl);
                    if (verResp.ok) {
                        const verJson = await verResp.json();
                        serverVersion = verJson.version;
                    }
                } catch (e) {
                    console.warn('版本检查失败', e);
                }

                // 4. 如果服务器有更新，拉取增量数据
                if (serverVersion && serverVersion !== currentLocalVersion) {
                    console.log(`发现新数据 (Server: ${serverVersion}, Local: ${currentLocalVersion})，拉取增量...`);
                    const ts = Date.now();
                    let dataUrl = `/api/data?t=${ts}`;

                    // 如果有有效的本地版本号（无论是来自 data.json 还是缓存），则进行增量更新
                    // 确保版本号是时间戳格式
                    if (currentLocalVersion && (currentLocalVersion.includes('-') || /^\d+(\.\d+)?$/.test(currentLocalVersion)) && !force) {
                        dataUrl += `&since=${encodeURIComponent(currentLocalVersion)}`;
                    } else {
                        // 否则回退到全量（强制刷新或无法确定基准时间）
                        dataUrl += `&year=${currentYear}&month=${currentMonth}&force=true`;
                    }

                    let resp = await fetch(dataUrl);

                    if (resp.ok) {
                        const json = await resp.json();

                        // 合并增量数据
                        mergeDeltaData(json);

                        // 更新缓存
                        saveEventsDataToCache();
                        const baseDataToCache = {
                            topics: topicsData,
                            avatars: avatarsData,
                            members: membersData,
                            bgm: bgmList,
                            themes: themesData,
                            lyrics: lyricsData,
                            lyricStyles: lyricStylesData
                        };

                        try {
                            localStorage.setItem('ryeowook_archive_base_data_v2', JSON.stringify(baseDataToCache));
                            if (serverVersion) {
                                localStorage.setItem('ryeowook_archive_version_v2', serverVersion);
                            } else {
                                localStorage.setItem('ryeowook_archive_version_v2', Date.now().toString());
                            }
                        } catch (e) {
                            console.warn("保存缓存数据失败:", e);
                        }

                        // 重新渲染
                        renderAll();
                        renderLyrics();
                        showToast('已同步最新数据', '☁️');
                    }
                } else {
                    console.log('数据已是最新');
                }
                
                updateLastUpdateTimeDisplay();
            } catch (e) {
                console.warn("Load error", e);
            }
            
            // 注入精美的默认动态样式，防止数据文件中没有样式配置
            if (!lyricStylesData || lyricStylesData.length === 0) {
                lyricStylesData = [
                    {
                        "id": "style-gradient-01",
                        "name": "梦幻渐变",
                        "template": "<div class=\"lyric-card gradient-text\"><p class=\"zh\">{{zh}}</p><p class=\"ko\">{{ko}}</p><p class=\"song-info\"># {{song}}</p></div>",
                        "css": ".gradient-text { background: white; padding: 40px; text-align: center; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.05); } .gradient-text .zh { font-size: 1.6rem; font-weight: bold; background: linear-gradient(45deg, #ee9ca7, #ffdde1); -webkit-background-clip: text; -webkit-text-fill-color: transparent; margin-bottom: 10px; } .gradient-text .ko { color: #d1d1d1; font-size: 1rem; margin-bottom: 20px; } .gradient-text .song-info { margin-top: 20px; color: #ffafbd; font-size: 0.8rem; letter-spacing: 4px; text-transform: uppercase; }"
                    },
                    {
                        "id": "style-magazine-01",
                        "name": "杂志排版",
                        "kaomoji": " 🌸",
                        "template": "<div class=\"lyric-card magazine\"><span class=\"quote-mark\">“</span><p class=\"zh\">{{zh}} {{kaomoji}}</p><p class=\"ko\">{{ko}}</p><div class=\"footer\"><span class=\"badge\">NOW PLAYING</span><span class=\"song-name\">{{song}}</span></div></div>",
                        "css": ".magazine { border: 2px solid #1d1d1f; padding: 30px; max-width: 400px; position: relative; background: #fffdf9; margin: 0 auto; box-shadow: 10px 10px 0 rgba(0,0,0,0.1); } .magazine .quote-mark { font-size: 6rem; font-family: Georgia, serif; position: absolute; top: -20px; left: 10px; color: rgba(0,0,0,0.05); z-index: 0; pointer-events: none; } .magazine .zh { font-size: 1.5rem; font-weight: 800; line-height: 1.6; color: #1d1d1f; position: relative; z-index: 1; margin-bottom: 15px; } .magazine .ko { font-size: 0.9rem; color: #666; border-top: 1px dashed #ddd; padding-top: 15px; font-family: 'Noto Sans KR', sans-serif; } .magazine .footer { margin-top: 25px; display: flex; align-items: center; justify-content: flex-end; gap: 10px; } .magazine .badge { background: #1d1d1f; color: #fff; font-size: 10px; font-weight: 700; padding: 4px 8px; border-radius: 4px; letter-spacing: 1px; } .magazine .song-name { font-style: italic; font-weight: 700; font-size: 0.9rem; }"
                    },
                    {
                        "id": "style-zen-01",
                        "name": "极简禅意",
                        "template": "<div class=\"lyric-card zen\"><div class=\"divider\"></div><p class=\"zh\">{{zh}}</p><p class=\"ko\">{{ko}}</p><span class=\"song-title\">—— 《{{song}}》</span></div>",
                        "css": ".zen { text-align: center; font-family: 'Noto Serif SC', serif; color: #555; padding: 50px 30px; background: #fcfcfc; border-radius: 8px; border: 1px solid #f0f0f0; } .zen .divider { width: 30px; height: 3px; background: #ffb7c5; margin: 0 auto 30px; border-radius: 2px; } .zen .zh { font-size: 1.6rem; letter-spacing: 0.1em; margin-bottom: 12px; color: #333; font-weight: 500; } .zen .ko { font-size: 0.95rem; color: #aaa; letter-spacing: 0.05em; font-weight: 300; margin-bottom: 30px; } .zen .song-title { display: inline-block; font-size: 0.85rem; color: #bbb; border-bottom: 1px solid #eee; padding-bottom: 5px; }"
                    }
                ];
            }

            // 同理，如果没有歌词数据，提供一条测试数据以供预览样式
            if (!lyricsData || lyricsData.length === 0) {
                lyricsData = [{
                    "song": "樱花盛开时",
                    "songKo": "벚꽃が 필 때",
                    "lines": [
                        {
                            "ko": "冬を越えた蕾が 春の陽をあびて",
                            "zh": "越过冬天的花蕾 沐浴着春日的阳光"
                        }
                    ]
                }];
            }

            renderAll();
            renderLyrics();

            const savedThemeId = localStorage.getItem('ryeowook-theme-id');
            if (savedThemeId) {
                applyThemeById(savedThemeId, false);
            }
        }

        let isChangingMonth = false;
        async function changeMonth(delta) {
            if (isChangingMonth) return;
            isChangingMonth = true;

            let nextMonth = currentMonth + delta;
            let nextYear = currentYear;

            if (nextMonth > 12) {
                nextMonth = 1;
                nextYear++;
            } else if (nextMonth < 1) {
                nextMonth = 12;
                nextYear--;
            }

            const grid = document.getElementById('calendarGrid');
            grid.classList.add(delta > 0 ? 'sliding-left' : 'sliding-right');

            // 执行动画延迟
            await new Promise(resolve => setTimeout(resolve, 300));

            currentMonth = nextMonth;
            currentYear = nextYear;

            updateMonthDisplay();
            renderCalendar();
            grid.classList.remove('sliding-left', 'sliding-right');
            isChangingMonth = false;
        }

        function updateMonthDisplay() {
            document.getElementById('bigMonth').innerText = currentMonth.toString().padStart(2, '0');
            document.getElementById('yearDisplay').innerText = currentYear;
        }

        function openMonthPicker() {
            pickerYear = currentYear;
            document.getElementById('pickerYear').innerText = pickerYear;
            renderMonthGrid();
            document.getElementById('monthPickerOverlay').style.display = 'flex';
        }

        function closeMonthPicker(e) {
            if (!e || e.target.id === 'monthPickerOverlay') {
                document.getElementById('monthPickerOverlay').style.display = 'none';
            }
        }

        function changePickerYear(delta) {
            pickerYear += delta;
            document.getElementById('pickerYear').innerText = pickerYear;
            renderMonthGrid();
        }

        function renderMonthGrid() {
            const grid = document.getElementById('monthGrid');
            let html = '';

            for (let i = 1; i <= 12; i++) {
                const isActive = i === currentMonth && pickerYear === currentYear;
                html += `<div class="month-item ${isActive ? 'active' : ''}" onclick="selectMonth(${i})">${i}月</div>`;
            }

            grid.innerHTML = html;
        }

        async function selectMonth(month) {
            const nextYear = pickerYear;
            const nextMonth = month;
            
            currentMonth = nextMonth;
            currentYear = nextYear;
            updateMonthDisplay();
            renderCalendar();
            closeMonthPicker();
        }

        // 修改applyTheme函数，支持头像样式自定义
        function applyTheme(themeObj, saveToStorage = true) {
            if (!themeObj) return;

            const root = document.documentElement;

            if (themeObj.css) {
                const vars = themeObj.css.split(';').filter(v => v.trim());
                vars.forEach(v => {
                    const [prop, val] = v.split(':');
                    if (prop && val) {
                        root.style.setProperty(prop.trim(), val.trim());
                    }
                });
            }

            if (!root.style.getPropertyValue('--btn-bg')) {
                const primary = getComputedStyle(root).getPropertyValue('--primary').trim();
                if (primary) {
                    root.style.setProperty('--btn-bg', 'rgba(255, 255, 255, 0.9)');
                    root.style.setProperty('--btn-hover-bg', '#ffffff');
                    root.style.setProperty('--btn-text', 'var(--text-main)');
                }
            }

            if (themeObj.bannerImage) {
                document.getElementById('bannerContainer').style.backgroundImage = `url('${themeObj.bannerImage}')`;
            } else {
                document.getElementById('bannerContainer').style.backgroundImage = '';
            }

            currentThemeId = themeObj.id;
            if (saveToStorage) {
                localStorage.setItem('ryeowook-theme-id', themeObj.id);
            }

            updateThemePanelUI();
        }

        // 修改resetToDefaultTheme函数
        function resetToDefaultTheme() {
            const root = document.documentElement;
            root.removeAttribute('style');
            document.getElementById('bannerContainer').style.backgroundImage = '';

            // 移除主题自定义的头像样式
            const styleEl = document.getElementById('theme-avatar-style');
            if (styleEl) {
                styleEl.remove();
            }

            currentThemeId = null;
            localStorage.removeItem('ryeowook-theme-id');

            updateThemePanelUI();
            closeThemePanel();
        }


        function resetToDefaultTheme() {
            const root = document.documentElement;
            root.removeAttribute('style');
            document.getElementById('bannerContainer').style.backgroundImage = '';

            currentThemeId = null;
            localStorage.removeItem('ryeowook-theme-id');

            updateThemePanelUI();
            closeThemePanel();
        }

        function applyThemeById(id, saveToStorage = true) {
            if (id === 'default' || !id) {
                resetToDefaultTheme();
                return;
            }

            const theme = themesData.find(t => t.id === id || t.id.toString() === id.toString());
            if (theme) {
                applyTheme(theme, saveToStorage);
            } else {
                console.warn(`Theme not found: ${id}`);
            }
        }

        function openThemePanel() {
            const overlay = document.getElementById('themeOverlay');
            const list = document.getElementById('themeList');

            let html = '';

            const isDefaultActive = !currentThemeId;
            html += `
    <div class="theme-card ${isDefaultActive ? 'active' : ''}" onclick="applyThemeById('default')">
        <div class="theme-preview" style="background: linear-gradient(135deg, #f6f0ff, #e9e1ff);">
            <div class="theme-name">默认风格</div>
        </div>
        <div class="theme-info">
            <div>紫罗兰色系</div>
        </div>
    </div>
`;

            themesData.forEach(theme => {
                const isActive = currentThemeId == theme.id; // Allow loose comparison for ID
                let previewStyle = '';
                
                // Get fallback background (gradient or color) from CSS
                let fallback = 'var(--card-bg)';
                const bgMatch = theme.css?.match(/--banner-bg:\s*([^;]+)/);
                if (bgMatch) {
                    fallback = bgMatch[1];
                }

                if (theme.bannerImage) {
                    // Use multi-layer background: image on top, fallback (gradient/color) behind
                    // This ensures that if the image fails to load or is transparent, the theme color/gradient still shows
                    previewStyle = `background: url('${theme.bannerImage}') center/cover no-repeat, ${fallback};`;
                } else {
                    previewStyle = `background: ${fallback};`;
                }

                html += `
        <div class="theme-card ${isActive ? 'active' : ''}" onclick="applyThemeById('${theme.id}')">
            <div class="theme-preview" style="${previewStyle}">
                <div class="theme-name">${theme.name}</div>
            </div>
            <div class="theme-info">
                <div>${theme.title || theme.name}</div>
            </div>
        </div>
    `;
            });

            list.innerHTML = html;
            overlay.style.display = 'flex';
        }

        function closeThemePanel(e) {
            if (!e || e.target.id === 'themeOverlay') {
                document.getElementById('themeOverlay').style.display = 'none';
            }
        }

        function updateThemePanelUI() {
            const overlay = document.getElementById('themeOverlay');
            if (overlay.style.display === 'flex') {
                openThemePanel();
            }
        }

        // ==================== 设置面板功能 ====================

        function openSettingsPanel() {
            const overlay = document.getElementById('settingsOverlay');

            // 更新UI状态
            updateSettingsUI();

            // 渲染头像网格
            renderAvatarGrid();

            overlay.style.display = 'flex';
        }

        function closeSettingsPanel(e) {
            if (!e || e.target.id === 'settingsOverlay') {
                document.getElementById('settingsOverlay').style.display = 'none';
            }
        }

        function updateSettingsUI() {
            // 头像显示开关
            const avatarToggle = document.getElementById('avatarToggle');
            if (settings.showAvatar) {
                avatarToggle.classList.add('active');
                document.getElementById('avatarModeSection').style.display = 'block';
            } else {
                avatarToggle.classList.remove('active');
                document.getElementById('avatarModeSection').style.display = 'none';
            }

            // 日期显示开关
            const dateToggle = document.getElementById('dateToggle');
            if (settings.showDate) {
                dateToggle.classList.add('active');
            } else {
                dateToggle.classList.remove('active');
            }

            // 头像模式选择
            document.querySelectorAll('.radio-item').forEach(item => {
                item.classList.remove('selected');
                if (item.dataset.mode === settings.avatarMode) {
                    item.classList.add('selected');
                }
            });

            // 显示对应的设置区域
            document.getElementById('specificAvatarSection').style.display =
                settings.showAvatar && settings.avatarMode === 'specific' ? 'block' : 'none';
            document.getElementById('scheduledAvatarSection').style.display =
                settings.showAvatar && settings.avatarMode === 'scheduled' ? 'block' : 'none';

            // 频率选择
            document.getElementById('frequencySelect').value = settings.frequency;

            // 音乐开关
            const musicToggle = document.getElementById('musicToggle');
            if (settings.musicEnabled) {
                musicToggle.classList.add('active');
            } else {
                musicToggle.classList.remove('active');
            }
        }

        // 在页面加载时添加点击监听，用于启动音乐
        document.addEventListener('click', function initAudio() {
            if (settings.musicEnabled && bgmList.length > 0 && document.getElementById('bgmPlayer').paused) {
                document.getElementById('bgmPlayer').play().catch(() => { });
            }
        }, { once: true });

        function renderAvatarGrid() {
            const grid = document.getElementById('avatarGrid');

            if (avatarsData.length === 0) {
                grid.innerHTML = '<div style="grid-column: span 4; text-align: center; color: var(--text-soft); padding: 20px;">暂无头像数据，请在 data.json 中添加 avatars 字段</div>';
                return;
            }

            grid.innerHTML = avatarsData.map((avatar, index) => `
            <div class="avatar-option ${settings.specificAvatar === avatar.url ? 'selected' : ''}" 
                 onclick="selectSpecificAvatar('${avatar.url}')">
                <img src="${avatar.url}" alt="${avatar.name || '头像 ' + (index + 1)}" loading="lazy">
            </div>
        `).join('');
        }

        function toggleAvatarDisplay() {
            settings.showAvatar = !settings.showAvatar;
            saveSettings();
            updateSettingsUI();
        }

        function toggleDateDisplay() {
            settings.showDate = !settings.showDate;
            saveSettings();
            updateSettingsUI();
        }

        function selectAvatarMode(mode) {
            settings.avatarMode = mode;
            saveSettings();
            updateSettingsUI();
        }

        function selectSpecificAvatar(url) {
            settings.specificAvatar = url;
            saveSettings();
            renderAvatarGrid();
        }

        function updateFrequency() {
            settings.frequency = document.getElementById('frequencySelect').value;
            saveSettings();
        }

        // 获取当前应该显示的头像
        function getCurrentAvatar() {
            if (!settings.showAvatar || avatarsData.length === 0) return null;

            switch (settings.avatarMode) {
                case 'specific':
                    return settings.specificAvatar || avatarsData[0]?.url || null;
                case 'random':
                    // 每次调用都随机
                    const randomIndex = Math.floor(Math.random() * avatarsData.length);
                    return avatarsData[randomIndex]?.url || null;
                case 'scheduled':
                    return getScheduledAvatar();
                default:
                    return null;
            }
        }

        // 定期更换头像逻辑
        function getScheduledAvatar() {
            if (avatarsData.length === 0) return null;

            const now = new Date();
            let seed;

            switch (settings.frequency) {
                case 'daily':
                    seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
                    break;
                case 'weekly':
                    // 获取本周第一天
                    const dayOfWeek = now.getDay() || 7;
                    const monday = new Date(now);
                    monday.setDate(now.getDate() - dayOfWeek + 1);
                    seed = monday.getFullYear() * 10000 + (monday.getMonth() + 1) * 100 + monday.getDate();
                    break;
                case 'monthly':
                    seed = now.getFullYear() * 100 + (now.getMonth() + 1);
                    break;
                default:
                    seed = now.getDate();
            }

            // 使用种子生成伪随机索引
            const index = seed % avatarsData.length;
            return avatarsData[index]?.url || null;
        }

        function renderAll() {
            updateMonthDisplay();
            renderTopicBar();
            renderCalendar();
        }

        // 渲染随机歌词
        function renderLyrics() {
            const container = document.getElementById('lyricsContainer');
            if (!lyricsData || lyricsData.length === 0) {
                container.style.display = 'none';
                return;
            }

            container.style.display = 'flex';

            // 随机选择一首歌
            const randomSongIndex = Math.floor(Math.random() * lyricsData.length);
            const song = lyricsData[randomSongIndex];

            // 随机选择一句歌词
            if (!song.lines || song.lines.length === 0) return;
            const randomLineIndex = Math.floor(Math.random() * song.lines.length);
            const line = song.lines[randomLineIndex];

            // 随机选择一个样式
            let style = null;
            if (lyricStylesData && lyricStylesData.length > 0) {
                const randomStyleIndex = Math.floor(Math.random() * lyricStylesData.length);
                style = lyricStylesData[randomStyleIndex];
            }

            // --- 新增：处理动态模板样式 (Template + CSS) ---
            if (style && style.template && style.css) {
                // 1. 注入 CSS
                let styleTag = document.getElementById('dynamic-lyric-style');
                if (!styleTag) {
                    styleTag = document.createElement('style');
                    styleTag.id = 'dynamic-lyric-style';
                    document.head.appendChild(styleTag);
                }
                styleTag.textContent = style.css;

                // 2. 准备数据
                let html = style.template;
                const dataMap = {
                    '{{zh}}': line.zh || '',
                    '{{ko}}': line.ko || '',
                    '{{song}}': song.song || '',
                    '{{songKo}}': song.songKo || '',
                    '{{kaomoji}}': style.kaomoji || ''
                };

                // 3. 替换占位符
                for (const [key, value] of Object.entries(dataMap)) {
                    // 使用全局替换，防止模板中有多次引用
                    html = html.split(key).join(value);
                }

                // 4. 渲染 HTML
                container.innerHTML = html;
                
                // 清除可能存在的旧样式内联设置（如果之前是旧样式）
                container.removeAttribute('style');
                container.style.display = 'flex'; // 保持显示
                
                return; // 新逻辑执行完直接返回
            }
            
            // --- 兼容旧逻辑：如果不是模板样式，使用默认结构 ---
            
            // 恢复默认结构（如果之前被新样式覆盖了）
            // 检查是否存在必要的ID，如果不存在说明被覆盖了，需要重建
            if (!document.getElementById('lyricsLineKo')) {
                container.innerHTML = `
                    <div id="lyricsContent" class="lyrics-content">
                        <div id="lyricsLineKo" class="lyrics-line-ko"></div>
                        <div id="lyricsLineZh" class="lyrics-line-zh"></div>
                    </div>
                    <div id="lyricsDivider" class="lyrics-divider"></div>
                    <div id="lyricsSource" class="lyrics-source"></div>
                `;
            }

            // 获取DOM元素
            const koEl = document.getElementById('lyricsLineKo');
            const zhEl = document.getElementById('lyricsLineZh');
            const sourceEl = document.getElementById('lyricsSource');
            const dividerEl = document.getElementById('lyricsDivider');
            
            // 清除动态CSS样式（避免污染）
            const styleTag = document.getElementById('dynamic-lyric-style');
            if (styleTag) styleTag.textContent = '';

            // 基础文本内容
            let koText = line.ko || '';
            let zhText = line.zh || '';
            
            // 应用样式 - 只针对文字本身
            if (style) {
                // 添加颜文字
                if (style.kaomoji) {
                    // 随机决定加在韩文还是中文后，或者不加
                    if (Math.random() > 0.5) {
                        koText += style.kaomoji;
                    } 
                }

                // 韩文样式 (主样式)
                if (style.color && style.color.includes('gradient')) {
                    koEl.style.background = style.color;
                    koEl.style.webkitBackgroundClip = 'text';
                    koEl.style.webkitTextFillColor = 'transparent';
                    koEl.style.color = 'transparent'; // fallback
                } else {
                    koEl.style.background = '';
                    koEl.style.webkitBackgroundClip = '';
                    koEl.style.webkitTextFillColor = '';
                    koEl.style.color = style.color || 'var(--text-main)';
                }

                // 字体样式
                koEl.style.fontStyle = style.fontStyle || 'italic'; // 默认italic
                koEl.style.fontWeight = style.fontWeight || '700';
                
                // 中文和来源样式 (副样式)
                if (style.subColor) {
                    zhEl.style.color = style.subColor;
                    sourceEl.style.color = style.subColor;
                    dividerEl.style.backgroundColor = style.subColor;
                } else {
                    zhEl.style.color = '';
                    sourceEl.style.color = '';
                    dividerEl.style.backgroundColor = '';
                }
            } else {
                // 默认样式重置
                koEl.style.background = '';
                koEl.style.webkitBackgroundClip = '';
                koEl.style.webkitTextFillColor = '';
                koEl.style.color = '';
                koEl.style.fontStyle = '';
                koEl.style.fontWeight = '';
                zhEl.style.color = '';
                sourceEl.style.color = '';
                dividerEl.style.backgroundColor = '';
            }

            // 更新文本
            koEl.innerText = koText;
            zhEl.innerText = zhText;
            sourceEl.innerText = `${song.song} ${song.songKo ? song.songKo : ''}`;
        }

        function renderTopicBar() {
            const bar = document.getElementById('topicBar');
            bar.innerHTML = topicsData
                .filter(t => !t.is_hidden && !t.isHidden) // 过滤掉隐藏的专题
                .map(t =>
                    `<span class="topic-tag" style="color:${t.color}" onclick="handleTopicClick('${t.id}')">${t.title}</span>`
                ).join('');
        }

        function renderCalendar() {
            const grid = document.getElementById('calendarGrid');
            grid.innerHTML = '';
            const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
            let firstDay = new Date(currentYear, currentMonth - 1, 1).getDay() || 7;

            for (let s = 1; s < firstDay; s++) {
                const empty = document.createElement('div');
                grid.appendChild(empty);
            }

            for (let i = 1; i <= daysInMonth; i++) {
                const dateStr = `${currentYear}-${currentMonth.toString().padStart(2, '0')}-${i.toString().padStart(2, '0')}`;
                const dayData = eventsData.find(d => d.date === dateStr);
                const cell = document.createElement('div');
                cell.className = 'day-cell';

                let coverUrl = dayData?.cover || (dayData?.records ? getCoverFromRecords(dayData.records) : null);
                if (coverUrl) cell.style.backgroundImage = `url(${coverUrl})`;

                cell.innerHTML = `<span class="day-num">${i}</span>`;

                if (dayData?.badges) {
                    let bHtml = '<div class="badge-group">';
                    if (dayData.badges.bubble) bHtml += '<span class="badge-icon bubble">B</span>';
                    if (dayData.badges.youtube) bHtml += '<span class="badge-icon youtube">Y</span>';
                    if (dayData.badges.instagram) bHtml += '<span class="badge-icon instagram">I</span>';
                    cell.innerHTML += bHtml + '</div>';
                }

                cell.onclick = () => dayData ? showDetailPage(dayData.records, dateStr) : null;
                grid.appendChild(cell);
            }
        }

        function getCoverFromRecords(records) {
            for (const r of records) {
                const img = (r.media || []).find(m => m.type === 'image' || !m.type);
                if (img) return img.url;
            }
            return null;
        }

        function handleTopicClick(id) {
            const t = topicsData.find(x => x.id === id);
            if (t) showDetailPage(t.records, t.title, true, t.color, t.banner);
        }

        function buildTitleHtml(titleObj) {
            if (!titleObj) return '';

            let html = '';

            if (titleObj.zh && titleObj.zh.trim()) {
                html += `<div class="record-title-zh">${escapeHtml(titleObj.zh)}</div>`;
            }

            if (titleObj.ko && titleObj.ko.trim()) {
                html += `<div class="record-title-ko">${escapeHtml(titleObj.ko)}</div>`;
            }

            return html;
        }

        // 修改processContent中的评论头像部分，并增加短代码支持
        function processContent(content, record, isDetail = true) {
            if (!content) return '';

            // 提前处理视频短代码
            const bilibiliRegex = /\[bilibili:([a-zA-Z0-9_]+)(?::([^\]]+))?\]/g;
            const youtubeRegex = /\[youtube:([a-zA-Z0-9_-]+)(?::([^\]]+))?\]/g;

            content = content.replace(bilibiliRegex, (match, bvid, param) => {
                if (!isDetail) return '\n<span class="video-placeholder">▶️ 包含视频，点击查看</span>\n';
                const isVertical = param && (param === 'v' || param === 'vertical' || param === '9:16');
                const ratioClass = isVertical ? 'ratio-9-16' : '';
                return `\n<div class="video-wrapper ${ratioClass}"><iframe src="https://player.bilibili.com/player.html?bvid=${bvid}&high_quality=1&danmaku=0" scrolling="no" border="0" frameborder="no" framespacing="0" allowfullscreen="true"></iframe></div>\n`;
            });

            content = content.replace(youtubeRegex, (match, ytid, param) => {
                if (!isDetail) return '\n<span class="video-placeholder">▶️ 包含视频，点击查看</span>\n';
                const isVertical = param && (param === 'v' || param === 'vertical' || param === '9:16');
                const ratioClass = isVertical ? 'ratio-9-16' : '';
                return `\n<div class="video-wrapper ${ratioClass}"><iframe src="https://www.youtube.com/embed/${ytid}" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>\n`;
            });

            const lines = content.split('\n');
            const processedLines = lines.map(line => {
                line = line.trim();
                if (!line) return '';

                // 如果是刚刚生成的视频 div 或占位符，直接返回
                if (line.startsWith('<div class="video-wrapper') || line.startsWith('<span class="video-placeholder')) {
                    return line;
                }

                const commentMatch = line.match(/^([^\s:：]+)?[评论]?[：:]?\s*(.*)$/);

                if (commentMatch) {
                    const prefix = commentMatch[1] || '';
                    const commentText = commentMatch[2].trim();

                    const hasCommentIndicator = line.includes('评论') || line.includes('评论：');

                    if (hasCommentIndicator && commentText) {
                        let commenter = '厉旭';

                        const members = [
                            { names: ['希澈', '金希澈', 'heechul', 'Heechul'], display: '希澈' },
                            { names: ['利特', '朴正洙', 'teuk', 'Leeteuk'], display: '利特' },
                            { names: ['艺声', '金钟云', 'yesung', 'Yesung'], display: '艺声' },
                            { names: ['神童', '申东熙', 'shindong', 'Shindong'], display: '神童' },
                            { names: ['银赫', '李赫宰', 'eunhyuk', 'Eunhyuk'], display: '银赫' },
                            { names: ['东海', '李东海', 'donghae', 'Donghae'], display: '东海' },
                            { names: ['始源', '崔始源', 'siwon', 'Siwon'], display: '始源' },
                            { names: ['厉旭', '金厉旭', 'ryeowook', 'Ryeowook'], display: '厉旭' },
                            { names: ['圭贤', '曺圭贤', 'kyuhyun', 'Kyuhyun'], display: '圭贤' }
                        ];

                        for (const member of members) {
                            for (const name of member.names) {
                                if (prefix.includes(name) || line.startsWith(name)) {
                                    commenter = member.display;
                                    break;
                                }
                            }
                            if (commenter !== '厉旭') break;
                        }

                        const commenterClass = commenter === '厉旭' ? 'comment-self' : 'comment-other';

                        // 使用新的头像HTML
                        const avatarHtml = getMemberAvatarHtml(commenter, 'small');

                        return '<div class="comment-card ' + commenterClass + '" data-commenter="' + commenter + '"><div class="comment-avatar">' + avatarHtml + '</div><div class="comment-content"><span class="commenter-name">' + escapeHtml(commenter) + '</span><span class="comment-text">' + escapeHtml(commentText) + '</span></div></div>';
                    }
                }

                let processedLine = processHashtags(line);
                processedLine = processInternalLinks(processedLine);
                
                // 处理普通 HTTP 链接，将其转换为可点击的 <a> 标签
                // 为了兼容不支持后行断言的浏览器，先提取 iframe/标签 内容，替换文本后再恢复
                const tagMatches = [];
                processedLine = processedLine.replace(/<[^>]+>/g, (match) => {
                    tagMatches.push(match);
                    return `__TAG_PLACEHOLDER_${tagMatches.length - 1}__`;
                });

                const urlRegex = /(https?:\/\/[^\s<]+)/g;
                processedLine = processedLine.replace(urlRegex, (url) => {
                    return `<a href="${url}" target="_blank" class="content-link" onclick="event.stopPropagation()">${url}</a>`;
                });

                tagMatches.forEach((match, index) => {
                    processedLine = processedLine.replace(`__TAG_PLACEHOLDER_${index}__`, match);
                });

                return `<div class="normal-text">${processedLine}</div>`;
            }).filter(html => html);

            return processedLines.join('');
        }

        function processInternalLinks(text) {
            if (!text) return '';
            
            // 匹配 [显示文本](topic:topic_id) 或 [显示文本](date:2026-01-01)
            const linkRegex = /\[(.*?)\]\((topic|date):([a-zA-Z0-9\-_]+)\)/g;
            
            return text.replace(linkRegex, function(match, displayText, type, id) {
                return `<a href="javascript:void(0)" class="internal-link link-${type}" onclick="handleInternalLink('${type}', '${id}'); event.stopPropagation();">${escapeHtml(displayText)}</a>`;
            });
        }

        async function handleInternalLink(type, id) {
            if (type === 'topic') {
                const t = topicsData.find(x => x.id === id);
                if (t) {
                    showDetailPage(t.records, t.title, true, t.color, t.banner);
                } else {
                    showToast('未找到该专题', '⚠️');
                }
            } else if (type === 'date') {
                let d = eventsData.find(x => x.date === id);
                
                // 由于现在前端启动即加载全部历史数据，如果找不到，说明确实没有这个记录
                if (d) {
                    // 同步更新背后的日历视图月份
                    const dateMatch = id.match(/^(\d{4})-(\d{2})-\d{2}$/);
                    if (dateMatch) {
                        currentYear = parseInt(dateMatch[1], 10);
                        currentMonth = parseInt(dateMatch[2], 10);
                        updateMonthDisplay();
                        renderCalendar();
                    }
                    showDetailPage(d.records, d.date);
                } else {
                    showToast('未找到该日期的记录', '⚠️');
                }
            }
        }

        function processHashtags(text) {
            if (!text) return '';

            // 匹配任何以#开头，直到遇到空格或行尾的内容
            // 使用正向预查来确保不会匹配到空格
            const hashtagRegex = /#[^\s]+/g;

            return text.replace(hashtagRegex, function (match) {
                // match 是整个匹配，比如 "#再也不是延后半年的厉基地了(误)#"

                // 处理特殊情况：如果标签以#开头又以#结尾，保留中间的内容
                let displayTag = match;
                if (displayTag.startsWith('#') && displayTag.endsWith('#') && displayTag.length > 2) {
                    // 如果是以#开头又以#结尾，比如 #标签#，保留中间的"标签"
                    displayTag = displayTag.slice(0, -1); // 去掉结尾的#
                }

                // 转义标签内容用于HTML属性
                const escapedTag = escapeHtml(displayTag);

                return `<span class="hashtag" onclick="handleHashtagClick('${escapedTag}')">${displayTag}</span>`;
            });
        }

        function escapeHtml(text) {
            if (!text) return '';
            // 避免在 XML payload 中使用实体字符导致解析错误
            const amp = String.fromCharCode(38) + 'amp;';
            const lt = String.fromCharCode(38) + 'lt;';
            const gt = String.fromCharCode(38) + 'gt;';
            const quot = String.fromCharCode(38) + 'quot;';
            const apos = String.fromCharCode(38) + '#039;';
            return text
                .replace(/&/g, amp)
                .replace(/</g, lt)
                .replace(/>/g, gt)
                .replace(/"/g, quot)
                .replace(/'/g, apos);
        }

        function showDetailPage(records, title, isTopic = false, color = null, banner = null) {
            // 保存当前状态
            currentRecords = records;
            currentTitle = title;
            currentIsTopic = isTopic;
            currentColor = color;
            currentBanner = banner;

            // 显示切换按钮 - 按钮现在在HTML中已经有了，只需要控制显示
            document.getElementById('sourceToggle').style.display = 'flex';

            // 智能判断默认模式
            const hasOfficial = records.some(r => !r.isFan);
            const hasFan = records.some(r => r.isFan);
            
            const toggleBtn = document.querySelector('.toggle-source-btn');
            
            if (!hasOfficial && hasFan) {
                currentFilter = 'fan';
                toggleBtn.classList.add('fan-mode');
                toggleBtn.querySelector('.toggle-text').textContent = 'F';
            } else {
                currentFilter = 'official';
                toggleBtn.classList.remove('fan-mode');
                toggleBtn.querySelector('.toggle-text').textContent = 'R';
            }

            // 应用筛选
            applyFilter(currentFilter);
        }
        function toggleSource() {
            const toggleBtn = document.querySelector('.toggle-source-btn');

            if (currentFilter === 'official') {
                // 切换到饭拍
                currentFilter = 'fan';
                toggleBtn.classList.add('fan-mode');
                toggleBtn.querySelector('.toggle-text').textContent = 'F';
            } else {
                // 切换到官方
                currentFilter = 'official';
                toggleBtn.classList.remove('fan-mode');
                toggleBtn.querySelector('.toggle-text').textContent = 'R';
            }

            // 应用筛选
            applyFilter(currentFilter);
        }

        function filterRecords(filter) {
            currentFilter = filter;

            // 更新按钮状态
            document.querySelectorAll('.filter-btn').forEach(btn => {
                btn.classList.remove('active');
                if (btn.dataset.filter === filter) {
                    btn.classList.add('active');
                }
            });

            // 应用筛选
            applyFilter(filter);
        }

        function applyFilter(filter) {
            // 根据筛选条件过滤记录
            let filteredRecords = currentRecords;

            if (filter === 'official') {
                filteredRecords = currentRecords.filter(r => !r.isFan);
            } else if (filter === 'fan') {
                filteredRecords = currentRecords.filter(r => r.isFan);
            }
            // 'all' 不过滤

            currentFilteredRecords = filteredRecords;

            // 渲染标题
            renderDetailHeader();

            // 重新渲染记录列表
            renderFilteredRecords();
        }

        function renderDetailHeader() {
            const header = document.getElementById('detailHeader');
            let headerHtml = '';

            if (currentIsTopic && currentBanner) {
                headerHtml = `
            <div class="topic-banner" style="background-image: url('${currentBanner}');">
                <div class="topic-title-overlay" style="${currentColor ? 'color:' + currentColor : ''}">${currentTitle}</div>
            </div>
        `;
            } else {
                headerHtml = `<h2 style="font-size:24px; margin-bottom:20px; text-align:center; ${currentColor ? 'color:' + currentColor : ''};">${currentTitle}</h2>`;
            }

            header.innerHTML = headerHtml;
        }
        function renderFilteredRecords() {
            const list = document.getElementById('recordsList');
            let html = '';
            tempRecordMap = {}; // 清空临时映射

            if (currentFilteredRecords.length === 0) {
                html += `<div style="text-align: center; color: var(--text-soft); padding: 40px;">暂无${currentFilter === 'fan' ? '饭拍' : '官方'}内容</div>`;
            } else {
                const sortedRecords = [...currentFilteredRecords].sort((a, b) => (a.order || 0) - (b.order || 0));

                html += sortedRecords.map(r => {
                    // 分配临时ID
                    const tempId = r.id || 'rec_' + Math.random().toString(36).substr(2, 9);
                    r._tempId = tempId;
                    tempRecordMap[tempId] = r;

                    // 判断是否需要折叠 (字数 > 300 或 包含视频短代码)
                    let contentRaw = r.contentHtml || r.description || "";
                    const needsCollapse = contentRaw.length > 300 || contentRaw.includes('[bilibili:') || contentRaw.includes('[youtube:');

                    return renderSingleRecordCard(r, !needsCollapse, needsCollapse);
                }).join('');
            }

            list.innerHTML = html;
            document.getElementById('detailOverlay').style.display = 'block';
        }

        // 渲染单条记录卡片 (可用于列表，也可用于独立详情)
        function renderSingleRecordCard(r, isDetail, showReadMoreBtn = false) {
            const images = (r.media || []).filter(m => m.type === 'image' || !m.type);
            const videos = (r.media || []).filter(m => m.type === 'video');
            const imageHtml = images.map(m => `<img src="${m.url}" class="${images.length === 1 ? 'single' : ''}" onclick="openLightbox('${m.url}'); event.stopPropagation();" loading="lazy">`).join('');
            
            let content = r.contentHtml || r.description || "";
            
            // 底部平台链接按钮：只提取 media(video) 和 r.link，不再提取 content 里的所有 http
            const links = [];
            if (r.link) links.push(r.link);
            videos.forEach(v => { if (v.url) links.push(v.url); });

            const linkBtns = [...new Set(links)].map(l => {
                const videoObj = videos.find(v => v.url === l);
                if (videoObj && videoObj.text && videoObj.text.trim()) {
                    return getPlatformLinkHtml(l, videoObj.text);
                }
                return getPlatformLinkHtml(l);
            }).join('');

            const titleHtml = buildTitleHtml(r.title);
            const timeHtml = r.time ? `<div class="record-time">${escapeHtml(r.time)}</div>` : '';

            let avatarHtml = '';
            let dateHtml = '';

            if (settings.showAvatar) {
                const avatarUrl = getCurrentAvatar();
                if (avatarUrl) {
                    avatarHtml = `
                        <div class="avatar-container">
                            <img src="${avatarUrl}" class="avatar-img" alt="Ryeowook" loading="lazy">
                        </div>
                    `;
                }
            }

            if (settings.showDate) {
                let displayDate = '';
                if (typeof currentTitle === 'string' && currentTitle.match(/^\d{4}-\d{2}-\d{2}$/)) {
                    displayDate = currentTitle;
                } else if (r.date) {
                    displayDate = r.date;
                }
                if (displayDate) {
                    dateHtml = `<div class="record-date">${displayDate}</div>`;
                }
            }

            const fanClass = r.isFan ? 'fan-content' : '';
            
            // 摘要模式特有属性
            const cardClickAttr = showReadMoreBtn ? `onclick="window.showSingleRecord('${r._tempId}')"` : '';
            const summaryClass = showReadMoreBtn ? 'record-summary' : '';
            const textContainerClass = showReadMoreBtn ? 'rendered-html-container collapsed-text' : 'rendered-html-container';
            const readMoreHtml = showReadMoreBtn ? `<div class="read-more-btn">🔽 点击查看完整内容</div>` : '';

            return `<div class="record-card ${fanClass} ${summaryClass}" ${cardClickAttr}>
                <div class="record-header">
                    ${avatarHtml}
                    <div class="record-header-content">
                        <div class="record-username">Ryeowook</div>
                        ${dateHtml}
                    </div>
                </div>
                ${timeHtml}
                ${titleHtml}
                <div class="${textContainerClass}">${processContent(content, r, isDetail)}</div>
                <div class="media-grid">${imageHtml}</div>
                <div style="margin-top:12px; display:flex; flex-wrap:wrap; gap:8px;" onclick="event.stopPropagation()">${linkBtns}</div>
                ${readMoreHtml}
            </div>`;
        }

        // 打开单条记录新页面(覆盖层)
        window.showSingleRecord = function(tempId) {
            const r = tempRecordMap[tempId];
            if (!r) return;
            const contentBox = document.getElementById('singleRecordContent');
            contentBox.innerHTML = renderSingleRecordCard(r, true, false);
            document.getElementById('singleRecordOverlay').style.display = 'block';
            document.body.style.overflow = 'hidden';
        }

        function closeOverlay(id) {
            document.getElementById(id).style.display = 'none';
            if (id === 'singleRecordOverlay' || id === 'detailOverlay') {
                // 如果是关闭最底层的详情，恢复滚动
                const singleRec = document.getElementById('singleRecordOverlay');
                const detailOver = document.getElementById('detailOverlay');
                if (singleRec && detailOver && singleRec.style.display !== 'block' && detailOver.style.display !== 'block') {
                    document.body.style.overflow = '';
                }
                
                // 如果关闭单条记录时有视频正在播放，停止它
                if (id === 'singleRecordOverlay') {
                    const contentBox = document.getElementById('singleRecordContent');
                    if (contentBox) contentBox.innerHTML = ''; // 清空内容以停止 iframe 播放
                }
            }
        }

        function triggerLocalDataUpload() {
            document.getElementById('localDataUploader').click();
        }

        function handleLocalDataFile(event) {
            const file = event.target.files[0];
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const json = JSON.parse(e.target.result);
                    if (json.days) eventsData = json.days;
                    if (json.topics) topicsData = json.topics;
                    if (json.members) membersData = json.members; // 读取成员数据
                    if (json.avatars) avatarsData = json.avatars; // 读取头像库
                    // 加载音乐数据
                    if (json.bgm && Array.isArray(json.bgm)) {
                        bgmList = json.bgm;
                        window.bgmData = bgmList;
                        initMusic();
                    }
                    if (json.themes && Array.isArray(json.themes)) {
                        themesData = json.themes.map((t, index) => ({
                            ...t,
                            id: t.id ? t.id.toString() : `theme_${index}`,
                            name: t.name || '未命名主题',
                            title: t.data?.title || t.title || t.name,
                            css: t.data?.css || t.css || '',
                            bannerImage: t.data?.bannerImage || t.bannerImage || '',
                            order: t.order || 0
                        }));
                    }
                    if (json.lyrics && Array.isArray(json.lyrics)) {
                        lyricsData = json.lyrics;
                    }
                    if (json.lyricStyles && Array.isArray(json.lyricStyles)) {
                        lyricStylesData = json.lyricStyles;
                    }
                    renderAll();
                    renderLyrics();
                    showToast('数据加载成功！');
                } catch (e) {
                    showToast('数据格式有误', '❌');
                    console.error(e);
                }
            };
            reader.readAsText(file);
        }

        // 获取成员头像HTML
        function getMemberAvatarHtml(memberName, size = 'small') {
            if (!memberName) return '';

            // 查找成员数据，匹配 name, displayName, nicknames
            const member = membersData.find(m => {
                if (m.name === memberName) return true;
                if (m.displayName && m.displayName.includes(memberName)) return true;
                if (m.nicknames && m.nicknames.includes(memberName)) return true;
                if (m.aliases && m.aliases.includes(memberName)) return true;
                return false;
            });

            if (member && member.avatar) {
                // 有自定义头像
                return `<img src="${member.avatar}" alt="${member.displayName || memberName}" class="member-avatar ${size}">`;
            } else {
                // 没有头像，使用纯色背景+字母
                const firstLetter = (memberName.charAt(0) || '?').toUpperCase();
                // 根据名字生成固定的背景色
                const colorClass = getMemberColorClass(memberName);
                return `<span class="member-avatar ${size} ${colorClass}">${firstLetter}</span>`;
            }
        }

        // 获取成员颜色类名
        function getMemberColorClass(memberName) {
            const colorMap = {
                '希澈': 'member-color-heechul',
                '金希澈': 'member-color-heechul',
                'heechul': 'member-color-heechul',
                '利特': 'member-color-leeteuk',
                '朴正洙': 'member-color-leeteuk',
                'teuk': 'member-color-leeteuk',
                '艺声': 'member-color-yesung',
                '金钟云': 'member-color-yesung',
                'yesung': 'member-color-yesung',
                '神童': 'member-color-shindong',
                '申东熙': 'member-color-shindong',
                'shindong': 'member-color-shindong',
                '银赫': 'member-color-eunhyuk',
                '李赫宰': 'member-color-eunhyuk',
                'eunhyuk': 'member-color-eunhyuk',
                '东海': 'member-color-donghae',
                '李东海': 'member-color-donghae',
                'donghae': 'member-color-donghae',
                '始源': 'member-color-siwon',
                '崔始源': 'member-color-siwon',
                'siwon': 'member-color-siwon',
                '厉旭': 'member-color-ryeowook',
                '金厉旭': 'member-color-ryeowook',
                'ryeowook': 'member-color-ryeowook',
                '圭贤': 'member-color-kyuhyun',
                '曺圭贤': 'member-color-kyuhyun',
                'kyuhyun': 'member-color-kyuhyun'
            };

            return colorMap[memberName] || 'member-color-default';
        }
