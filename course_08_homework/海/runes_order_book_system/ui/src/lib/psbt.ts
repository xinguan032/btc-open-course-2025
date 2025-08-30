import { Edict, RuneId, Runestone, some, none } from 'runelib';
import * as bitcoin from 'bitcoinjs-lib';
import * as ecc from 'tiny-secp256k1';

let eccLibInitialized = false;
if (bitcoin.initEccLib && !eccLibInitialized) {
  bitcoin.initEccLib(ecc);
  eccLibInitialized = true;
}

// 处理 Taproot 地址的辅助函数
function getOutputScript(address: string): Buffer {
  try {
    // 尝试解析为 Taproot 地址
    if (address.startsWith('tb1p') || address.startsWith('bc1p')) {
      // 对于 Taproot 地址，我们需要手动构造输出脚本
      const decoded = bitcoin.address.fromBech32(address);
      if (decoded.prefix === 'tb1p' || decoded.prefix === 'bc1p') {
        return bitcoin.script.compile([
          bitcoin.opcodes.OP_1,
          decoded.data
        ]);
      }
    }
    // 对于其他地址类型，使用标准方法
    return bitcoin.address.toOutputScript(address, bitcoin.networks.testnet);
  } catch (error) {
    console.error('地址解析失败:', address, error);
    throw new Error(`无效的地址格式: ${address}`);
  }
}

// PSBT 相关类型定义
export type PsbtBase64 = string; // Base64编码的PSBT数据

export interface Utxo {
  txid: string;
  vout: number;
  value: number;
  scriptPubKey: string;
}



export function createSellerPsbt(params: {
  utxo: Utxo;
  blockNum: number;
  txNum: number;
  amount: number;
  outputIndex: number;
  pointerIndex: number;
  change_ord_address: string;
  receiver_ord_address: string;
}) {

  const psbt = new bitcoin.Psbt({ network: bitcoin.networks.testnet });

  // 输入
  const outputIndex = params.outputIndex !== undefined ? params.outputIndex : 1;
  const pointerIndex = params.pointerIndex !== undefined ? params.pointerIndex : 2;
  console.log('[createSellerPsbt] 用到的参数:', {
    txid: params.utxo.txid,
    vout: params.utxo.vout,
    scriptPubKey: params.utxo.scriptPubKey,
    value: params.utxo.value,
    blockNum: params.blockNum,
    txNum: params.txNum,
    amount: params.amount,
    outputIndex,
    pointerIndex,
    change_ord_address: params.change_ord_address,
    receiver_ord_address: params.receiver_ord_address
  });
  psbt.addInput({
    hash: params.utxo.txid,
    index: params.utxo.vout,
    witnessUtxo: {
      script: Buffer.from(params.utxo.scriptPubKey, 'hex'),
      value: params.utxo.value,
    },
  });

  // 构造 mintstone
  const edicts: Array<Edict> = [
    new Edict(new RuneId(params.blockNum, params.txNum), BigInt(params.amount), outputIndex)
  ];
  const mintstone = new Runestone(edicts, none(), none(), some(pointerIndex));
  const opReturnScript = mintstone.encipher();

  console.log('[opReturnScript] 用到的参数:', {opReturnScript: opReturnScript});

  // 输出1：OP_RETURN
  psbt.addOutput({
    script: opReturnScript,
    value: 0
  });
  console.log('addOutput1');
  // 输出2：找零
  psbt.addOutput({
    address: params.change_ord_address,
    value: 546
  });
  // 输出3（买家）已去除，等买家购买时再添加
  console.log('addOutput2');
  
  const base64Result = psbt.toBase64();
  console.log('【createSellerPsbt输出】', {
    base64Content: base64Result,
    base64Length: base64Result.length,
    base64Preview: base64Result.substring(0, 50) + '...',
    base64End: base64Result.substring(base64Result.length - 20)
  });
  
  return base64Result;
}

