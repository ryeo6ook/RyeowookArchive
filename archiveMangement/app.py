import os
import requests
import mimetypes
from urllib.parse import urlparse
from flask import Flask, render_template, request, redirect, url_for, session, flash, jsonify
from supabase import create_client, Client

app = Flask(__name__)
# 默认密钥，在生产环境中应该通过环境变量设置
app.secret_key = os.environ.get('SECRET_KEY', 'default-dev-secret-key-12345')

# 解决在 Hugging Face Spaces iframe 嵌套中可能遇到的 Session Cookie 跨域失效问题
app.config.update(
    SESSION_COOKIE_SAMESITE="None",
    SESSION_COOKIE_SECURE=True
)

# 初始化 Supabase 客户端
SUPABASE_URL = os.environ.get('SUPABASE_URL')
SUPABASE_KEY = os.environ.get('SUPABASE_SERVICE_KEY') or os.environ.get('SUPABASE_ANON_KEY')
supabase: Client = None

if SUPABASE_URL and SUPABASE_KEY:
    try:
        supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
    except Exception as e:
        print(f"Supabase init failed: {e}")

HOME_CONFIG_PATH = os.path.join(os.path.dirname(__file__), 'home_config.md')
SYNTAX_HELP_PATH = os.path.join(os.path.dirname(__file__), 'syntax_help.md')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        
        if not supabase:
            flash('数据库连接失败，请检查配置')
            return render_template('login.html')

        try:
            # 调用数据库 RPC 函数进行登录验证
            response = supabase.rpc('login_user', {'p_username': username, 'p_password': password}).execute()
            
            if response.data:
                user = response.data
                session['user_id'] = user['id']
                session['username'] = user['username']
                session['role'] = user['role']
                return redirect(url_for('home'))
            else:
                flash('用户名或密码错误')
        except Exception as e:
            print(f"Login error: {e}")
            flash('登录请求失败')
            
    return render_template('login.html')

@app.route('/register', methods=['POST'])
def register():
    username = request.form.get('username')
    password = request.form.get('password')
    email = request.form.get('email')
    
    if not supabase:
        flash('数据库连接失败')
        return redirect(url_for('login'))

    try:
        # 调用 RPC 注册 Fan 用户
        response = supabase.rpc('register_fan', {
            'p_username': username, 
            'p_password': password,
            'p_email': email
        }).execute()
        
        if response.data:
            user = response.data
            session['user_id'] = user['id']
            session['username'] = user['username']
            session['role'] = user['role']
            flash('注册成功，已自动登录')
            return redirect(url_for('home'))
    except Exception as e:
        error_msg = str(e)
        if 'Username already exists' in error_msg:
            flash('用户名已存在')
        else:
            print(f"Register error: {e}")
            flash('注册失败，请重试')
            
    return redirect(url_for('login'))

@app.route('/logout')
def logout():
    session.pop('role', None)
    return redirect(url_for('login'))

@app.route('/')
@app.route('/home')
def home():
    if 'user_id' not in session:
        return redirect(url_for('login'))
        
    role = session.get('role', 'fan')
    username = session.get('username')
    
    content = ""
    if os.path.exists(HOME_CONFIG_PATH):
        with open(HOME_CONFIG_PATH, 'r', encoding='utf-8') as f:
            content = f.read()
    else:
        content = "# 欢迎来到厉旭档案管理系统\n\n本系统用于管理和维护厉旭的各类活动档案、媒体资源和专题记录。\n\n请点击下方按钮进入控制台进行操作。"
        
    return render_template('home.html', role=role, username=username, content=content)

@app.route('/api/home-config', methods=['GET', 'POST'])
def handle_home_config():
    if 'user_id' not in session or session.get('role') != 'admin':
        return jsonify({"success": False, "error": "Unauthorized"}), 403
        
    if request.method == 'GET':
        if os.path.exists(HOME_CONFIG_PATH):
            with open(HOME_CONFIG_PATH, 'r', encoding='utf-8') as f:
                return jsonify({"success": True, "content": f.read()})
        return jsonify({"success": True, "content": ""})
        
    if request.method == 'POST':
        data = request.json
        content = data.get('content', '')
        try:
            with open(HOME_CONFIG_PATH, 'w', encoding='utf-8') as f:
                f.write(content)
            return jsonify({"success": True})
        except Exception as e:
            return jsonify({"success": False, "error": str(e)}), 500
            
    return jsonify({"success": False, "error": "Invalid method"}), 405

@app.route('/admin')
def admin():
    if 'user_id' not in session:
        return redirect(url_for('login'))
        
    role = session.get('role', 'fan')
    user_id = session.get('user_id')
    username = session.get('username')
    
    supabase_config = {
        'url': os.environ.get('SUPABASE_URL', ''),
        'key': os.environ.get('SUPABASE_ANON_KEY', '')
    }
    
    # 管理员和粉丝都可以上传，因此都需要R2密码
    r2_password = os.environ.get('R2_PASSWORD', '')
    
    syntax_help_content = ""
    if os.path.exists(SYNTAX_HELP_PATH):
        with open(SYNTAX_HELP_PATH, 'r', encoding='utf-8') as f:
            syntax_help_content = f.read()
    
    return render_template('admin.html', 
                         role=role, 
                         user_id=user_id, 
                         username=username,
                         supabase=supabase_config, 
                         r2_password=r2_password,
                         syntax_help_content=syntax_help_content)

