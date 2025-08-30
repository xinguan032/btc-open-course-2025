from bitcoinutils.setup import setup
from bitcoinutils.utils import to_satoshis
from bitcoinutils.transactions import Transaction, TxInput, TxOutput, TxWitnessInput
from bitcoinutils.keys import PrivateKey, P2trAddress
from bitcoinutils.script import Script
from tools.tools_broadcast import broadcast_transaction, print_broadcast_result
from config import Config
import hashlib
import time
import random

class RunesMinter:
    def __init__(self, network='testnet'):
        """初始化符文铸造器"""
        setup(network)
        self.network = network
        self.private_key = Config.get_private_key()
    
    def create_mint_runestone_data(self, pushdata: str) -> str:
        """使用前端生成的pushdata"""
        if pushdata is None:
            raise ValueError("pushdata cannot be None")
        # 去掉前面6个字符
        if len(pushdata) > 6:
            return pushdata[6:]
        else:
            raise ValueError("pushdata长度不足，无法去掉前6个字符")
    
    def build_and_sign_mint_transaction(self, 
                                       utxo_txid: str,
                                       utxo_index: int,
                                       input_amount: float,
                                       rune_id: str,
                                       amount: int,
                                       pushdata: str,
                                       recipient_address: str | None = None) -> dict:
        """构建并签名铸造交易"""
        try:
            print(f"构建并签名铸造交易...")
            print(f"符文ID: {rune_id}")
            print(f"UTXO: {utxo_txid}:{utxo_index}")
            print(f"输入金额: {input_amount} BTC")
            
            # 创建私钥和地址 - 支持WIF格式
            try:
                # 尝试WIF格式
                from_private_key = PrivateKey(wif=self.private_key)
                print(f"使用WIF格式私钥")
            except:
                # 如果WIF失败，尝试十六进制格式
                from_private_key = PrivateKey(secret_exponent=int(self.private_key, 16))
                print(f"使用十六进制格式私钥")
            
            from_address = from_private_key.get_public_key().get_taproot_address()
            
            # 创建接收地址
            if recipient_address:
                to_address = P2trAddress(recipient_address)
            else:
                to_address = from_address
            
            print(f"发送方地址 (P2TR): {from_address.to_string()}")
            print(f"接收方地址 (P2TR): {to_address.to_string()}")
            
            # 创建交易输入
            txin = TxInput(utxo_txid, utxo_index)
            
            # 创建OP_RETURN输出（铸造Runestone）
            runestone_data = self.create_mint_runestone_data(pushdata)
            op_return_script = Script([
                'OP_RETURN',
                'OP_13',  # OP_PUSHNUM_13
                runestone_data
            ])
            
            # 输出 OP_RETURN script 的内容
            print(f"\nOP_RETURN Script 内容:")
            print(f"Runestone Data (hex): {runestone_data}")
            
            # OP_RETURN 输出（0 金额）
            op_return_output = TxOutput(0, op_return_script)
            
            # 接收 Runes 的输出（最小 546 sats）
            runes_amount = 0.00000546  # 546 sats
            runes_output = TxOutput(
                to_satoshis(runes_amount),
                to_address.to_script_pub_key()
            )
            
            # 找零输出（如果需要）
            fee = 0.00000450  # 手续费
            change_amount = input_amount - runes_amount - fee
            
            outputs = [op_return_output, runes_output]
            
            # 如果有找零，添加找零输出
            if change_amount > 0.00000546:  # 大于 dust limit
                change_output = TxOutput(
                    to_satoshis(change_amount),
                    from_address.to_script_pub_key()
                )
                outputs.append(change_output)
            
            # 创建交易（启用 segwit）
            tx = Transaction([txin], outputs, has_segwit=True)
            
            print("\n未签名的交易:")
            print(tx.serialize())
            print("\nTxId:", tx.get_txid())
            
            # 签名交易
            sig = from_private_key.sign_taproot_input(
                tx,
                0,
                [from_address.to_script_pub_key()],  # scripts
                [to_satoshis(input_amount)]  # amounts
            )
            
            # 添加见证数据
            tx.witnesses.append(TxWitnessInput([sig]))
            
            # 获取签名后的交易
            signed_tx = tx.serialize()
            
            print("\n已签名的交易:")
            print(signed_tx)
            
            # 广播交易
            broadcast_result = self.broadcast_transaction(signed_tx)
            
            return {
                "success": True,
                "rune_id": rune_id,
                "amount": amount,
                "txid": tx.get_txid(),
                "signed_transaction": signed_tx,
                "from_address": from_address.to_string(),
                "to_address": to_address.to_string(),
                "fee": fee,
                "change_amount": change_amount,
                "transaction_size": tx.get_size(),
                "virtual_size": tx.get_vsize(),
                "runestone_data": runestone_data,
                "broadcast_success": broadcast_result["success"],
                "broadcast_message": broadcast_result["message"],
                "broadcast_txid": broadcast_result.get("txid", ""),
                "message": "交易已签名并广播到网络"
            }
            
        except Exception as e:
            print(f"构建和签名交易失败: {str(e)}")
            return {
                "success": False,
                "error": str(e)
            }
    
    def broadcast_transaction(self, signed_tx: str) -> dict:
        """广播交易到网络"""
        try:
            print(f"广播交易: {signed_tx[:64]}...")
            
            # 使用新的广播工具
            result = broadcast_transaction(signed_tx, network=self.network)
            
            # 打印广播结果
            print_broadcast_result(result)
            
            return {
                "success": result["success"],
                "message": "交易已广播到网络" if result["success"] else f"广播失败: {result['error']}",
                "txid": result["txid"],
                "url": result["url"]
            }
        except Exception as e:
            return {
                "success": False,
                "error": f"广播失败: {str(e)}"
            } 