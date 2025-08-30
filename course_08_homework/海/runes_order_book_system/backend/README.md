# Bitcoin Runes 订单系统后端

基于 Bitcoin Runes 协议的符文交易和铸造系统后端服务。

## 功能特性

- ✅ 符文挂单交易
- ✅ 符文余额查询 (Mempool API)
- ✅ 符文铸造 (后台签名)
- ✅ UTXO 管理
- ✅ 测试网支持

## 安装依赖

```bash
pip install -r requirements.txt
```

## 配置

### 1. 环境变量配置

复制 `env_example.txt` 为 `.env` 文件并配置：

```bash
# 网络配置
NETWORK=testnet  # 或 mainnet

# 私钥配置 (WIF格式)
PRIVATE_KEY=your_private_key_here

# 其他配置...
```

### 2. 私钥配置说明

⚠️ **重要安全提示**：

- 在生产环境中，请设置 `PRIVATE_KEY` 环境变量
- 如果未设置私钥，系统将使用默认测试私钥（仅用于开发）
- 私钥用于后台签名铸造交易
- 请妥善保管私钥，不要提交到版本控制系统

**支持的私钥格式**：
- **WIF格式** (推荐): `cVwfreZB3i8iv9JpdSStd9PWhZZGGJCFLS4rEKWfbkahibwhticA`
- **十六进制格式**: `1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef`

### 3. 默认测试私钥

开发环境默认使用WIF格式测试私钥：
```
cVwfreZB3i8iv9JpdSStd9PWhZZGGJCFLS4rEKWfbkahibwhticA
```

## 启动服务

```bash
python main.py
```

服务将在 `http://localhost:8000` 启动。

## API 接口

### 挂单相关

- `POST /orders/` - 创建挂单
- `GET /orders/` - 获取挂单列表
- `GET /orders/{id}` - 获取单个挂单
- `PUT /orders/{id}` - 更新挂单
- `DELETE /orders/{id}` - 删除挂单
- `POST /orders/{id}/execute` - 执行挂单

### 符文相关

- `GET /utxos/{address}` - 获取地址UTXO（**仅返回所在交易包含OP_RETURN输出的UTXO，返回结构含op_return字段**）
- `POST /mint` - 铸造符文 (后台签名)

### 系统相关

- `GET /health` - 健康检查

## 测试

运行铸造测试：

```bash
python test_mint.py
```

## 安全说明

1. **私钥管理**：使用环境变量管理私钥
2. **网络隔离**：测试网和主网配置分离
3. **错误处理**：完善的异常处理机制
4. **日志记录**：详细的交易日志

## 开发说明

- 使用 `bitcoinutils` 库进行比特币交易操作
- 支持 P2TR (Pay-to-Taproot) 地址
- 集成 Mempool API 获取真实数据
- 后台签名铸造交易，提高安全性 