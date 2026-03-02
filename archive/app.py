import os
import json
import requests
import time
import hashlib
import calendar
from concurrent.futures import ThreadPoolExecutor
from flask import Flask, jsonify, send_from_directory, request

app = Flask(__name__, static_folder='.', static_url_path='')

# 从环境变量获取 Supabase 配置
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_ANON_KEY")

# 服务器内存缓存配置
CACHE_BASE_DATA = None
CACHE_BASE_TIME = 0
CACHE_VERSION = None
CACHE_MONTH_DATA = {}
CACHE_MONTH_TIME = {}
CACHE_TTL_SECONDS = 300  # API 数据在服务器缓存5分钟

def generate_version_hash(data_dict):
    try:
        data_str = json.dumps(data_dict, sort_keys=True)
        return hashlib.md5(data_str.encode('utf-8')).hexdigest()
    except Exception:
        return str(time.time())

def get_db_update_info():
    if not SUPABASE_URL or not SUPABASE_KEY:
        return None
    
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json"
    }
    
    url = f"{SUPABASE_URL}/rest/v1/rpc/get_last_update_time"
        
    try:
        response = requests.post(url, headers=headers, timeout=5)
        if response.status_code == 200:
            return response.json()
    except Exception as e:
        print(f"Error fetching db update time: {e}")
    return None

def get_supabase_data(table, order_by="id", ascending=True, filter_param="", since=None):
    if not SUPABASE_URL or not SUPABASE_KEY:
        return []
    
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json"
    }
    
    all_data = []
    limit = 1000
    offset = 0
    
    while True:
        # 构建查询 URL
        url = f"{SUPABASE_URL}/rest/v1/{table}?select=*&limit={limit}&offset={offset}"
        if filter_param:
            url += f"&{filter_param}"
        
        if since:
            url += f"&updated_at=gte.{since}"
        else:
            url += "&is_deleted=is.false"

        if order_by:
            order = "asc" if ascending else "desc"
            url += f"&order={order_by}.{order}"
            
        try:
            response = requests.get(url, headers=headers, timeout=10)
            response.raise_for_status()
            data = response.json()
            if data:
                all_data.extend(data)
                if len(data) < limit:
                    break
                offset += limit
            else:
                break
        except Exception as e:
            print(f"Error fetching {table} at offset {offset}: {e}")
            break
            
    return all_data

def fetch_base_tables_concurrently(since=None):
    tables_config = [
        ("topics", "order", True, "", since),
        ("topic_records", "order", True, "", since),
        ("themes", "order", True, "", since),
        ("bgm", "id", True, "", since),
        ("lyrics", "id", True, "", since),
        ("lyric_styles", "id", True, "", since),
        ("members", "id", True, "", since),
        ("avatars", "id", True, "", since)
    ]
    with ThreadPoolExecutor(max_workers=8) as executor:
        results = list(executor.map(lambda args: get_supabase_data(*args), tables_config))
    return results

def fetch_month_tables_concurrently(year_month, since=None):
    try:
        year, month = map(int, year_month.split('-'))
        _, last_day = calendar.monthrange(year, month)
        start_date = f"{year_month}-01"
        end_date = f"{year_month}-{last_day}"
        
        days_filter = f"date=gte.{start_date}&date=lte.{end_date}"
        records_filter = f"day_date=gte.{start_date}&day_date=lte.{end_date}"
    except Exception:
        # Fallback if date parsing fails
        days_filter = f"date=like.{year_month}-*"
        records_filter = f"day_date=like.{year_month}-*"

    tables_config = [
        ("days", "date", False, days_filter, since),
        ("records", "order", True, records_filter, since)
    ]
    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(lambda args: get_supabase_data(*args), tables_config))
    return results

def fetch_incremental_month_tables_concurrently(since):
    tables_config = [
        ("days", "date", False, "", since),
        ("records", "order", True, "", since)
    ]
    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(lambda args: get_supabase_data(*args), tables_config))
    return results

