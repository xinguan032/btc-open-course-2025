import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { Runestone, RuneId, some, none } from "runelib"

// 为浏览器环境添加 Buffer polyfill
if (typeof window !== 'undefined') {
  global.Buffer = require('buffer').Buffer;
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * 生成符文铸造的pushdata
 * @param runeId 符文ID，格式如 "2584333:39"
 * @returns 十六进制格式的pushdata
 */
export function generateRuneMintPushdata(runeId: string): string {
  try {
    // 检查是否在客户端环境
    if (typeof window === 'undefined') {
      throw new Error('此函数只能在客户端环境中使用');
    }
    
    // 使用已导入的runelib
    
    // 解析符文ID
    const [blockHeight, txIndex] = runeId.split(':').map(Number);
    
    if (!blockHeight || !txIndex || isNaN(blockHeight) || isNaN(txIndex)) {
      throw new Error('Invalid rune ID format. Expected format: "blockHeight:txIndex"');
    }
    
    // 使用runelib生成正确的Runestone数据
    const mintstone = new Runestone([], none(), some(new RuneId(blockHeight, txIndex)), some(1));
    return mintstone.encipher().toString('hex');
  } catch (error) {
    console.error('生成pushdata失败:', error);
    throw error;
  }
}

/**
 * 验证符文ID格式
 * @param runeId 符文ID
 * @returns 是否有效
 */
export function validateRuneId(runeId: string): boolean {
  const pattern = /^\d+:\d+$/;
  if (!pattern.test(runeId)) {
    return false;
  }
  
  const [blockHeight, txIndex] = runeId.split(':').map(Number);
  return !isNaN(blockHeight) && !isNaN(txIndex) && blockHeight > 0 && txIndex >= 0;
}

/**
 * 生成符文铸造的pushdata（同步版本，用于测试）
 * @param runeId 符文ID，格式如 "2584333:39"
 * @returns 十六进制格式的pushdata
 */
export function generateRuneMintPushdataSync(runeId: string): string {
  try {
    // 注意：这个函数只能在客户端环境中使用
    if (typeof window === 'undefined') {
      throw new Error('此函数只能在客户端环境中使用');
    }
    
    // 解析符文ID
    const [blockHeight, txIndex] = runeId.split(':').map(Number);
    
    if (!blockHeight || !txIndex || isNaN(blockHeight) || isNaN(txIndex)) {
      throw new Error('Invalid rune ID format. Expected format: "blockHeight:txIndex"');
    }
    
    // 使用runelib生成正确的Runestone数据
    const mintstone = new Runestone([], none(), some(new RuneId(blockHeight, txIndex)), some(1));
    return mintstone.encipher().toString('hex');
  } catch (error) {
    console.error('生成pushdata失败:', error);
    throw error;
  }
}