@app.route('/api/parse-link', methods=['POST'])
def parse_link():
    if 'user_id' not in session:
        return jsonify({"success": False, "error": "未登录"}), 401
        
    data = request.json
    if not data or not data.get('url'):
        return jsonify({"success": False, "error": "缺少 URL 参数"}), 400
        
    target_url = data.get('url')
    r2_password = data.get('password', os.environ.get('R2_PASSWORD', ''))
    category = data.get('category', 'officialcam')
    date_str = data.get('dateStr', '')
    
    if not r2_password:
        return jsonify({"success": False, "error": "缺少 R2 上传密码"}), 400

    try:
        # 1. 准备请求头 (伪装成官网请求以增加通过率)
        cobalt_headers = {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "Origin": "https://cobalt.tools",
            "Referer": "https://cobalt.tools/",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
        
        # Payload 尽量保持最简，避免参数不兼容导致 400 错误
        cobalt_payload = {
            "url": target_url
        }
        
        # 2. 准备一系列公共可用实例 (轮询策略)
        instances = [
            "https://cobalt.kwiateks.com/",
            "https://cobalt.casi.ro/",
            "https://cobalt.tuturto.dev/",
            "https://api.cobalt.tools/", # 官方实例放最后，因为有时需要特定 Header 或强制鉴权
        ]
        
        parse_resp = None
        
        for instance_url in instances:
            print(f"正在尝试解析接口: {instance_url}")
            try:
                resp = requests.post(instance_url, json=cobalt_payload, headers=cobalt_headers, timeout=15, verify=False)
                if resp.ok:
                    parse_resp = resp
                    break
            except Exception as e:
                print(f"[{instance_url}] 请求异常: {e}")

        if not parse_resp or not parse_resp.ok:
            return jsonify({"success": False, "error": "所有备选解析服务均失败，请检查链接或稍后再试"}), 500
            
        parse_data = parse_resp.json()
        
        media_urls = []
        if parse_data.get('status') == 'picker':
            # 组图或播放列表
            media_urls = [item['url'] for item in parse_data.get('picker', []) if 'url' in item]
        elif parse_data.get('status') == 'stream':
            # 流媒体直接下载
            media_urls = [parse_data.get('url')]
        elif parse_data.get('status') == 'redirect':
            # 重定向链接
            media_urls = [parse_data.get('url')]
        elif parse_data.get('status') == 'error':
             return jsonify({"success": False, "error": f"解析服务返回错误: {parse_data.get('text', '未知错误')}"}), 400
        else:
            # 兼容特殊情况
            if 'url' in parse_data:
                media_urls = [parse_data['url']]
                
        if not media_urls:
             return jsonify({"success": False, "error": "未能提取到任何有效媒体链接"}), 404

        # 2. 将提取到的媒体直链下载并上传到 R2 Worker
        r2_worker_url = 'https://work.ryeo6ook.cc.cd/'
        uploaded_media = []
        
        for idx, media_url in enumerate(media_urls):
            # 防止过多样例导致超时，限制最大处理数量
            if idx >= 15:
                break
                
            try:
                # 获取原媒体文件流
                media_resp = requests.get(media_url, stream=True, timeout=15)
                if media_resp.ok:
                    content_type = media_resp.headers.get('Content-Type', '')
                    ext = mimetypes.guess_extension(content_type) or '.jpg'
                    if 'video' in content_type:
                        m_type = 'video'
                    else:
                        m_type = 'image'
                        
                    file_name = f"parsed_media_{idx}{ext}"
                    
                    # 构建上传到 R2 的 FormData
                    files = {
                        'file': (file_name, media_resp.raw, content_type)
                    }
                    data_payload = {
                        'category': category,
                        'dateStr': date_str,
                        'password': r2_password
                    }
                    
                    r2_resp = requests.post(r2_worker_url, files=files, data=data_payload, timeout=20)
                    if r2_resp.ok:
                        r2_data = r2_resp.json()
                        if 'url' in r2_data:
                            uploaded_media.append({
                                "type": m_type,
                                "url": r2_data['url']
                            })
            except Exception as e:
                print(f"上传媒体 {idx} 失败: {e}")
                continue

        # 尝试提取标题或文本（Cobalt 可能不提供详细文本，尽量兼容）
        text_content = parse_data.get('text', '') 

        return jsonify({
            "success": True,
            "media": uploaded_media,
            "text": text_content,
            "original_count": len(media_urls)
        })

    except Exception as e:
        print(f"解析链接发生异常: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == '__main__':
    # 针对 Hugging Face Spaces，默认端口通常是 7860
    port = int(os.environ.get("PORT", 7860))
    app.run(host='0.0.0.0', port=port)
