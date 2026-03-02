/**
 * Data Adapter 接口层
 * 封装了所有与后端数据库 (如 Supabase) 的交互。
 * 如果未来需要更换数据库，只需要实现一个新的 Adapter 类即可。
 */

class SupabaseAdapter {
    constructor(url, key) {
        if (typeof window.supabase === 'undefined') {
            console.error('Supabase SDK 未加载');
            return;
        }
        if (!url || !key) {
            console.warn('Supabase 配置不完整，无法初始化 DataAdapter');
            return;
        }
        this.client = window.supabase.createClient(url, key);
    }

    // ========== 通用 ==========

    // 辅助函数：处理可能超过 1000 条限制的分页查询
    async _fetchAll(table, selectQuery = '*', orderColumn = null, ascending = true) {
        let allData = [];
        let from = 0;
        const step = 1000;
        let hasMore = true;

        while (hasMore) {
            let query = this.client.from(table).select(selectQuery);
            if (orderColumn) {
                query = query.order(orderColumn, { ascending: ascending });
            }
            query = query.range(from, from + step - 1);
            
            const { data, error } = await query;
            if (error) {
                console.error(`Error fetching ${table}:`, error);
                throw error;
            }
            
            if (data && data.length > 0) {
                allData = allData.concat(data);
                from += step;
                if (data.length < step) {
                    hasMore = false;
                }
            } else {
                hasMore = false;
            }
        }
        return { data: allData, error: null };
    }
    
    // 获取最后更新时间
    async getLastUpdateTime() {
        try {
            const { data, error } = await this.client.rpc('get_last_update_time');
            if (error) {
                // 如果 RPC 不存在或出错，记录警告但不要中断流程
                console.warn('获取更新时间失败 (可能未应用 SQL 更新):', error.message);
                return null;
            }
            return data;
        } catch (e) {
            console.warn('调用 get_last_update_time 异常:', e);
            return null;
        }
    }

