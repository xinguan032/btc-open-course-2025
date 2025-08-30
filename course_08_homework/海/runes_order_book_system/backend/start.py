#!/usr/bin/env python3
"""
Bitcoin Runes Order System Backend
启动脚本
"""

import uvicorn
import os
import sys

def main():
    """启动后端服务"""
    print("🚀 启动 Bitcoin Runes 挂单系统后端...")
    print("📍 服务地址: http://localhost:8000")
    print("📚 API文档: http://localhost:8000/docs")
    print("🔍 健康检查: http://localhost:8000/health")
    print("=" * 50)
    
    # 启动服务
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,  # 开发模式，代码变化自动重启
        log_level="info"
    )

if __name__ == "__main__":
    main() 