def to_camel_case(snake_str):
    if not isinstance(snake_str, str):
        return str(snake_str)
    components = snake_str.split('_')
    return components[0] + ''.join(x.title() for x in components[1:])

def convert_keys_to_camel_case(data):
    if isinstance(data, list):
        return [convert_keys_to_camel_case(item) for item in data]
    elif isinstance(data, dict):
        new_data = {}
        for key, value in data.items():
            new_key = to_camel_case(key)
            new_data[new_key] = convert_keys_to_camel_case(value)
        return new_data
    else:
        return data

@app.after_request
def add_header(response):
    # 为响应统一添加浏览器缓存控制 (如果尚未设置)
    if 'Cache-Control' not in response.headers:
        # 对静态资源如 CSS, JS 添加较长的浏览器缓存 (2小时)
        if request.path.endswith('.css') or request.path.endswith('.js'):
            response.headers['Cache-Control'] = 'public, max-age=7200'
        # 对 HTML 添加适度缓存 (5分钟)
        elif request.path == '/' or request.path.endswith('.html'):
            response.headers['Cache-Control'] = 'public, max-age=300'
        else:
            response.headers['Cache-Control'] = 'public, max-age=3600'
    return response

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory('.', path)

@app.route('/api/check_update')
def check_update():
    global CACHE_BASE_DATA, CACHE_BASE_TIME, CACHE_VERSION, CACHE_MONTH_DATA, CACHE_MONTH_TIME
    current_time = time.time()
    force_refresh = request.args.get('force') == 'true'
    
    if not SUPABASE_URL or not SUPABASE_KEY:
        if os.path.exists('data.json'):
            mtime = os.path.getmtime('data.json')
            response = jsonify({"version": str(mtime)})
            response.headers['Cache-Control'] = 'public, max-age=60'
            return response
        return jsonify({"version": "unknown"})
        
    # Check DB update time via RPC
    db_update_time = get_db_update_info()
    
    if db_update_time:
        # If the timestamp has changed, invalidate server cache
        if CACHE_VERSION != db_update_time:
            CACHE_BASE_DATA = None
            CACHE_VERSION = db_update_time
            CACHE_MONTH_DATA.clear()
            CACHE_MONTH_TIME.clear()
            
        response = jsonify({"version": db_update_time})
        response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        return response

    # Fallback to current behavior if RPC fails
    if not force_refresh and CACHE_BASE_DATA and CACHE_VERSION and (current_time - CACHE_BASE_TIME < CACHE_TTL_SECONDS):
        response = jsonify({"version": CACHE_VERSION})
        response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        return response

    # We need to refresh cache to get version
    try:
        results = fetch_base_tables_concurrently()
        topics, topic_records, themes, bgm, lyrics, lyric_styles, members, avatars = results
        base_data = {
            "topics": convert_keys_to_camel_case(topics),
            "themes": convert_keys_to_camel_case(themes),
            "bgm": convert_keys_to_camel_case(bgm),
            "lyrics": convert_keys_to_camel_case(lyrics),
            "lyricStyles": convert_keys_to_camel_case(lyric_styles),
            "members": convert_keys_to_camel_case(members),
            "avatars": convert_keys_to_camel_case(avatars)
        }
        CACHE_BASE_DATA = base_data
        CACHE_BASE_TIME = current_time
        CACHE_VERSION = generate_version_hash(base_data)
        response = jsonify({"version": CACHE_VERSION})
        response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        return response
    except Exception as e:
        response = jsonify({"version": str(time.time())})
        response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        return response

