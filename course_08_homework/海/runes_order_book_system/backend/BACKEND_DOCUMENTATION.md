# Bitcoin Runes 挂单系统 - 后台代码说明文档

## 📋 目录
- [系统概述](#系统概述)
- [技术架构](#技术架构)
- [项目结构](#项目结构)
- [核心功能模块](#核心功能模块)
- [API接口文档](#api接口文档)
- [数据库设计](#数据库设计)
- [配置说明](#配置说明)
- [部署指南](#部署指南)
- [开发指南](#开发指南)

## 🎯 系统概述

Bitcoin Runes 挂单系统是一个基于 FastAPI 构建的去中心化符文交易平台后端服务。系统支持符文的铸造、挂单、交易等核心功能，采用 PSBT (Partially Signed Bitcoin Transaction) 技术实现安全的原子交换。

### 主要特性
- 🔨 符文铸造：支持自定义符文ID和数量的铸造
- 📊 挂单管理：完整的买卖挂单生命周期管理
- 💰 原子交换：基于PSBT的安全交易流程
- 🗄️ 数据持久化：SQLite数据库存储订单和交易记录
- 🔒 安全验证：比特币地址验证、交易签名验证
- 🌐 网络支持：支持测试网和主网

## 🏗️ 技术架构

### 技术栈
- **Web框架**: FastAPI 0.104.1
- **数据库**: SQLite + SQLAlchemy 2.0.23
- **数据验证**: Pydantic 2.5.0
- **比特币工具**: bitcoinutils 1.0.0
- **HTTP客户端**: requests 2.31.0
- **ASGI服务器**: uvicorn 0.24.0

### 架构特点
- RESTful API 设计
- 中间件支持（CORS）
- 自动API文档生成
- 模块化代码结构
- 异步处理支持

## 📁 项目结构

```
backend/
├── main.py                 # 主应用入口，包含所有API端点
├── models.py              # Pydantic数据模型定义
├── db.py                  # 数据库配置和模型
├── runes_mint.py          # 符文铸造核心逻辑
├── config.py              # 应用配置管理
├── start.py               # 服务启动脚本
├── requirements.txt       # Python依赖包
├── tools/                 # 工具模块
│   ├── __init__.py
│   └── tools_broadcast.py # 交易广播工具
└── orders.db              # SQLite数据库文件
```

## 🔧 核心功能模块

### 1. 符文铸造模块 (runes_mint.py)

**类**: `RunesMinter`

**主要功能**:
- 构建符文铸造交易
- 支持P2TR地址类型
- 自动计算手续费和找零
- 交易签名和广播

**核心方法**:
```python
def build_and_sign_mint_transaction(self, utxo_txid, utxo_index, input_amount, 
                                   rune_id, amount, pushdata, recipient_address)
```

**工作流程**:
1. 验证输入参数
2. 创建交易输入（UTXO）
3. 构建OP_RETURN输出（符文数据）
4. 创建符文接收输出
5. 计算并添加找零输出
6. 签名交易
7. 广播到网络

### 2. 订单管理模块 (main.py)

**订单状态流转**:
```
open → pending_seller_signature → pending_buyer_signature → completed
```

**核心功能**:
- 创建挂单
- 订单查询和筛选
- 订单状态更新
- 订单执行（买入流程）
- PSBT协作流程管理

### 3. 交易管理模块

**交易记录**:
- 自动记录所有交易
- 支持状态跟踪
- 交易历史查询

## 📡 API接口文档

### 基础信息
- **基础URL**: `http://localhost:8000`
- **API文档**: `http://localhost:8000/docs`
- **健康检查**: `http://localhost:8000/health`

### 主要接口

#### 1. 订单管理

**创建挂单**
```http
POST /orders/
Content-Type: application/json

{
  "psbt": "string",
  "total_price": 0.001,
  "amount": 1000,
  "runeId": "UNCOMMON•GOODS",
  "sellerAddress": "bc1p..."
}
```

**获取订单列表**
```http
GET /orders/?address={address}&order_type={type}&status={status}
```

**获取单个订单**
```http
GET /orders/{order_id}
```

**更新订单**
```http
PUT /orders/{order_id}
```

**删除订单**
```http
DELETE /orders/{order_id}
```

#### 2. 交易执行

**执行买入交易**
```http
POST /orders/{order_id}/execute
Content-Type: application/json

{
  "buyer_address": "bc1p...",
  "buyer_utxo": {...},
  "fee": 500
}
```

#### 3. PSBT协作流程

**保存协作PSBT**
```http
POST /orders/{order_id}/collaborative_psbt
```

**保存卖家签名PSBT**
```http
POST /orders/{order_id}/seller_signed_psbt
```

**保存最终PSBT**
```http
POST /orders/{order_id}/final_psbt
```

#### 4. 符文铸造

**构建铸造交易**
```http
POST /mint
Content-Type: application/json

{
  "rune_id": "UNCOMMON•GOODS",
  "amount": 1000,
  "address": "bc1p...",
  "utxo_txid": "txid",
  "utxo_index": 0,
  "input_amount": 0.001,
  "pushdata": "hex_string"
}
```

#### 5. 交易记录

**获取交易列表**
```http
GET /transactions/?buyer_address={addr}&seller_address={addr}&status={status}
```

**获取单个交易**
```http
GET /transactions/{transaction_id}
```

## 🗄️ 数据库设计

### 数据库类型
- **SQLite**: 轻量级文件数据库，适合开发和测试

### 数据表结构

#### 1. orders 表
| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | String | 主键，订单ID |
| order_type | String | 订单类型（buy/sell） |
| rune_amount | Integer | 符文数量 |
| price_btc | Float | 价格（BTC） |
| btc_address | String | 比特币地址 |
| status | String | 订单状态 |
| rune_id | String | 符文ID |
| rune_name | String | 符文名称 |
| psbt | Text | 卖家PSBT数据 |
| buyer_address | String | 买家地址 |
| collaborative_psbt | Text | 协作PSBT |
| seller_signed_psbt | Text | 卖家签名PSBT |
| final_psbt | Text | 最终PSBT |

#### 2. transactions 表
| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | String | 主键，交易ID |
| order_id | String | 关联订单ID |
| buyer_address | String | 买家地址 |
| seller_address | String | 卖家地址 |
| rune_amount | Integer | 符文数量 |
| price_btc | Float | 交易价格 |
| rune_id | String | 符文ID |
| payment_psbt | Text | 付款PSBT |
| receive_psbt | Text | 收符文PSBT |
| signed_tx | Text | 签名后的交易 |
| txid | String | 广播后的交易ID |
| status | String | 交易状态 |
| created_at | String | 创建时间 |
| completed_at | String | 完成时间 |

### 订单状态说明
- `open`: 开放状态，等待买家
- `pending_seller_signature`: 等待卖家签名
- `pending_buyer_signature`: 等待买家签名
- `completed`: 交易完成
- `cancelled`: 已取消

### 交易状态说明
- `pending`: 待处理
- `completed`: 已完成
- `failed`: 失败

## ⚙️ 配置说明

### 环境变量配置

**网络配置**
```bash
NETWORK=testnet  # 或 mainnet
```

**私钥配置**
```bash
PRIVATE_KEY=your_private_key_here
```

### 配置文件 (config.py)

**默认配置**:
- 网络类型: testnet
- 私钥: 使用默认测试私钥（仅开发环境）
- 支持WIF和十六进制格式私钥

**安全提醒**:
- 生产环境必须设置 `PRIVATE_KEY` 环境变量
- 不要使用默认测试私钥

## 🚀 部署指南

### 环境要求
- Python 3.8+
- pip 包管理器

### 安装步骤

1. **安装依赖**
```bash
cd backend
pip install -r requirements.txt
```

2. **环境配置**
```bash
# 复制环境变量示例文件
cp env_example.txt .env

# 编辑环境变量
# 设置 NETWORK 和 PRIVATE_KEY
```

3. **启动服务**
```bash
# 方式1: 使用启动脚本
python start.py

# 方式2: 直接启动
python main.py

# 方式3: 使用uvicorn
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 服务访问
- 服务地址: `http://localhost:8000`
- API文档: `http://localhost:8000/docs`
- 健康检查: `http://localhost:8000/health`

## 💻 开发指南

### 开发环境设置

1. **虚拟环境**
```bash
python -m venv venv
source venv/bin/activate  # Linux/Mac
venv\Scripts\activate     # Windows
```

2. **代码格式化**
```bash
# 建议使用 black 格式化代码
pip install black
black .
```

3. **代码检查**
```bash
# 建议使用 flake8 检查代码
pip install flake8
flake8 .
```

### 添加新功能

1. **数据模型**: 在 `models.py` 中添加新的Pydantic模型
2. **数据库表**: 在 `db.py` 中添加新的SQLAlchemy模型
3. **API端点**: 在 `main.py` 中添加新的路由函数
4. **业务逻辑**: 创建新的模块文件或在现有模块中添加方法

### 测试建议

1. **单元测试**: 为每个模块编写单元测试
2. **集成测试**: 测试API端点的完整流程
3. **网络测试**: 在测试网上验证交易功能

### 调试技巧

1. **日志输出**: 使用 `print()` 语句进行调试
2. **API文档**: 访问 `/docs` 查看交互式API文档
3. **数据库查看**: 使用SQLite工具查看数据库内容

## 🔍 常见问题

### Q1: 如何切换网络？
A: 设置环境变量 `NETWORK=mainnet` 或 `NETWORK=testnet`

### Q2: 私钥格式支持哪些？
A: 支持WIF格式和十六进制格式

### Q3: 如何添加新的符文类型？
A: 在铸造接口中传入不同的 `rune_id` 即可

### Q4: 交易失败如何处理？
A: 检查交易状态，重新构建交易或联系技术支持

## 📞 技术支持

如有问题，请检查：
1. 环境变量配置
2. 网络连接状态
3. 私钥格式是否正确
4. 数据库文件权限

---
