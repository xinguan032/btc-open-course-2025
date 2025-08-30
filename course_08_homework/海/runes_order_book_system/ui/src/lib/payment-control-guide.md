# 原子交换付款金额控制机制

## 1. 控制机制概述

### 问题场景
- 买家不付款
- 买家付款金额不足
- 买家修改付款金额
- 买家不签名交易

### 解决方案
通过PSBT的固定输出和多重验证机制确保付款金额正确。

## 2. 控制机制详解

### 2.1 前端验证（第一道防线）
```typescript
// 在UTXO选择器中验证
const requiredAmount = order.price_btc; // 订单总价
const buyerUtxoValue = selectedUtxo.value;

if (buyerUtxoValue < requiredAmount) {
  throw new Error(`UTXO金额不足！需要 ${requiredAmount} 聪，实际只有 ${buyerUtxoValue} 聪`);
}
```

### 2.2 PSBT构建验证（第二道防线）
```typescript
// 在createBuyerPsbt中验证
const buyerInputValue = params.buyerUtxo.value;
const requiredAmount = params.total_price; // 总价已包含手续费

if (buyerInputValue < requiredAmount) {
  throw new Error(`买家UTXO金额不足！需要 ${requiredAmount} 聪，实际只有 ${buyerInputValue} 聪`);
}
```

### 2.3 固定输出金额（第三道防线）
```typescript
// 卖家收款输出 - 金额固定，买家无法修改
buyerPsbt.addOutput({
  address: params.sellerAddress,
  value: params.total_price, // 这个金额是固定的，买家无法修改
});
```

### 2.4 后端验证（第四道防线）
```python
# 后端验证买家UTXO金额
buyer_utxo_value = float(buyer_utxo['value']) * 100000000  # 转换为聪
if buyer_utxo_value < order.price_btc:  # 总价已包含手续费
    raise HTTPException(status_code=400, detail="Insufficient UTXO balance")
```

## 3. 具体控制流程

### 3.1 挂单阶段（卖家控制）
```typescript
// 卖家创建PSBT时固定价格
const sellerPsbt = createSellerPsbt({
  utxo: sellerRuneUtxo,
  blockNum: 123,
  txNum: 456,
  amount: 1000,        // 符文数量固定
  total_price: 5000,   // 总价固定
  change_ord_address: sellerAddress
});

// 存储到数据库，价格不可修改
```

### 3.2 买入阶段（多重验证）
```typescript
// 1. UTXO选择验证
const validUtxos = buyerUtxos.filter(utxo => utxo.value >= requiredAmount);

// 2. PSBT构建验证
if (buyerUtxo.value < requiredAmount) {
  throw new Error('金额不足');
}

// 3. 固定输出验证
buyerPsbt.addOutput({
  address: sellerAddress,
  value: order.price_btc, // 使用订单中的固定价格
});

// 4. 后端最终验证
const response = await fetch('/orders/${orderId}/execute', {
  method: 'POST',
  body: JSON.stringify({
    buyer_utxo: selectedUtxo,
    // 后端会再次验证金额
  })
});
```

## 4. 安全机制

### 4.1 金额不可修改
- **订单价格**：存储在数据库中，买家无法修改
- **PSBT输出**：卖家收款金额在PSBT中固定
- **多重验证**：前端、PSBT、后端三重验证

### 4.2 签名验证
- **卖家签名**：确保卖家同意以固定价格出售
- **买家签名**：确保买家同意支付固定金额
- **双重签名**：需要双方都签名才能广播

### 4.3 原子性保证
- **单一交易**：所有操作在一个交易中完成
- **要么全成功，要么全失败**：不存在部分付款的情况

## 5. 错误处理

### 5.1 金额不足
```typescript
// 前端提示
if (utxo.value < requiredAmount) {
  alert(`UTXO金额不足！需要 ${requiredAmount} 聪，实际只有 ${utxo.value} 聪`);
  return;
}

// 后端拒绝
if (buyer_utxo_value < order.price_btc) {
  return { error: 'Insufficient balance' };
}
```

### 5.2 买家不签名
```typescript
// 交易无法广播
if (!buyerSignature) {
  throw new Error('买家未签名，交易无法广播');
}
```

### 5.3 网络错误
```typescript
// 交易失败，UTXO保持不变
try {
  await broadcastTransaction(signedPsbt);
} catch (error) {
  // 交易失败，所有UTXO保持不变
  console.error('交易广播失败，UTXO未消耗');
}
```

## 6. 实际示例

### 6.1 正常流程
```
1. 卖家挂单：1000符文，价格5000聪（已包含手续费）
2. 买家选择UTXO：6000聪（足够）
3. 构建PSBT：卖家收款5000聪（固定）
4. 买家签名：同意支付5000聪
5. 广播交易：成功，符文转移给买家
```

### 6.2 异常情况
```
1. 买家UTXO不足：4000聪 < 5000聪（总价已包含手续费）
   → 前端拒绝，无法选择UTXO

2. 买家修改PSBT：尝试改为4000聪
   → 后端验证失败，拒绝交易

3. 买家不签名：PSBT缺少买家签名
   → 交易无法广播，UTXO未消耗

4. 网络错误：交易广播失败
   → 所有UTXO保持不变，可重试
```

## 7. 总结

通过多层验证机制确保：
1. **金额固定**：买家无法修改付款金额
2. **余额验证**：确保买家有足够余额
3. **签名验证**：确保双方都同意交易
4. **原子性**：要么全成功，要么全失败
5. **安全性**：防止各种欺诈行为 