@app.route('/api/data')
def get_data():
    global CACHE_BASE_DATA, CACHE_BASE_TIME, CACHE_VERSION, CACHE_MONTH_DATA, CACHE_MONTH_TIME
    current_time = time.time()
    force_refresh = request.args.get('force') == 'true'
    since = request.args.get('since')
    
    year = request.args.get('year')
    month = request.args.get('month')
    
    if not year or not month:
        year_month = None
    else:
        year_month = f"{year}-{str(month).zfill(2)}"

    if not SUPABASE_URL or not SUPABASE_KEY:
        # 如果没有配置环境变量，尝试读取本地 data.json 作为后备
        if os.path.exists('data.json'):
            with open('data.json', 'r', encoding='utf-8') as f:
                data = json.load(f)
                
                # 过滤当前月份的数据以模拟数据库过滤
                if year_month and 'days' in data:
                    data['days'] = [d for d in data['days'] if d.get('date', '').startswith(year_month)]
                
                response = jsonify(data)
                response.headers['Cache-Control'] = 'public, max-age=3600'
                return response
        return jsonify({"error": "Supabase credentials not found and local data.json missing"}), 500

    # 1. Fetch base data
    if not force_refresh and not since and CACHE_BASE_DATA and (current_time - CACHE_BASE_TIME < CACHE_TTL_SECONDS):
        base_data = CACHE_BASE_DATA
    else:
        results = fetch_base_tables_concurrently(since)
        topics, topic_records, themes, bgm, lyrics, lyric_styles, members, avatars = results

        topics = convert_keys_to_camel_case(topics)
        topic_records = convert_keys_to_camel_case(topic_records)
        themes = convert_keys_to_camel_case(themes)
        bgm = convert_keys_to_camel_case(bgm)
        lyrics = convert_keys_to_camel_case(lyrics)
        lyric_styles = convert_keys_to_camel_case(lyric_styles)
        members = convert_keys_to_camel_case(members)
        avatars = convert_keys_to_camel_case(avatars)

        flattened_lyric_styles = []
        for ls in lyric_styles:
            if isinstance(ls, dict):
                style_obj = {'id': ls.get('id')}
                style_data = ls.get('styleData') or ls.get('style_data')
                
                if isinstance(style_data, str):
                    try:
                        style_data = json.loads(style_data)
                    except:
                        pass
                        
                if isinstance(style_data, dict):
                    style_obj.update(style_data)
                flattened_lyric_styles.append(style_obj)
        lyric_styles = flattened_lyric_styles
            
        topics_map = {t['id']: t for t in topics if isinstance(t, dict) and 'id' in t}
        for topic in topics:
            if isinstance(topic, dict):
                topic['records'] = []
            
        for tr in topic_records:
            if isinstance(tr, dict) and 'topicId' in tr:
                topic_id = tr.pop('topicId')
                if topic_id in topics_map:
                    topics_map[topic_id]['records'].append(tr)
                else:
                    new_topic = {"id": topic_id, "records": [tr]}
                    topics_map[topic_id] = new_topic
                    topics.append(new_topic)

        base_data = {
            "topics": topics,
            "themes": themes,
            "bgm": bgm,
            "lyrics": lyrics,
            "lyricStyles": lyric_styles,
            "members": members,
            "avatars": avatars
        }

        # If this is an incremental fetch (since is provided), don't update cache with partial data
        if not since:
            CACHE_BASE_DATA = base_data
            CACHE_BASE_TIME = current_time
            db_update_time = get_db_update_info()
            CACHE_VERSION = db_update_time if db_update_time else generate_version_hash(base_data)

    # 2. Fetch month data
    if since:
        # 增量模式：无视月份限制，返回自 since 以来的所有更新
        days, records = fetch_incremental_month_tables_concurrently(since)
        
        days = convert_keys_to_camel_case(days)
        records = convert_keys_to_camel_case(records)
        
        days_map = {d['date']: d for d in days if isinstance(d, dict) and 'date' in d}
        for day in days:
            if isinstance(day, dict):
                day['records'] = []
        
        if isinstance(days, list):
            for record in records:
                if isinstance(record, dict) and 'dayDate' in record:
                    day_date = record['dayDate']
                    if day_date in days_map:
                        record.pop('dayDate')
                        days_map[day_date]['records'].append(record)
                    else:
                        new_day = {"date": day_date, "records": []}
                        record.pop('dayDate')
                        new_day['records'].append(record)
                        days_map[day_date] = new_day
                        days.append(new_day)
                
        month_data = {
            "days": days
        }
        final_data = {**base_data, **month_data}
    elif year_month:
        # 非增量且指定了月份
        if not force_refresh and year_month in CACHE_MONTH_DATA and (current_time - CACHE_MONTH_TIME.get(year_month, 0) < CACHE_TTL_SECONDS):
            month_data = CACHE_MONTH_DATA[year_month]
        else:
            days, records = fetch_month_tables_concurrently(year_month, None)
            
            days = convert_keys_to_camel_case(days)
            records = convert_keys_to_camel_case(records)
            
            days_map = {d['date']: d for d in days if isinstance(d, dict) and 'date' in d}
            for day in days:
                if isinstance(day, dict):
                    day['records'] = []
            
            if isinstance(days, list):
                for record in records:
                    if isinstance(record, dict) and 'dayDate' in record:
                        day_date = record['dayDate']
                        if day_date in days_map:
                            record.pop('dayDate')
                            days_map[day_date]['records'].append(record)
                        else:
                            new_day = {"date": day_date, "records": []}
                            record.pop('dayDate')
                            new_day['records'].append(record)
                            days_map[day_date] = new_day
                            days.append(new_day)
                    
            month_data = {
                "days": days
            }
            
            CACHE_MONTH_DATA[year_month] = month_data
            CACHE_MONTH_TIME[year_month] = current_time
            
        final_data = {**base_data, **month_data}
    else:
        final_data = {**base_data, "days": []}

    response = jsonify(final_data)
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    return response

