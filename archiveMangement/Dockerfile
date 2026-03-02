# 使用官方 Python 运行时作为父镜像
FROM python:3.9-slim

# 设置工作目录
WORKDIR /code

# 复制 requirements.txt
COPY ./requirements.txt /code/requirements.txt

# 安装依赖
RUN pip install --no-cache-dir --upgrade -r /code/requirements.txt

# 复制当前目录内容到工作目录
COPY . /code

# 暴露端口 7860 (Hugging Face Spaces 的默认端口)
EXPOSE 7860

# 运行命令 (使用 gunicorn 作为生产级 WSGI 服务器)
CMD ["gunicorn", "-b", "0.0.0.0:7860", "app:app"]
