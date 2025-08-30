from pydantic import BaseModel, Field
from typing import Literal, Optional

class OrderBase(BaseModel):
    order_type: Literal["buy", "sell"]
    rune_amount: int = Field(gt=0, description="符文数量")
    price_btc: float = Field(gt=0, description="价格（sats）")
    btc_address: str = Field(..., description="比特币地址")
    rune_id: str = Field(..., description="符文ID")
    rune_name: Optional[str] = Field(None, description="符文名称")

class OrderCreate(OrderBase):
    """创建挂单的请求模型"""
    pass

class OrderUpdate(BaseModel):
    """更新挂单的请求模型"""
    rune_amount: Optional[int] = Field(None, gt=0, description="符文数量")
    price_btc: Optional[float] = Field(None, gt=0, description="价格（sats）")
    status: Optional[Literal["open", "pending_seller_signature", "pending_buyer_signature", "completed", "cancelled"]] = Field(None, description="挂单状态")
    rune_id: Optional[str] = Field(None, description="符文ID")
    rune_name: Optional[str] = Field(None, description="符文名称")
    buyer_address: Optional[str] = Field(None, description="买家地址")
    collaborative_psbt: Optional[str] = Field(None, description="协作PSBT")
    seller_signed_psbt: Optional[str] = Field(None, description="卖家签名PSBT")
    final_psbt: Optional[str] = Field(None, description="最终PSBT")

class Order(OrderBase):
    """挂单响应模型"""
    id: str
    status: Literal["open", "pending_seller_signature", "pending_buyer_signature", "completed", "cancelled"] = "open"
    psbt: Optional[str] = Field(None, description="卖家PSBT数据")
    buyer_address: Optional[str] = Field(None, description="买家地址")
    collaborative_psbt: Optional[str] = Field(None, description="协作PSBT")
    seller_signed_psbt: Optional[str] = Field(None, description="卖家签名PSBT")
    final_psbt: Optional[str] = Field(None, description="最终PSBT")

    class Config:
        from_attributes = True

class MintCreate(BaseModel):
    """铸造符文的请求模型"""
    rune_id: str = Field(..., description="符文ID")
    amount: int = Field(gt=0, description="铸造数量")
    recipient_address: Optional[str] = Field(None, description="接收地址（可选）")
    address: str = Field(..., description="发送方地址")
    utxo_txid: str = Field(..., description="UTXO交易ID")
    utxo_index: int = Field(ge=0, description="UTXO输出索引")
    input_amount: float = Field(gt=0.00000546, description="输入金额(BTC)")
    pushdata: str = Field(..., description="前端生成的pushdata")

class MintResponse(BaseModel):
    rune_id: str
    amount: int
    txid: str
    recipient_address: str
    message: str 