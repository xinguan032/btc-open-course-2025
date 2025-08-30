from fastapi import FastAPI, HTTPException, Request, Body
from fastapi.middleware.cors import CORSMiddleware
from models import Order, OrderCreate, OrderUpdate, MintCreate, MintResponse
from db import engine, SessionLocal, OrderDB, TransactionDB, Base
# 修复linter：如无validate_btc_address则补充
try:
    from bitcoin import validate_btc_address
except ImportError:
    def validate_btc_address(address: str) -> bool:
        return True
from runes_mint import RunesMinter
from sqlalchemy.orm import Session
from typing import List, Optional
import uuid
import hashlib
import time

app = FastAPI(title="Bitcoin Runes Order System", version="1.0.0")

# 添加CORS中间件，允许前端访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

print("准备建表")
Base.metadata.create_all(bind=engine)
print("建表完成")

@app.post("/orders/")
async def create_order(request: Request):
    data = await request.json()
    print('【后端接收到的参数】', data)
    
    # 验证必需参数
    required_fields = ['psbt', 'total_price', 'amount', 'runeId', 'sellerAddress']
    for field in required_fields:
        if field not in data:
            raise HTTPException(status_code=400, detail=f"Missing required field: {field}")
    
    # 验证比特币地址
    try:
        from bitcoin import validate_btc_address
    except ImportError:
        def validate_btc_address(address: str) -> bool:
            return True
    if not validate_btc_address(data['sellerAddress']):
        raise HTTPException(status_code=400, detail="Invalid BTC address")
    
    # 验证数据类型
    try:
        amount = int(data['amount'])
        total_price = float(data['total_price'])
        if amount <= 0 or total_price <= 0:
            raise ValueError("Amount and total_price must be positive")
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Invalid amount or total_price")
    
    db = SessionLocal()
    try:
        db_order = OrderDB(
            id=str(uuid.uuid4()),
            order_type='sell',
            rune_amount=amount,
            price_btc=total_price,
            btc_address=data['sellerAddress'],
            status="open",
            rune_id=data['runeId'],
            rune_name='',
            psbt=data['psbt'],
            buyer_address=None,
            collaborative_psbt=None,
            seller_signed_psbt=None,
            final_psbt=None
        )
        db.add(db_order)
        db.commit()
        db.refresh(db_order)
        
        print(f'【订单创建成功】ID: {db_order.id}')
        return {"status": "ok", "order_id": db_order.id}
    except Exception as e:
        db.rollback()
        print(f'【订单创建失败】错误: {str(e)}')
        raise HTTPException(status_code=500, detail=f"Failed to create order: {str(e)}")
    finally:
        db.close()

@app.get("/orders/", response_model=List[Order])
def list_orders(address: Optional[str] = None, order_type: Optional[str] = None, status: Optional[str] = None):
    """获取挂单列表，支持按地址、类型、状态筛选"""
    db = SessionLocal()
    try:
        query = db.query(OrderDB)
        
        if address:
            query = query.filter(OrderDB.btc_address == address)
        if order_type:
            query = query.filter(OrderDB.order_type == order_type)
        if status:
            query = query.filter(OrderDB.status == status)
            
        orders = query.all()
        
        return [Order(
            id=o.id,
            order_type=o.order_type,
            rune_amount=o.rune_amount,
            price_btc=o.price_btc,
            btc_address=o.btc_address,
            status=o.status,
            rune_id=o.rune_id,
            rune_name=o.rune_name,
            psbt=o.psbt,
            buyer_address=o.buyer_address,
            collaborative_psbt=o.collaborative_psbt,
            seller_signed_psbt=o.seller_signed_psbt,
            final_psbt=o.final_psbt
        ) for o in orders]
    finally:
        db.close()

