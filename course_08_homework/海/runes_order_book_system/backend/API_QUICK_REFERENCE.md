# Bitcoin Runes 挂单系统 - API 接口速查表

## 🚀 快速开始

**服务地址**: `http://localhost:8000`  
**API文档**: `http://localhost:8000/docs`  
**健康检查**: `http://localhost:8000/health`

## 📋 订单管理接口

### 创建挂单
```http
POST /orders/
```
**请求体**:
```json
{
  "psbt": "string",
  "total_price": 0.001,
  "amount": 1000,
  "runeId": "UNCOMMON•GOODS",
  "sellerAddress": "bc1p..."
}
```

### 获取订单列表
```http
GET /orders/?address={address}&order_type={type}&status={status}
```

### 获取单个订单
```http
GET /orders/{order_id}
```

### 更新订单
```http
PUT /orders/{order_id}
```

### 删除订单
```http
DELETE /orders/{order_id}
```

## 💰 交易执行接口

### 执行买入交易
```http
POST /orders/{order_id}/execute
```
**请求体**:
```json
{
  "buyer_address": "bc1p...",
  "buyer_utxo": {...},
  "fee": 500
}
```

## 🔐 PSBT协作流程接口

### 保存协作PSBT
```http
POST /orders/{order_id}/collaborative_psbt
```
**请求体**:
```json
{
  "collaborative_psbt": "string",
  "buyer_address": "bc1p..."
}
```

### 保存卖家签名PSBT
```http
POST /orders/{order_id}/seller_signed_psbt
```
**请求体**:
```json
{
  "seller_signed_psbt": "string"
}
```

### 保存最终PSBT
```http
POST /orders/{order_id}/final_psbt
```
**请求体**:
```json
{
  "final_psbt": "string"
}
```

## 🔨 符文铸造接口

### 构建铸造交易
```http
POST /mint
```
**请求体**:
```json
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

## 📊 交易记录接口

### 获取交易列表
```http
GET /transactions/?buyer_address={addr}&seller_address={addr}&status={status}
```

### 获取单个交易
```http
GET /transactions/{transaction_id}
```

## 📝 数据模型

### 订单状态
- `open` - 开放状态
- `pending_seller_signature` - 等待卖家签名
- `pending_buyer_signature` - 等待买家签名
- `completed` - 交易完成
- `cancelled` - 已取消

### 交易状态
- `pending` - 待处理
- `completed` - 已完成
- `failed` - 失败

## 🔧 工具接口

### 插入交易记录
```http
POST /insert_transaction
```
**请求体**:
```json
{
  "order_id": "string",
  "txid": "string",
  "final_psbt": "string"
}
```

## 📱 响应格式

### 成功响应
```json
{
  "status": "ok",
  "data": {...}
}
```

### 错误响应
```json
{
  "detail": "错误描述"
}
```

## 🌐 网络配置

### 环境变量
```bash
NETWORK=testnet  # 或 mainnet
PRIVATE_KEY=your_private_key
```

### 支持的私钥格式
- WIF格式: `cPN1AkmyyCMXR27JtotUyvjwb6Bxp5cFsnJWop7cZ7V2F6QTn6RW`
- 十六进制格式: `1234567890abcdef...`

## 🚨 注意事项

1. **私钥安全**: 生产环境必须设置 `PRIVATE_KEY` 环境变量
2. **网络选择**: 测试环境使用 `testnet`，生产环境使用 `mainnet`
3. **地址格式**: 支持 P2TR 地址类型
4. **手续费**: 系统会自动计算合适的手续费
5. **错误处理**: 所有接口都包含完整的错误处理

## 📞 技术支持

- 查看详细文档: `BACKEND_DOCUMENTATION.md`
- 在线API文档: `http://localhost:8000/docs`
- 健康检查: `http://localhost:8000/health`
