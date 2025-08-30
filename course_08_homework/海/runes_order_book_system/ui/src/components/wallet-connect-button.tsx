"use client";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Wallet } from "lucide-react";

interface WalletConnectButtonProps {
  onConnect?: (address: string) => void;
  onDisconnect?: () => void;
}

export function WalletConnectButton({ onConnect, onDisconnect }: WalletConnectButtonProps) {
  const [address, setAddress] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  // 页面加载时检查本地存储的钱包地址
  useEffect(() => {
    const savedAddress = localStorage.getItem('wallet_address');
    if (savedAddress) {
      setAddress(savedAddress);
      onConnect?.(savedAddress);
    }
  }, [onConnect]);

  // 监听钱包账户变化
  useEffect(() => {
    // @ts-expect-error unisat is injected by the Unisat wallet extension
    if (window.unisat) {
      // @ts-expect-error on is a Unisat wallet API
      window.unisat.on('accountsChanged', (accounts: string[]) => {
        if (accounts && accounts.length > 0) {
          const newAddress = accounts[0];
          setAddress(newAddress);
          localStorage.setItem('wallet_address', newAddress);
          onConnect?.(newAddress);
        } else {
          // 用户断开连接
          setAddress(null);
          localStorage.removeItem('wallet_address');
          onDisconnect?.();
        }
      });
    }

    return () => {
      // @ts-expect-error removeListener is a Unisat wallet API
      if (window.unisat?.removeListener) {
        // @ts-expect-error removeListener is a Unisat wallet API
        window.unisat.removeListener('accountsChanged', () => {});
      }
    };
  }, [onConnect, onDisconnect]);

  async function handleConnect() {
    setIsConnecting(true);
    try {
      // @ts-expect-error unisat is injected by the Unisat wallet extension
      if (window.unisat) {
        // @ts-expect-error requestAccounts is a Unisat wallet API
        const accounts = await window.unisat.requestAccounts();
        if (accounts && accounts[0]) {
          setAddress(accounts[0]);
          // 保存到本地存储
          localStorage.setItem('wallet_address', accounts[0]);
          onConnect?.(accounts[0]);
        }
      } else {
        alert("请先安装 Unisat 钱包插件");
      }
    } catch {
      alert("连接钱包失败");
    } finally {
      setIsConnecting(false);
    }
  }

  function handleDisconnect() {
    setAddress(null);
    // 清除本地存储
    localStorage.removeItem('wallet_address');
    onDisconnect?.();
  }

  return (
    <div className="flex items-center gap-3">
      {address ? (
        <>
          <span className="text-white/80 text-sm font-mono">{address.slice(0, 6)}...{address.slice(-4)}</span>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDisconnect}
            className="bg-red-500 hover:bg-red-600 text-white"
          >
            断开连接
          </Button>
        </>
      ) : (
        <Button
          onClick={handleConnect}
          disabled={isConnecting}
          className="bg-gradient-to-r from-blue-500 to-purple-500 text-white hover:from-blue-600 hover:to-purple-600 transition-all"
        >
          <Wallet size={16} className="mr-2" />
          {isConnecting ? "连接中..." : "连接钱包"}
        </Button>
      )}
    </div>
  );
} 