@app.route('/api/month_data')
def get_month_data():
    year = request.args.get('year')
    month = request.args.get('month')
    force_refresh = request.args.get('force') == 'true'
    since = request.args.get('since')
    
    if not year or not month:
        return jsonify({"error": "Missing year or month"}), 400
        
    year_month = f"{year}-{str(month).zfill(2)}"
    current_time = time.time()
    
    if not SUPABASE_URL or not SUPABASE_KEY:
        if os.path.exists('data.json'):
            with open('data.json', 'r', encoding='utf-8') as f:
                data = json.load(f)
                if 'days' in data:
                    days = [d for d in data['days'] if d.get('date', '').startswith(year_month)]
                else:
                    days = []
                response = jsonify({"days": days})
                response.headers['Cache-Control'] = 'public, max-age=3600'
                return response
        return jsonify({"error": "Supabase credentials not found and local data.json missing"}), 500
        
    if not force_refresh and not since and year_month in CACHE_MONTH_DATA and (current_time - CACHE_MONTH_TIME.get(year_month, 0) < CACHE_TTL_SECONDS):
        month_data = CACHE_MONTH_DATA[year_month]
    else:
        days, records = fetch_month_tables_concurrently(year_month, since)
        
        days = convert_keys_to_camel_case(days)
        records = convert_keys_to_camel_case(records)
        
        days_map = {d['date']: d for d in days if isinstance(d, dict) and 'date' in d}
        for day in days:
            if isinstance(day, dict):
                day['records'] = []
        
        if isinstance(days, list):
            for record in records:
                if isinstance(record, dict) and 'dayDate' in record:
                    day_date = record['dayDate']
                    if day_date in days_map:
                        record.pop('dayDate')
                        days_map[day_date]['records'].append(record)
                    else:
                        new_day = {"date": day_date, "records": []}
                        record.pop('dayDate')
                        new_day['records'].append(record)
                        days_map[day_date] = new_day
                        days.append(new_day)
                
        month_data = {
            "days": days
        }
        if not since:
            CACHE_MONTH_DATA[year_month] = month_data
            CACHE_MONTH_TIME[year_month] = current_time

    response = jsonify(month_data)
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    return response

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 7860))
    app.run(host='0.0.0.0', port=port)