    // 加载所有数据，用于初始化和全量刷新
    // force = true 时强制从云端拉取
    async loadAllData(force = false) {
        if (!this.client) throw new Error('Supabase Client 未初始化');

        // 1. 尝试利用缓存
        let serverTime = null;
        if (!force) {
            try {
                serverTime = await this.getLastUpdateTime();
                const localTime = localStorage.getItem('archive_last_update_ts_v2');
                const cachedDataStr = localStorage.getItem('archive_data_cache_v2');
                
                // 只有当服务端有时间戳，且与本地一致，且本地有数据时，才使用缓存
                if (serverTime && localTime === serverTime && cachedDataStr) {
                    console.log(`[Cache Hit] 服务端时间戳 ${serverTime} 未变更，使用本地缓存`);
                    return JSON.parse(cachedDataStr);
                } else {
                    console.log(`[Cache Miss] 需要更新: Srv=${serverTime}, Loc=${localTime}, Force=${force}`);
                }
            } catch (e) {
                console.warn('读取缓存失败，准备重新拉取:', e);
            }
        }

        // 2. 从云端拉取数据
        const [
            { data: days, error: daysError },
            { data: topics, error: topicsError },
            { data: themes, error: themesError },
            { data: members, error: membersError },
            { data: bgm, error: bgmError },
            { data: lyrics, error: lyricsError },
            { data: lyricStyles, error: stylesError },
            { data: avatars, error: avatarsError }
        ] = await Promise.all([
            this._fetchAll('days', '*, records(*)', 'date', false),
            this._fetchAll('topics', '*, topic_records(*)', 'order', true),
            this._fetchAll('themes', '*', 'order', true),
            this._fetchAll('members', '*', 'id', true),
            this._fetchAll('bgm', '*', null, true),
            this._fetchAll('lyrics', '*', 'id', true),
            this._fetchAll('lyric_styles', '*', null, true),
            this._fetchAll('avatars', '*', null, true)
        ]);

        const errors = [daysError, topicsError, themesError, membersError, bgmError, lyricsError, stylesError, avatarsError].filter(err => err !== null);
        if (errors.length > 0) {
            console.error('Database Errors:', errors);
            // 提取第一个错误信息
            throw new Error(`获取数据时发生数据库错误: ${errors[0].message}`);
        }

        // 3. 转换结构以匹配前端业务逻辑，并过滤掉软删除的数据及下划线字段
        const structuredData = {
            days: (days || [])
                .filter(d => d.is_deleted !== true)
                .map(d => ({
                    date: d.date,
                    badges: d.badges || {},
                    cover: d.cover || '',
                    order: d.order || 0,
                    records: (d.records || [])
                        .filter(r => r.is_deleted !== true)
                        .map(r => ({
                            id: r.id,
                            time: r.time,
                            order: r.order,
                            title: r.title,
                            media: r.media,
                            contentHtml: r.content_html,
                            isFan: r.is_fan,
                            createdBy: r.created_by
                        }))
                })),
            topics: (topics || [])
                .filter(t => t.is_deleted !== true)
                .map(t => ({
                    id: t.id,
                    title: t.title,
                    color: t.color,
                    banner: t.banner,
                    order: t.order,
                    isFan: t.is_fan,
                    isHidden: t.is_hidden || false,
                    records: (t.topic_records || [])
                        .filter(r => r.is_deleted !== true)
                        .map(r => ({
                            id: r.id,
                            date: r.date,
                            time: r.time,
                            order: r.order,
                            title: r.title,
                            description: r.description,
                            media: r.media,
                            isFan: r.is_fan || false,
                            createdBy: r.created_by
                        }))
                })),
            themes: (themes || []).filter(t => t.is_deleted !== true).map(t => ({
                id: t.id,
                name: t.name,
                data: t.data,
                order: t.order
            })),
            members: (members || []).filter(m => m.is_deleted !== true).map(m => ({
                id: m.id,
                name: m.name,
                displayName: m.display_name,
                avatar: m.avatar,
                nicknames: m.nicknames || []
            })),
            bgm: (bgm || []).filter(b => b.is_deleted !== true).map(b => ({
                id: b.id,
                name: b.name,
                artist: b.artist,
                url: b.url,
                cover: b.cover
            })),
            lyrics: (lyrics || []).filter(l => l.is_deleted !== true).map(l => ({
                id: l.id,
                song: l.song,
                songKo: l.song_ko,
                lines: l.lines || []
            })),
            lyricStyles: (lyricStyles || []).filter(s => s.is_deleted !== true).map(s => {
                if (s.style_data) {
                    return { id: s.id, ...s.style_data };
                }
                return { id: s.id }; // Fallback
            }),
            avatars: (avatars || []).filter(a => a.is_deleted !== true).map(a => ({
                id: a.id,
                name: a.name,
                url: a.url
            }))
        };

        // 4. 更新本地缓存
        // 如果是强制更新但之前没获取到时间戳，尝试重新获取一次以便下次能缓存
        if (!serverTime) {
            serverTime = await this.getLastUpdateTime();
        }

        if (serverTime) {
            try {
                localStorage.setItem('archive_last_update_ts_v2', serverTime);
                localStorage.setItem('archive_data_cache_v2', JSON.stringify(structuredData));
                console.log(`[Cache Updated] 已更新本地缓存，时间戳: ${serverTime}`);
                
                // 清理旧版本缓存
                localStorage.removeItem('archive_last_update_ts');
                localStorage.removeItem('archive_data_cache');
            } catch (e) {
                console.error('缓存写入失败 (可能超出存储限额):', e);
                // 如果写入失败，清除旧的以免数据不一致
                localStorage.removeItem('archive_last_update_ts_v2');
                localStorage.removeItem('archive_data_cache_v2');
            }
        }

        return structuredData;
    }

    // ========== 用户管理 (Users) ==========
    async getUsers() {
        const { data, error } = await this.client.from('users').select('id, username, email, role, created_at, last_login, records_count').order('created_at', { ascending: false });
        if (error) throw error;
        return data;
    }

    async updateUserRole(id, role) {
        if (!id || !role) return;
        const { data, error } = await this.client.from('users').update({ role: role }).eq('id', id).select();
        if (error) throw error;
        return data[0];
    }

    async deleteUser(id) {
        if (!id) return;
        const { error } = await this.client.from('users').delete().eq('id', id);
        if (error) throw error;
    }
    
    async registerUser(username, password, email) {
        const { data, error } = await this.client.rpc('register_fan', {
            p_username: username,
            p_password: password,
            p_email: email
        });
        if (error) throw error;
        return data;
    }

    // ========== 头像 (Avatars) ==========
    async saveAvatar(avatar) {
        const dbAvatar = {
            name: avatar.name,
            url: avatar.url
        };
        if (avatar.id) dbAvatar.id = avatar.id;

        const { data, error } = await this.client.from('avatars').upsert(dbAvatar).select();
        if (error) throw error;
        return data[0];
    }

    async deleteAvatar(id) {
        if (!id) return;
        const { error } = await this.client.from('avatars').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;
    }

    // ========== 成员 (Members) ==========
    async saveMember(member) {
        const dbMember = {
            name: member.name,
            display_name: member.displayName,
            avatar: member.avatar,
            nicknames: member.nicknames
        };
        if (member.id) dbMember.id = member.id;

        const { data, error } = await this.client.from('members').upsert(dbMember).select();
        if (error) throw error;
        return data[0];
    }

