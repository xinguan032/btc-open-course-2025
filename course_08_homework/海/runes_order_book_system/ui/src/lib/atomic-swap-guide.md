# 原子交换PSBT关系与签名使用指南

## 1. PSBT关系概述

### 卖家PSBT（挂单时创建）
```typescript
// 卖家PSBT结构
{
  输入: [
    {
      hash: "卖家的符文UTXO的txid",
      index: 0,
      witnessUtxo: { script: "符文UTXO的scriptPubKey", value: 546 }
    }
  ],
  输出: [
    {
      script: "OP_RETURN符文数据",  // 输出0 - 符文转移指令
      value: 0
    },
    {
      address: "卖家地址",          // 输出1 - 卖家找零
      value: 546
    }
  ],
  部分签名: [
    {
      pubkey: "卖家公钥",
      signature: "卖家对符文UTXO的签名"
    }
  ]
}
```

### 买家PSBT（买入时创建）
```typescript
// 买家PSBT结构 - 基于卖家PSBT扩展
{
  输入: [
    {
      hash: "卖家的符文UTXO的txid",  // 从卖家PSBT复制
      index: 0,
      witnessUtxo: { script: "符文UTXO的scriptPubKey", value: 546 },
      partialSig: "卖家的部分签名"   // 保留卖家签名
    },
    {
      hash: "买家的付款UTXO的txid",  // 新增买家输入
      index: 0,
      witnessUtxo: { script: "付款UTXO的scriptPubKey", value: 10000 }
    }
  ],
  输出: [
    {
      address: "卖家地址",          // 输出0 - 卖家收款
      value: 5000
    },
    {
      address: "买家地址",          // 输出1 - 买家收符文
      value: 546
    },
    {
      script: "OP_RETURN符文数据",  // 输出2 - 符文转移指令（从卖家PSBT复制）
      value: 0
    },
    {
      address: "买家地址",          // 输出3 - 买家找零
      value: 4454
    }
  ]
}
```

## 2. 结合方式详解

### 步骤1：卖家创建PSBT
1. **输入**：卖家的符文UTXO
2. **输出1**：OP_RETURN（符文转移指令）
3. **输出2**：卖家找零
4. **签名**：卖家对符文UTXO进行签名
5. **存储**：将PSBT存储到数据库

### 步骤2：买家基于卖家PSBT构建
1. **复制卖家输入**：将卖家的符文UTXO输入复制到买家PSBT
2. **保留卖家签名**：保留卖家对符文UTXO的部分签名
3. **添加买家输入**：添加买家的付款UTXO
4. **复制OP_RETURN**：从卖家PSBT复制符文转移指令
5. **添加新输出**：卖家收款、买家收符文、买家找零

## 3. 签名使用流程

### 卖家签名（挂单时）
```typescript
// 1. 卖家创建PSBT
const sellerPsbt = createSellerPsbt({
  utxo: sellerRuneUtxo,
  blockNum: 123,
  txNum: 456,
  amount: 1000,
  change_ord_address: sellerAddress
});

// 2. 卖家签名
const signedSellerPsbt = await window.unisat.signPsbt(sellerPsbt);

// 3. 存储到数据库
// 此时PSBT包含卖家的部分签名
```

### 买家签名（买入时）
```typescript
// 1. 买家基于卖家PSBT构建完整PSBT
const buyerPsbt = createBuyerPsbt({
  buyerUtxo: buyerPaymentUtxo,
  sellerPsbt: signedSellerPsbt, // 包含卖家签名的PSBT
  amount: 1000,
  total_price: 5000,
  buyerAddress: buyerAddress,
  sellerAddress: sellerAddress
});

// 2. 买家签名（只对买家的输入签名）
const signedBuyerPsbt = await window.unisat.signPsbt(buyerPsbt);

// 3. 此时PSBT包含：
// - 卖家对符文UTXO的签名
// - 买家对付款UTXO的签名
```

### 最终交易
```typescript
// 完整的原子交换交易包含：
// 1. 卖家的符文UTXO（已签名）
// 2. 买家的付款UTXO（已签名）
// 3. 卖家收款输出
// 4. 买家收符文输出
// 5. OP_RETURN符文转移指令
// 6. 找零输出

// 广播交易
const txid = await broadcastTransaction(signedBuyerPsbt);
```

## 4. 原子性保证

### 为什么是原子的？
1. **单一交易**：所有操作在一个交易中完成
2. **要么全部成功，要么全部失败**：不存在部分执行的情况
3. **签名验证**：需要买卖双方都签名才能广播
4. **符文转移**：符文转移和BTC支付在同一交易中

### 安全机制
1. **卖家签名验证**：确保卖家同意转移符文
2. **买家签名验证**：确保买家同意支付BTC
3. **OP_RETURN验证**：确保符文转移指令正确
4. **金额验证**：确保支付金额正确

## 5. 错误处理

### 常见错误
1. **卖家PSBT解析失败**：检查PSBT格式和签名
2. **OP_RETURN找不到**：检查卖家PSBT输出结构
3. **金额不足**：检查买家UTXO余额
4. **签名失败**：检查钱包连接和权限

### 回滚机制
1. **交易失败**：所有UTXO保持不变
2. **部分签名**：可以重新构建PSBT
3. **网络错误**：可以重试广播 