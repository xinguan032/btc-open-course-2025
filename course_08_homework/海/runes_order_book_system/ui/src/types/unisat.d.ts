declare global {
  interface Window {
    unisat?: {
      signPsbt: (psbtBase64: string) => Promise<string>;
      // 可根据需要扩展其它方法
    };
  }
}

export {}; 