    async deleteMember(id) {
        if (!id) return;
        const { error } = await this.client.from('members').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;
    }

    // ========== 主题 (Themes) ==========
    async saveTheme(theme) {
        const dbTheme = {
            name: theme.name,
            data: theme.data,
            order: theme.order
        };
        if (theme.id) dbTheme.id = theme.id;

        const { data, error } = await this.client.from('themes').upsert(dbTheme).select();
        if (error) throw error;
        return data[0];
    }

    async deleteTheme(id) {
        if (!id) return;
        const { error } = await this.client.from('themes').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;
    }

    // ========== 音乐 (BGM) ==========
    async saveBgm(bgm) {
        const dbBgm = {
            id: bgm.id,
            name: bgm.name,
            artist: bgm.artist,
            url: bgm.url,
            cover: bgm.cover
        };
        const { data, error } = await this.client.from('bgm').upsert(dbBgm).select();
        if (error) throw error;
        return data[0];
    }

    async deleteBgm(id) {
        if (!id) return;
        const { error } = await this.client.from('bgm').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;
    }

    // ========== 歌词 (Lyrics) ==========
    async saveLyrics(lyrics) {
        const dbLyrics = {
            song: lyrics.song,
            song_ko: lyrics.songKo,
            lines: lyrics.lines
        };
        if (lyrics.id) dbLyrics.id = lyrics.id;

        const { data, error } = await this.client.from('lyrics').upsert(dbLyrics).select();
        if (error) throw error;
        return data[0];
    }

    async deleteLyrics(id) {
        if (!id) return;
        const { error } = await this.client.from('lyrics').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;
    }

    // ========== 歌词样式 (Lyric Styles) ==========
    async saveLyricStyle(style) {
        const { id, ...styleData } = style;
        const dbStyle = {
            id: id,
            style_data: styleData
        };
        const { data, error } = await this.client.from('lyric_styles').upsert(dbStyle).select();
        if (error) throw error;
        return data[0];
    }

    async deleteLyricStyle(id) {
        if (!id) return;
        const { error } = await this.client.from('lyric_styles').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;
    }

    // ========== 单日配置 & 活动记录 ==========
    async saveDay(day) {
        const dbDay = {
            date: day.date,
            badges: day.badges,
            cover: day.cover,
            // order: day.order // SQL定义中没有order列，暂时注释掉以防报错
        };
        // 如果确实需要排序功能，请在数据库 days 表中添加 "order" INT DEFAULT 0 列
        
        const { data, error } = await this.client.from('days').upsert(dbDay).select();
        if (error) throw error;
        return data[0];
    }

    async deleteDay(date) {
        if (!date) return;
        const { error } = await this.client.from('days').update({ is_deleted: true }).eq('date', date);
        if (error) throw error;
    }

    async saveRecord(record, date) {
        const dbRecord = {
            id: record.id,
            day_date: date,
            time: record.time,
            order: record.order,
            title: record.title,
            media: record.media,
            content_html: record.contentHtml,
            is_fan: record.isFan,
            created_by: record.createdBy
        };
        const { data, error } = await this.client.from('records').upsert(dbRecord).select();
        if (error) throw error;
        return data[0];
    }

    async deleteRecord(id) {
        if (!id) return;
        const { error } = await this.client.from('records').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;
    }

    // ========== 专题 & 专题活动 ==========
    async saveTopic(topic) {
        const dbTopic = {
            id: topic.id,
            title: topic.title,
            color: topic.color,
            banner: topic.banner,
            order: topic.order,
            is_fan: topic.isFan || false,
            is_hidden: topic.isHidden || false
        };
        const { data, error } = await this.client.from('topics').upsert(dbTopic).select();
        if (error) throw error;
        return data[0];
    }

    async deleteTopic(id) {
        if (!id) return;
        const { error } = await this.client.from('topics').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;
    }

    async saveTopicRecord(record, topicId) {
        const dbRecord = {
            id: record.id,
            topic_id: topicId,
            date: record.date,
            time: record.time,
            order: record.order,
            title: record.title,
            description: record.description,
            media: record.media,
            is_fan: record.isFan,
            created_by: record.createdBy
        };
        const { data, error } = await this.client.from('topic_records').upsert(dbRecord).select();
        if (error) throw error;
        return data[0];
    }

    async deleteTopicRecord(id) {
        if (!id) return;
        const { error } = await this.client.from('topic_records').update({ is_deleted: true }).eq('id', id);
        if (error) throw error;
    }
}

// 导出到全局
window.SupabaseAdapter = SupabaseAdapter;
