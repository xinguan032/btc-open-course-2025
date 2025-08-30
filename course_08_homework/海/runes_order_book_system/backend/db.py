from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy import create_engine, Column, String, Integer, Float, Text
from sqlalchemy.orm import sessionmaker

Base = declarative_base()
engine = create_engine("sqlite:///orders.db", echo=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class OrderDB(Base):
    __tablename__ = "orders"
    id = Column(String, primary_key=True, index=True)
    order_type = Column(String)
    rune_amount = Column(Integer)
    price_btc = Column(Float)
    btc_address = Column(String)
    status = Column(String)
    rune_id = Column(String)
    rune_name = Column(String)
    psbt = Column(Text)
    buyer_address = Column(String, nullable=True)
    collaborative_psbt = Column(Text, nullable=True)
    seller_signed_psbt = Column(Text, nullable=True)
    final_psbt = Column(Text, nullable=True)

class TransactionDB(Base):
    __tablename__ = "transactions"
    id = Column(String, primary_key=True, index=True)
    order_id = Column(String, index=True)  # 关联的订单ID
    buyer_address = Column(String, index=True)  # 买家地址
    seller_address = Column(String, index=True)  # 卖家地址
    rune_amount = Column(Integer)  # 符文数量
    price_btc = Column(Float)  # 交易价格
    rune_id = Column(String)  # 符文ID
    payment_psbt = Column(Text)  # 付款PSBT
    receive_psbt = Column(Text)  # 收符文PSBT
    signed_tx = Column(Text)  # 签名后的交易
    txid = Column(String, nullable=True)  # 广播后的交易ID
    status = Column(String, default="pending")  # "pending", "completed", "failed"
    created_at = Column(String)  # 创建时间
    completed_at = Column(String, nullable=True)  # 完成时间 