export function createCollaborativePsbt(params: {
  buyerUtxo: Utxo;  // 买家的UTXO（用于支付BTC）
  sellerPsbt: PsbtBase64;  // 从数据库获取的卖家PSBT（Base64编码）
  amount: number;  // 符文数量
  total_price: number;  // 总价
  fee: number;  // 手续费
  buyerAddress: string;  // 买家地址
  sellerAddress: string;  // 卖家地址
  rune_id: string;  // 符文ID
}) {
  try {
    // 1. 验证买家UTXO金额是否足够
    const buyerInputValue = params.buyerUtxo.value;
    const requiredAmount = params.total_price; // 总价已包含手续费
    
    if (buyerInputValue < requiredAmount) {
      throw new Error(`买家UTXO金额不足！需要 ${requiredAmount} 聪，实际只有 ${buyerInputValue} 聪`);
    }
    
    // 2. 验证PSBT数据格式
    if (!params.sellerPsbt || typeof params.sellerPsbt !== 'string') {
      throw new Error('卖家PSBT数据无效：不是有效的字符串');
    }
    
    // 3. 解析卖家的PSBT（作为基础）
    let sellerPsbt;
    try {
      // 根据格式选择解析方法
      if (/^[0-9a-fA-F]+$/.test(params.sellerPsbt)) {
        sellerPsbt = bitcoin.Psbt.fromHex(params.sellerPsbt);
      } else {
        sellerPsbt = bitcoin.Psbt.fromBase64(params.sellerPsbt);
      }
    } catch (psbtError) {
      throw new Error(`卖家PSBT解析失败：${psbtError instanceof Error ? psbtError.message : '未知错误'}`);
    }
    
    // 4. 直接在卖家PSBT基础上添加买家输入
    console.log('[createCollaborativePsbt] 添加买家input参数:', {
      txid: params.buyerUtxo.txid,
      vout: params.buyerUtxo.vout,
      scriptPubKey: params.buyerUtxo.scriptPubKey,
      value: params.buyerUtxo.value
    });
    sellerPsbt.addInput({
      hash: params.buyerUtxo.txid,
      index: params.buyerUtxo.vout,
      witnessUtxo: {
        script: Buffer.from(params.buyerUtxo.scriptPubKey, 'hex'),
        value: params.buyerUtxo.value,
      },
    });
    
    // 5. 验证卖家PSBT的输出结构并添加买家输出
    
    // 5.1 验证卖家PSBT的输出结构
    // 删除未用变量 currentOutputs
    
    // 5.2 计算总输入和验证金额
    const sellerInputValue = sellerPsbt.data.inputs[0].witnessUtxo?.value || 0; // 卖家符文UTXO
    const totalInputValue = buyerInputValue + sellerInputValue;
    
    // 验证总输入是否足够支付订单
    if (totalInputValue < params.total_price) {
      throw new Error(`总输入金额不足！需要 ${params.total_price} 聪，实际只有 ${totalInputValue} 聪`);
    }
    
    // 5.3 添加买家收符文的输出
    sellerPsbt.addOutput({
      script: getOutputScript(params.buyerAddress),
      value: 546, // 符文输出的标准金额
    });
    
    // 5.4 计算并添加买家找零
    const totalOutputValue = params.total_price + 546; // 卖家收款 + 买家收符文
    const changeAmount = totalInputValue - totalOutputValue;
    
    // 总是添加买家找零输出（如果金额大于546）
    if (changeAmount > 546) {
      sellerPsbt.addOutput({
        script: getOutputScript(params.buyerAddress),
        value: changeAmount,
      });
    } else if (changeAmount < 0) {
      console.warn('【警告】总输入小于总输出，可能存在手续费问题');
    }
    
    const base64Result = sellerPsbt.toBase64();
    console.log('【createBuyerPsbt输出】', {
      base64Content: base64Result,
      base64Length: base64Result.length,
      base64Preview: base64Result.substring(0, 50) + '...',
      base64End: base64Result.substring(base64Result.length - 20)
    });
    
    return base64Result;
    
  } catch (error) {
    console.error('【创建买入PSBT失败】:', error);
    throw error;
  }
}



export async function executeBuyOrder(params: {
  order: {
    id: string;
    psbt: PsbtBase64;
    rune_amount: number;
    price_btc: number;
    btc_address: string;
    rune_id: string;
  };
  buyerUtxo: Utxo;
  buyerAddress: string;
}): Promise<{
  success: boolean;
  txid?: string;
  error?: string;
  status?: 'pending_seller_signature' | 'pending_buyer_signature' | 'completed';
  message?: string;
  collaborativePsbt?: string;  // 协作式PSBT
}> {
  console.log('【执行买入订单】', params);
  
  try {
    // 1. 验证订单数据
    if (!params.order || !params.order.psbt) {
      console.error('【订单数据验证失败】', {
        订单存在: !!params.order,
        订单PSBT存在: !!(params.order && params.order.psbt),
        订单详情: params.order
      });
      throw new Error('订单数据不完整，缺少PSBT信息');
    }
    
    console.log('【订单数据验证通过】', {
      订单ID: params.order.id,
      PSBT长度: params.order.psbt.length,
      符文数量: params.order.rune_amount,
      价格: params.order.price_btc
    });
    
    // 2. 创建协作式PSBT
    const collaborativePsbt = createCollaborativePsbt({
      buyerUtxo: params.buyerUtxo,
      sellerPsbt: params.order.psbt,
      amount: params.order.rune_amount,
      total_price: params.order.price_btc,
      fee: 0,
      buyerAddress: params.buyerAddress,
      sellerAddress: params.order.btc_address,
      rune_id: params.order.rune_id
    });
    
    // 3. 买家签名
    if (!window.unisat || !window.unisat.signPsbt) {
      throw new Error('未检测到 Unisat 钱包或其 signPsbt 方法');
    }
    
    const signedPsbt = await window.unisat.signPsbt(collaborativePsbt);
    
    // 4. 提交到后端执行订单
    const response = await fetch(`http://localhost:8000/orders/${params.order.id}/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        buyer_address: params.buyerAddress,
        buyer_utxo: params.buyerUtxo,
        signed_psbt: signedPsbt,
        payment_psbt: signedPsbt,
        receive_psbt: signedPsbt,
        signed_tx: signedPsbt,
      }),
    });
    
    if (response.ok) {
      const result = await response.json();
      console.log('【订单执行成功】', result);
      
      return {
        success: true,
        txid: result.txid || 'pending',
        collaborativePsbt: collaborativePsbt
      };
    } else {
      const errorText = await response.text();
      console.error('【订单执行失败】', response.status, errorText);
      
      return {
        success: false,
        error: `订单执行失败: ${response.status} - ${errorText}`
      };
    }
    
  } catch (error) {
    console.error('【执行买入订单失败】:', error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    };
  }
} 

 