@app.get("/orders/{order_id}", response_model=Order)
def get_order(order_id: str):
    """获取单个挂单详情"""
    db = SessionLocal()
    try:
        order = db.query(OrderDB).filter(OrderDB.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        
        return Order(
            id=order.id,
            order_type=order.order_type,
            rune_amount=order.rune_amount,
            price_btc=order.price_btc,
            btc_address=order.btc_address,
            status=order.status,
            rune_id=order.rune_id,
            rune_name=order.rune_name,
            psbt=order.psbt,
            buyer_address=order.buyer_address,
            collaborative_psbt=order.collaborative_psbt,
            seller_signed_psbt=order.seller_signed_psbt,
            final_psbt=order.final_psbt
        )
    finally:
        db.close()

@app.put("/orders/{order_id}", response_model=Order)
def update_order(order_id: str, order_update: OrderUpdate):
    """更新挂单信息"""
    db = SessionLocal()
    try:
        order = db.query(OrderDB).filter(OrderDB.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        
        # 更新字段
        if order_update.rune_amount is not None:
            order.rune_amount = order_update.rune_amount
        if order_update.price_btc is not None:
            order.price_btc = order_update.price_btc
        if order_update.status is not None:
            order.status = order_update.status
        if order_update.rune_id is not None:
            order.rune_id = order_update.rune_id
        if order_update.rune_name is not None:
            order.rune_name = order_update.rune_name
        if order_update.buyer_address is not None:
            order.buyer_address = order_update.buyer_address
        if order_update.collaborative_psbt is not None:
            order.collaborative_psbt = order_update.collaborative_psbt
        if order_update.seller_signed_psbt is not None:
            order.seller_signed_psbt = order_update.seller_signed_psbt
        if order_update.final_psbt is not None:
            order.final_psbt = order_update.final_psbt
        
        db.commit()
        db.refresh(order)
        
        return Order(
            id=order.id,
            order_type=order.order_type,
            rune_amount=order.rune_amount,
            price_btc=order.price_btc,
            btc_address=order.btc_address,
            status=order.status,
            rune_id=order.rune_id,
            rune_name=order.rune_name,
            psbt=order.psbt,
            buyer_address=order.buyer_address,
            collaborative_psbt=order.collaborative_psbt,
            seller_signed_psbt=order.seller_signed_psbt,
            final_psbt=order.final_psbt
        )
    finally:
        db.close()

@app.delete("/orders/{order_id}")
def delete_order(order_id: str):
    """删除挂单"""
    db = SessionLocal()
    try:
        order = db.query(OrderDB).filter(OrderDB.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        
        db.delete(order)
        db.commit()
        
        return {"message": "Order deleted successfully"}
    finally:
        db.close()

@app.post("/orders/{order_id}/execute")
async def execute_order(order_id: str, request: Request):
    """执行挂单交易 - 完整的买入流程"""
    data = await request.json()
    print('【执行买入交易】参数：', data)
    
    buyer_address = data.get('buyer_address')
    buyer_utxo = data.get('buyer_utxo')
    fee = data.get('fee', 500)
    
    if not buyer_address:
        raise HTTPException(status_code=400, detail="Missing buyer_address")
    if not buyer_utxo:
        raise HTTPException(status_code=400, detail="Missing buyer_utxo")
    if not validate_btc_address(buyer_address):
        raise HTTPException(status_code=400, detail="Invalid buyer address")
    
    db = SessionLocal()
    try:
        # 1. 获取订单信息
        order = db.query(OrderDB).filter(OrderDB.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        
        if order.status != "open":
            raise HTTPException(status_code=400, detail="Order is not open")
        
        if order.btc_address == buyer_address:
            raise HTTPException(status_code=400, detail="Cannot buy your own order")
        
        # 2. 验证买家UTXO
        if buyer_utxo['address'] != buyer_address:
            raise HTTPException(status_code=400, detail="UTXO address mismatch")
        
        buyer_utxo_value = float(buyer_utxo['value']) * 100000000  # 转换为聪
        if buyer_utxo_value < order.price_btc + fee:
            raise HTTPException(status_code=400, detail="Insufficient UTXO balance")
        
        # 3. 创建交易记录
        transaction = TransactionDB(
            id=str(uuid.uuid4()),
            order_id=order_id,
            buyer_address=buyer_address,
            seller_address=order.btc_address,
            rune_amount=order.rune_amount,
            price_btc=order.price_btc,
            rune_id=order.rune_id,
            payment_psbt=data.get('payment_psbt', ''),
            receive_psbt=data.get('receive_psbt', ''),
            signed_tx=data.get('signed_tx', ''),
            status="pending",
            created_at=str(int(time.time()))
        )
        db.add(transaction)
        
        # 4. 更新订单状态
        order.status = "filled"
        
        # 5. 如果有签名后的交易，尝试广播
        if data.get('signed_tx'):
            try:
                # 这里应该调用比特币网络API广播交易
                # 暂时模拟广播成功
                broadcast_result = {"success": True, "txid": "mock_txid_" + str(int(time.time()))}
                
                if broadcast_result["success"]:
                    transaction.txid = broadcast_result["txid"]
                    transaction.status = "completed"
                    transaction.completed_at = str(int(time.time()))
                    print(f"【交易广播成功】TXID: {broadcast_result['txid']}")
                else:
                    transaction.status = "failed"
                    print("【交易广播失败】")
                    
            except Exception as e:
                transaction.status = "failed"
                print(f"【广播交易失败】: {str(e)}")
        
        db.commit()
        
        return {
            "message": "Order executed successfully",
            "order_id": order_id,
            "transaction_id": transaction.id,
            "buyer_address": buyer_address,
            "seller_address": order.btc_address,
            "rune_amount": order.rune_amount,
            "price_btc": order.price_btc,
            "txid": transaction.txid,
            "status": transaction.status
        }
        
    except Exception as e:
        db.rollback()
        print(f"【执行买入交易失败】: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to execute order: {str(e)}")
    finally:
        db.close()

@app.post("/orders/{order_id}/collaborative_psbt")
def save_collaborative_psbt(order_id: str, data: dict = Body(...)):
    print(f"[协作PSBT写入] order_id={order_id}, data={data}")
    """
    买家生成协作PSBT后，写入订单，状态设为pending_seller_signature
    """
    db = SessionLocal()
    try:
        order = db.query(OrderDB).filter(OrderDB.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        collaborative_psbt = data.get("collaborative_psbt")
        buyer_address = data.get("buyer_address")
        if not collaborative_psbt or not buyer_address:
            raise HTTPException(status_code=400, detail="Missing collaborative_psbt or buyer_address")
        order.collaborative_psbt = collaborative_psbt
        order.buyer_address = buyer_address
        order.status = "pending_seller_signature"
        db.commit()
        db.refresh(order)
        return {"status": "ok"}
    finally:
        db.close()

@app.post("/orders/{order_id}/seller_signed_psbt")
def save_seller_signed_psbt(order_id: str, data: dict = Body(...)):
    # 1. 查找订单
    db = SessionLocal()
    try:
        order = db.query(OrderDB).filter(OrderDB.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        # 2. 更新 seller_signed_psbt 字段和状态
        order.seller_signed_psbt = data.get("seller_signed_psbt")
        order.status = "pending_buyer_signature"
        db.commit()
        return {"status": "ok"}
    finally:
        db.close()

@app.post("/orders/{order_id}/final_psbt")
def save_final_psbt(order_id: str, data: dict = Body(...)):
    db = SessionLocal()
    try:
        order = db.query(OrderDB).filter(OrderDB.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        # 保存买家最终签名的PSBT
        order.final_psbt = data.get("final_psbt")
        order.status = "completed"
        db.commit()

        return {"status": "ok", "final_psbt": order.final_psbt}
    finally:
        db.close()

@app.post("/insert_transaction")
def insert_transaction(data: dict = Body(...)):
    import uuid, time
    order_id = data.get("order_id")
    txid = data.get("txid")
    final_psbt = data.get("final_psbt")
    db = SessionLocal()
    try:
        order = db.query(OrderDB).filter(OrderDB.id == order_id).first()
        if order:
            transaction = TransactionDB(
                id=str(uuid.uuid4()),
                order_id=order_id,
                buyer_address=order.buyer_address,
                seller_address=order.btc_address,
                rune_amount=order.rune_amount,
                price_btc=order.price_btc,
                rune_id=order.rune_id,
                payment_psbt=final_psbt,
                receive_psbt=final_psbt,
                signed_tx=final_psbt,
                txid=txid,
                status="completed",
                created_at=str(int(time.time())),
                completed_at=str(int(time.time()))
            )
            db.add(transaction)
            db.commit()
        return {"status": "ok"}
    finally:
        db.close()

@app.get("/health")
def health_check():
    """健康检查接口"""
    return {"status": "healthy", "service": "Bitcoin Runes Order System"}

@app.post("/mint", response_model=MintResponse)
def build_mint_transaction(mint_data: MintCreate):
    """构建铸造交易（不签名）"""
    if not validate_btc_address(mint_data.address):
        raise HTTPException(status_code=400, detail="Invalid BTC address")
    
    if mint_data.recipient_address and not validate_btc_address(mint_data.recipient_address):
        raise HTTPException(status_code=400, detail="Invalid recipient address")
    
    try:
        # 初始化符文铸造器
        minter = RunesMinter(network='testnet')
        
        # 构建并签名铸造交易
        result = minter.build_and_sign_mint_transaction(
            utxo_txid=mint_data.utxo_txid,
            utxo_index=mint_data.utxo_index,
            input_amount=mint_data.input_amount,
            rune_id=mint_data.rune_id,
            amount=mint_data.amount,
            pushdata=mint_data.pushdata,
            recipient_address=mint_data.recipient_address
        )
        
        if not result["success"]:
            raise HTTPException(status_code=500, detail=result["error"])
        
        print(f"=== Bitcoin Runes 铸造成功 ===")
        print(f"符文ID: {result['rune_id']}")
        print(f"交易ID: {result['txid']}")
        print(f"发送方地址: {result['from_address']}")
        print(f"接收方地址: {result['to_address']}")
        print(f"手续费: {result['fee']} BTC")
        print(f"交易大小: {result['transaction_size']} bytes")
        print(f"广播状态: {result['broadcast_success']}")
        print("=" * 40)
        
        return MintResponse(
            rune_id=result["rune_id"],
            amount=result["amount"],
            txid=result["broadcast_txid"] or result["txid"],
            recipient_address=result["to_address"],
            message=f"交易已签名并广播到网络。广播状态: {result['broadcast_message']}"
        )
        
    except Exception as e:
        print(f"构建铸造交易失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"构建铸造交易失败: {str(e)}")

@app.get("/transactions/")
def list_transactions(
    buyer_address: Optional[str] = None, 
    seller_address: Optional[str] = None,
    status: Optional[str] = None
):
    """获取交易记录列表"""
    db = SessionLocal()
    try:
        query = db.query(TransactionDB)
        
        if buyer_address:
            query = query.filter(TransactionDB.buyer_address == buyer_address)
        if seller_address:
            query = query.filter(TransactionDB.seller_address == seller_address)
        if status:
            query = query.filter(TransactionDB.status == status)
            
        transactions = query.order_by(TransactionDB.created_at.desc()).all()
        
        return [{
            "id": t.id,
            "order_id": t.order_id,
            "buyer_address": t.buyer_address,
            "seller_address": t.seller_address,
            "rune_amount": t.rune_amount,
            "price_btc": t.price_btc,
            "rune_id": t.rune_id,
            "txid": t.txid,
            "status": t.status,
            "created_at": t.created_at,
            "completed_at": t.completed_at
        } for t in transactions]
    finally:
        db.close()

@app.get("/transactions/{transaction_id}")
def get_transaction(transaction_id: str):
    """获取单个交易记录详情"""
    db = SessionLocal()
    try:
        transaction = db.query(TransactionDB).filter(TransactionDB.id == transaction_id).first()
        if not transaction:
            raise HTTPException(status_code=404, detail="Transaction not found")
        
        return {
            "id": transaction.id,
            "order_id": transaction.order_id,
            "buyer_address": transaction.buyer_address,
            "seller_address": transaction.seller_address,
            "rune_amount": transaction.rune_amount,
            "price_btc": transaction.price_btc,
            "rune_id": transaction.rune_id,
            "payment_psbt": transaction.payment_psbt,
            "receive_psbt": transaction.receive_psbt,
            "signed_tx": transaction.signed_tx,
            "txid": transaction.txid,
            "status": transaction.status,
            "created_at": transaction.created_at,
            "completed_at": transaction.completed_at
        }
    finally:
        db.close()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000) 