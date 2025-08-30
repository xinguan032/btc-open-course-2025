import os
from typing import Optional

class Config:
    """应用配置类"""
    
    # 网络配置
    NETWORK = os.getenv("NETWORK", "testnet")  # testnet 或 mainnet
    
    # 私钥配置 - 在生产环境中应该使用环境变量或安全的密钥管理
    # 支持WIF格式 (Wallet Import Format) 或十六进制格式
    PRIVATE_KEY = os.getenv("PRIVATE_KEY", "")
    
    # 如果私钥为空，使用默认测试私钥（仅用于开发测试）
    # 这是WIF格式的测试私钥
    DEFAULT_TEST_PRIVATE_KEY = "cPN1AkmyyCMXR27JtotUyvjwb6Bxp5cFsnJWop7cZ7V2F6QTn6RW"
    
    @classmethod
    def get_private_key(cls) -> str:
        """获取私钥，优先使用环境变量，否则使用默认测试私钥"""
        if cls.PRIVATE_KEY:
            return cls.PRIVATE_KEY
        else:
            print("⚠️  警告: 使用默认测试私钥，仅用于开发测试！")
            print("   在生产环境中请设置 PRIVATE_KEY 环境变量")
            print("   支持WIF格式 (如: cVwfreZB3i8iv9JpdSStd9PWhZZGGJCFLS4rEKWfbkahibwhticA)")
            return cls.DEFAULT_TEST_PRIVATE_KEY
    
    @classmethod
    def get_network(cls) -> str:
        """获取网络类型"""
        return cls.NETWORK
    
    @classmethod
    def is_testnet(cls) -> bool:
        """是否为测试网"""
        return cls.NETWORK.lower() == "testnet"
    
    @classmethod
    def is_mainnet(cls) -> bool:
        """是否为主网"""
        return cls.NETWORK.lower() == "mainnet" 